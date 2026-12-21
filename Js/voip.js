// voip.js — Spatial VoIP Engine (Resilient)
// Attaches audio MediaStream tracks to existing WebRTC RTCPeerConnections
// from mesh.js. Only accepted peers can send or receive audio.

(function SpatialVoIP() {
  'use strict';

  var mesh = window._mesh;
  if (!mesh) { console.warn('[VoIP] Mesh not available — VoIP disabled.'); return; }

  var localStream = null;
  var muted = false;
  var activeCalls = new Map();
  var peerPipelines = new Map();
  var senders = new Map();
  var callUI = null;
  var invitation = null;
  var connecting = new Map();
  var waitingTracks = new Map();
  var micRequest = null;
  var _destroyed = false;

  // Prepare one playback element on Call or Accept to support Safari autoplay.
  // Reading, scrolling, opening previews and receiving rings never run this.
  function preparePlayback() {
    var Audio = window.AudioContext || window.webkitAudioContext;
    if (typeof Audio !== 'function') return null;
    var context;
    function release() {
      if (!context || typeof context.close !== 'function') return;
      Promise.resolve().then(function() { return context.close(); }).catch(function() {});
    }
    try {
      context = new Audio();
      var el = document.createElement('audio');
      // An unconnected destination produces silence. The element stays detached
      // until the accepted peer has a track to play.
      var stream = context.createMediaStreamDestination().stream;
      el.srcObject = stream;
      Promise.resolve(el.play()).catch(function() {});
      setTimeout(function() {
        if (el.srcObject === stream) el.srcObject = null;
        release();
      }, 200);
      return el;
    } catch (_) {
      release();
      return null; // Fall back to plain media playback without Web Audio.
    }
  }

  // ═══════════════════════════════════════════════════
  // RETRY UTILITIES
  // ═══════════════════════════════════════════════════

  function backoffDelay(attempt, base, cap) {
    base = base || 1000;
    cap = cap || 15000;
    var delay = Math.min(base * Math.pow(2, attempt), cap);
    return delay + Math.random() * delay * 0.3;
  }

  function retrySend(peerId, msg, maxRetries) {
    maxRetries = maxRetries || 3;
    var attempt = 0;
    var session = activeCalls.get(peerId);
    function tryOnce() {
      if (_destroyed || session !== activeCalls.get(peerId)) return;
      try {
        if (mesh.isConnected(peerId)) {
          mesh.sendTo(peerId, msg);
          return;
        }
      } catch (e) { if(window.AmrOS)window.AmrOS.logError('VoIP','sendTo retry: '+((e&&e.message)||e)); }
      attempt++;
      if (attempt < maxRetries) {
        setTimeout(tryOnce, backoffDelay(attempt, 500, 4000));
      }
    }
    tryOnce();
  }

  // ═══════════════════════════════════════════════════
  // MICROPHONE CAPTURE (race-protected)
  // ═══════════════════════════════════════════════════

  function startMic() {
    if (localStream) {
      var track = localStream.getAudioTracks()[0];
      if (track && track.readyState === 'live') return Promise.resolve(localStream);
      localStream.getTracks().forEach(function(t) { t.stop(); });
      localStream = null;
    }
    if (micRequest) return micRequest;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return Promise.reject(new Error('mic-unavailable'));
    }
    micRequest = Promise.resolve().then(function() {
      return navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000
        }
      });
    }).then(function(stream) {
      if (_destroyed || (!connecting.size && !activeCalls.size)) {
        stream.getTracks().forEach(function(t) { t.stop(); });
        return null;
      }
      localStream = stream;
      localStream.getAudioTracks().forEach(function(t) {
        t.enabled = !muted;
        t.addEventListener('ended', onMicTrackEnded, { once: true });
      });
      return localStream;
    }).finally(function() { micRequest = null; });
    return micRequest;
  }

  function onMicTrackEnded() {
    if (activeCalls.size === 0) return;
    localStream = null;
    startMic().then(function(newStream) {
      if (!newStream) return;
      var newTrack = newStream.getAudioTracks()[0];
      if (!newTrack) return;
      var promises = [];
      senders.forEach(function(sender, peerId) {
        promises.push(
          Promise.resolve().then(function() {
            return sender.replaceTrack(newTrack);
          }).catch(function() {
            var ns = mesh.addTrack(peerId, newTrack, newStream);
            if (ns) senders.set(peerId, ns);
          })
        );
      });
      Promise.all(promises).then(function() {
        showCallToast(null, 'reconnected');
      });
    }).catch(function() {
      hangupAll();
      showCallToast(null, 'mic-denied');
    });
  }

  function stopMic() {
    if (!localStream) return;
    localStream.getTracks().forEach(function(t) {
      t.removeEventListener('ended', onMicTrackEnded);
      t.stop();
    });
    localStream = null;
  }

  // ═══════════════════════════════════════════════════
  // SPATIAL AUDIO PIPELINE (per-peer)
  // ═══════════════════════════════════════════════════

  function createSpatialPipeline(remoteStream, prepared) {
    try {
      var audioEl = prepared || document.createElement('audio');
      audioEl.srcObject = remoteStream;
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      audioEl.style.display = 'none';
      if (!audioEl.parentNode) document.body.appendChild(audioEl);

      var playPromise = audioEl.play();
      if (playPromise) {
        playPromise.catch(function(e) {
          console.warn('[VoIP] Audio element play blocked:', e.message);
          retryPlay(audioEl, 0);
        });
      }

      return { source: null, panner: null, gain: null, stream: remoteStream, audioEl: audioEl, healthy: true, silentSince: 0 };
    } catch (e) {
      console.warn('[VoIP] Pipeline creation threw:', e.message);
      return null;
    }
  }

  function retryPlay(audioEl, attempt) {
    if (attempt >= 5 || !audioEl || !audioEl.srcObject) return;
    setTimeout(function() {
      if (!audioEl.srcObject) return;
      audioEl.play().catch(function() {
        retryPlay(audioEl, attempt + 1);
      });
    }, backoffDelay(attempt, 300, 5000));
  }

  function destroyPipeline(peerId) {
    var p = peerPipelines.get(peerId);
    if (!p) return;
    if (p.source) try { p.source.disconnect(); } catch (_) {}
    if (p.panner) try { p.panner.disconnect(); } catch (_) {}
    if (p.gain) try { p.gain.disconnect(); } catch (_) {}
    if (p.audioEl) { p.audioEl.pause(); p.audioEl.srcObject = null; p.audioEl.remove(); }
    peerPipelines.delete(peerId);
  }

  // ═══════════════════════════════════════════════════
  // POSITION UPDATES
  // ═══════════════════════════════════════════════════

  function updatePeerAudio(peerId, peerData) {
    var pipeline = peerPipelines.get(peerId);
    if (!pipeline) return;
    if (pipeline.audioEl) {
      var peerScroll = peerData.scrollPct || 0;
      var myScroll = window._mpMyScrollPct || 0;
      var scrollDist = Math.abs(peerScroll - myScroll) / 100;
      pipeline.audioEl.volume = Math.max(0.15, 1.0 - scrollDist * 0.85);
    }
  }

  // ═══════════════════════════════════════════════════
  // INCOMING TRACK HANDLER
  // ═══════════════════════════════════════════════════

  function onRemoteTrack(peerId, stream, track) {
    if (_destroyed || track.kind !== 'audio') return;
    // WebRTC may deliver a track before the ring or microphone response.
    // Never attach it to a player or mark the peer active without consent.
    var current = activeCalls.get(peerId);
    if (!current) {
      clearWaitingTrack(peerId);
      waitingTracks.set(peerId, {
        stream: stream, track: track,
        timer: setTimeout(function() { clearWaitingTrack(peerId); }, 60000)
      });
      return;
    }
    destroyPipeline(peerId);
    var pipeline = createSpatialPipeline(stream, current.prepared);
    current.prepared = null;
    if (pipeline) {
      peerPipelines.set(peerId, pipeline);
      monitorRemoteTrack(peerId, track);
      updateCallUI();
      if (window._haptic) window._haptic.success();
      showCallToast(peerId, 'connected');
    } else {
      console.warn('[VoIP] Failed to create spatial pipeline — retrying');
      setTimeout(function() {
        if (activeCalls.get(peerId) === current) onRemoteTrack(peerId, stream, track);
      }, 1500);
    }
  }

  function monitorRemoteTrack(peerId, track) {
    track.addEventListener('ended', function() {
      if (activeCalls.has(peerId)) {
        showCallToast(peerId, 'reconnecting');
      }
    }, { once: true });

    track.addEventListener('mute', function() {
      var pipeline = peerPipelines.get(peerId);
      if (pipeline) pipeline.healthy = false;
    });

    track.addEventListener('unmute', function() {
      var pipeline = peerPipelines.get(peerId);
      if (pipeline) { pipeline.healthy = true; pipeline.silentSince = 0; }
    });
  }

  // ═══════════════════════════════════════════════════
  // CALL MANAGEMENT (exponential backoff)
  // ═══════════════════════════════════════════════════

  function clearWaitingTrack(peerId) {
    var pending = waitingTracks.get(peerId);
    if (pending) clearTimeout(pending.timer);
    waitingTracks.delete(peerId);
  }

  function dismissInvitation(peerId) {
    if (!invitation || invitation.peerId !== peerId) return;
    clearTimeout(invitation.timer);
    invitation.panel.remove();
    invitation = null;
  }

  // Keep the legacy autoAnswer entry point for the presence engine. A ring
  // offers a call. Only the Answer button authorizes this individual peer.
  function offerCall(peerId) {
    if (_destroyed || activeCalls.has(peerId) || connecting.has(peerId)) return;
    if (invitation) {
      if (invitation.peerId !== peerId) retrySend(peerId, { type: 'voip_hangup' });
      return;
    }
    var panel = document.createElement('div');
    panel.className = 'voip-indicator active';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-live', 'polite');
    panel.style.cssText = 'bottom:auto;top:calc(74px + env(safe-area-inset-top));right:12px;max-width:calc(100vw - 24px);flex-wrap:wrap;border-radius:14px;padding:12px;font:500 15px/1.4 system-ui;letter-spacing:normal';
    var label = document.createElement('span');
    var peers = window._presenceEngine && window._presenceEngine.peers;
    var peer = peers && peers[peerId] && peers[peerId][0];
    label.textContent = 'Voice call from ' + String((peer && peer.nickname) || peerId).slice(0, 36);
    label.style.cssText = 'width:100%;overflow-wrap:anywhere';
    panel.setAttribute('aria-label', label.textContent);
    panel.appendChild(label);
    var invite = { peerId: peerId, panel: panel };
    invitation = invite;
    function respond(answer) {
      if (invitation !== invite) return;
      dismissInvitation(peerId);
      if (answer) beginCall(peerId, 'incoming');
      else {
        clearWaitingTrack(peerId);
        retrySend(peerId, { type: 'voip_hangup' });
      }
    }
    ['Decline', 'Answer with mic'].forEach(function(text, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.style.cssText = 'padding:8px 12px;min-height:44px;border-radius:8px;border:1px solid currentColor;font:inherit;cursor:pointer;background:transparent;color:inherit';
      if (index) { button.style.background = '#006b61'; button.style.color = '#fff'; }
      button.addEventListener('click', function() { respond(index === 1); });
      panel.appendChild(button);
    });
    document.body.appendChild(panel);
    invite.timer = setTimeout(function() { respond(false); }, 30000);
  }

  function call(peerId) {
    dismissInvitation(peerId);
    beginCall(peerId, 'outgoing');
  }

  function beginCall(peerId, direction) {
    if (_destroyed || activeCalls.has(peerId) || connecting.has(peerId)) return;
    if (window.AmrOS && window.AmrOS.offlineMode) { showCallToast(peerId, 'no-mesh'); return; }
    var incoming = direction === 'incoming';
    var request = { direction: direction, prepared: preparePlayback() };
    connecting.set(peerId, request);
    function fail(reason) {
      if (connecting.get(peerId) !== request) return;
      finishCall(peerId);
      if (incoming) retrySend(peerId, { type: 'voip_hangup' });
      showCallToast(peerId, reason);
    }
    function retry(attempt, reason) {
      if (attempt >= 5) { fail(reason); return; }
      if (attempt === 0) showCallToast(peerId, 'reconnecting');
      request.timer = setTimeout(function() { connect(attempt + 1); }, backoffDelay(attempt));
    }
    function connect(attempt) {
      if (connecting.get(peerId) !== request) return;
      if (!mesh.isConnected(peerId)) { retry(attempt, 'no-mesh'); return; }
      startMic().then(function(stream) {
        if (connecting.get(peerId) !== request) return;
        var track = stream && stream.getAudioTracks()[0];
        if (!track) { fail('mic-unavailable'); return; }
        var sender = mesh.addTrack(peerId, track, stream);
        if (!sender) { retry(attempt, 'failed'); return; }
        connecting.delete(peerId);
        senders.set(peerId, sender);
        request.startTime = Date.now();
        activeCalls.set(peerId, request);
        retrySend(peerId, { type: incoming ? 'voip_answer' : 'voip_ring', from: window._mpMyId });
        updateCallUI();
        if (window._haptic) window._haptic.success();
        showCallToast(peerId, incoming ? 'connected' : 'calling');
        if (!incoming && window._game) window._game.unlock('voice_used');
        var waiting = waitingTracks.get(peerId);
        clearWaitingTrack(peerId);
        if (waiting && waiting.track.readyState !== 'ended') onRemoteTrack(peerId, waiting.stream, waiting.track);
      }).catch(function(e) {
        // Never repeat a permission request on a timer.
        fail(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'mic-denied' : 'mic-unavailable');
      });
    }
    connect(0);
  }

  function finishCall(peerId) {
    dismissInvitation(peerId);
    clearWaitingTrack(peerId);
    var request = connecting.get(peerId);
    if (request) clearTimeout(request.timer);
    connecting.delete(peerId);
    var sender = senders.get(peerId);
    if (sender) {
      try { mesh.removeTrack(peerId, sender); } catch (e) { if(window.AmrOS)window.AmrOS.logError('VoIP','removeTrack hangup: '+((e&&e.message)||e)); }
      senders.delete(peerId);
    }
    destroyPipeline(peerId);
    activeCalls.delete(peerId);
    if (!activeCalls.size && !connecting.size) stopMic();
    if (callUI) updateCallUI();
  }

  function hangup(peerId) {
    finishCall(peerId);
    retrySend(peerId, { type: 'voip_hangup', from: window._mpMyId });
    showCallToast(peerId, 'ended');
  }

  function hangupAll() {
    if (invitation) hangup(invitation.peerId);
    connecting.forEach(function(_, pid) { hangup(pid); });
    activeCalls.forEach(function(_, pid) { hangup(pid); });
    waitingTracks.forEach(function(_, pid) { clearWaitingTrack(pid); });
  }

  function setMuted(m) {
    muted = m;
    if (localStream) {
      localStream.getAudioTracks().forEach(function(t) { t.enabled = !m; });
    }
    updateCallUI();
  }

  function handleMeshMessage(peerId, msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'voip_hangup') {
      var wasCalling = activeCalls.has(peerId) || connecting.has(peerId);
      finishCall(peerId);
      if (wasCalling) showCallToast(peerId, 'ended');
    }
    if (msg.type === 'voip_ring') offerCall(peerId);
    if (msg.type === 'voip_answer' && activeCalls.has(peerId)) showCallToast(peerId, 'connected');
  }

  // ═══════════════════════════════════════════════════
  // CALL UI
  // ═══════════════════════════════════════════════════

  function getCallUI() {
    if (callUI) return callUI;
    callUI = document.createElement('div');
    callUI.className = 'voip-indicator';
    callUI.setAttribute('role', 'status');
    callUI.setAttribute('aria-live', 'polite');
    callUI.setAttribute('aria-label', 'Voice call controls');
    callUI.innerHTML = '<div class="voip-dot" aria-hidden="true"></div><span class="voip-label"></span>' +
      '<button class="voip-mute-btn" title="Toggle mute" aria-label="Toggle mute"></button>' +
      '<button class="voip-hangup-btn" title="Hang up" aria-label="Hang up call"></button>';
    document.body.appendChild(callUI);

    callUI.querySelector('.voip-mute-btn').addEventListener('click', function() {
      setMuted(!muted);
    });
    callUI.querySelector('.voip-hangup-btn').addEventListener('click', function() {
      hangupAll();
    });
    return callUI;
  }

  function updateCallUI() {
    var ui = getCallUI();
    if (activeCalls.size === 0) {
      ui.classList.remove('active');
      return;
    }
    ui.classList.add('active');

    var names = [];
    activeCalls.forEach(function(_, pid) {
      var peerData = window._mesh.getPeers().get(pid);
      if (peerData) {
        var presencePeers = window._presenceEngine ? window._presenceEngine.peers : {};
        var pArr = presencePeers[pid];
        var nick = pArr && pArr[0] ? pArr[0].nickname : pid.slice(0, 6);
        names.push(nick);
      } else {
        names.push(pid.slice(0, 6));
      }
    });

    var label = ui.querySelector('.voip-label');
    label.textContent = names.join(', ');

    var muteBtn = ui.querySelector('.voip-mute-btn');
    muteBtn.textContent = muted ? '🔇' : '🎤';
    muteBtn.title = muted ? 'Unmute' : 'Mute';
  }

  function showCallToast(peerId, status) {
    var messages = {
      'calling':      '📞 Calling... voice chat initiated',
      'connected':    '🎧 Voice connected — spatial audio active',
      'ended':        '📴 Voice chat ended',
      'failed':       '❌ Voice connection failed — mesh not ready',
      'mic-unavailable': 'Microphone unavailable in this browser',
      'mic-denied':   '🎤 Microphone access denied',
      'no-mesh':      '⚠️ No mesh connection to this peer',
      'incoming':     '📞 Incoming voice chat request',
      'reconnecting': '🔄 Voice reconnecting...',
      'reconnected':  '🔄 Microphone reconnected',
      'degraded':     '⚠️ Audio quality degraded — monitoring'
    };
    var msg = messages[status] || status;
    if (window.UniToast) {
      if (typeof window.UniToast === 'function') window.UniToast(msg);
      else if (window.UniToast.add) window.UniToast.add(msg, '', '📞', 'accent');
    }
  }

  // ═══════════════════════════════════════════════════
  // VISIBILITY CHANGE — suspend/resume on tab switch
  // ═══════════════════════════════════════════════════

  document.addEventListener('visibilitychange', function() {
    if (activeCalls.size === 0) return;
    if (document.hidden) {
      if (localStream) {
        localStream.getAudioTracks().forEach(function(t) {
          if (t.readyState === 'live' && t.enabled) t._wasEnabled = true;
        });
      }
    } else {
      if (localStream) {
        var track = localStream.getAudioTracks()[0];
        if (!track || track.readyState !== 'live') {
          onMicTrackEnded();
        }
      }

      peerPipelines.forEach(function(pipeline) {
        if (pipeline.audioEl && pipeline.audioEl.paused && pipeline.audioEl.srcObject) {
          pipeline.audioEl.play().catch(function() {});
        }
      });
    }
  });

  // ═══════════════════════════════════════════════════
  // HEALTH CHECK (connection + audio stream health)
  // ═══════════════════════════════════════════════════

  var _healthInterval = setInterval(function() {
    if (_destroyed) return;

    // Check local mic health
    if (activeCalls.size > 0 && localStream) {
      var localTrack = localStream.getAudioTracks()[0];
      if (!localTrack || localTrack.readyState !== 'live') {
        onMicTrackEnded();
      }
    }

    // Check remote stream health
    peerPipelines.forEach(function(pipeline, peerId) {
      if (!pipeline.audioEl) return;
      var stream = pipeline.audioEl.srcObject;
      if (!stream) { pipeline.healthy = false; return; }
      var tracks = stream.getAudioTracks();
      if (tracks.length === 0 || tracks[0].readyState === 'ended') {
        pipeline.healthy = false;
      }
    });

    // Check mesh connectivity for active calls
    var timedOut = [];
    activeCalls.forEach(function(callInfo, peerId) {
      if (!mesh.isConnected(peerId)) {
        if (!callInfo._disconnectedAt) {
          callInfo._disconnectedAt = Date.now();
          showCallToast(peerId, 'reconnecting');
        } else if (Date.now() - callInfo._disconnectedAt > 30000) {
          timedOut.push(peerId);
        }
      } else if (callInfo._disconnectedAt) {
        callInfo._disconnectedAt = null;
        var sender = senders.get(peerId);
        if (!sender) {
          startMic().then(function(stream) {
            if (!stream || activeCalls.get(peerId) !== callInfo) return;
            var track = stream.getAudioTracks()[0];
            if (!track) return;
            var ns = mesh.addTrack(peerId, track, stream);
            if (ns) {
              senders.set(peerId, ns);
              showCallToast(peerId, 'connected');
            }
          }).catch(function() {
            if (activeCalls.get(peerId) === callInfo) hangup(peerId);
          });
        } else {
          showCallToast(peerId, 'reconnected');
        }
      }

      // Detect stale pipeline (unhealthy for > 10s)
      var pipeline = peerPipelines.get(peerId);
      if (pipeline && !pipeline.healthy) {
        if (!pipeline.silentSince) {
          pipeline.silentSince = Date.now();
        } else if (Date.now() - pipeline.silentSince > 10000) {
          showCallToast(peerId, 'degraded');
          pipeline.silentSince = Date.now();
        }
      }
    });

    timedOut.forEach(hangup);
  }, 3000);

  window.addEventListener('beforeunload', function() {
    _destroyed = true;
    clearInterval(_healthInterval);
    hangupAll();
  });

  // ═══════════════════════════════════════════════════
  // INIT — Wire into mesh
  // ═══════════════════════════════════════════════════

  if (mesh.onTrack) {
    mesh.onTrack(onRemoteTrack);
  }

  if (mesh.addMessageInterceptor) {
    mesh.addMessageInterceptor(function(peerId, msg) {
      if (msg && msg.type && msg.type.startsWith('voip_')) {
        handleMeshMessage(peerId, msg);
        return true;
      }
      return false;
    });
  }

  // ═══════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════

  window._voip = {
    call: call,
    hangup: hangup,
    hangupAll: hangupAll,
    autoAnswer: offerCall,
    isCalling: function(peerId) { return activeCalls.has(peerId); },
    getActiveCalls: function() { return new Set(activeCalls.keys()); },
    setMuted: setMuted,
    isMuted: function() { return muted; },
    updatePeerAudio: updatePeerAudio
  };

  console.log('%c📞 VoIP%c Spatial voice engine ready (resilient)','background:#06b6d4;color:#fff;padding:2px 6px;border-radius:3px;font-weight:bold;','color:#8a95a8;padding-left:6px;');
})();

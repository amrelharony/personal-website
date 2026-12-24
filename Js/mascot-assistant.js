// Portfolio Ask Amr. The book mascot owns motion, this panel owns the conversation.
(() => {
  'use strict';
  const api = window._AskAmrAPI;
  if (!api || document.querySelector('.amr-launcher')) return;

  const route = location.pathname.replace(/\.html$|\/$/g, '');
  const prompts = {
    books: ['book', 'Which book should I start with?'],
    ebook: ['download', 'How do I get the free Book 2 PDF or EPUB?'],
    comics: ['panels', 'What is Agile at Work about?'],
    podcast: ['radio', 'Where can I hear Fintech Bilinguals?'],
    invite: ['stage', 'How can I invite you to speak?'],
    topics: ['radio', 'What do you speak about?'],
    bio: ['user', 'Who is Amr Elharony?'],
    mentoring: ['calendar', 'How can I book a mentoring session?'],
    prepare: ['note', 'How should I prepare for mentoring?'],
    skills: ['user', 'What can you mentor me on?']
  };
  const [intro, starters] = ({
    '/books': ['Let’s find your next read.', ['books', 'ebook', 'comics']],
    '/speaking': ['Planning a talk or panel?', ['topics', 'invite', 'bio']],
    '/mentoring': ['Let’s plan your next career move.', ['skills', 'prepare', 'mentoring']]
  })[route] || ['What would you like to explore?', ['books', 'podcast', 'mentoring']];
  // What to offer first to somebody who has just looked at one of these sections, see TOPICS in Js/amr-mind.js.
  const liked = {
    me: ['bio'], books: ['books', 'ebook'], comics: ['comics'], podcast: ['podcast'], talks: ['topics', 'invite'], career: ['bio', 'skills'],
    skills: ['skills', 'bio'], certificates: ['bio', 'skills'], praise: ['mentoring', 'skills'], mentoring: ['mentoring', 'prepare'], kit: ['bio', 'invite']
  };

  const paths = {
    close: 'M6 6l12 12M18 6 6 18',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    next: 'M5 12h14m-5-5 5 5-5 5',
    up: 'M12 20V4M5 11l7-7 7 7',
    stop: 'M6 6h12v12H6z',
    pause: 'M9 5v14M15 5v14',
    play: 'M8 5l11 7-11 7z',
    phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2zM11 19h2',
    trash: 'M4 6h16M10 6V3h4v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
    check: 'M5 13l4 4 10-10',
    mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
    book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    panels: 'M3 4h18v16H3zM10 4v16M10 12h11',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    radio: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M8 7a6 6 0 0 0 0 10M16 7a6 6 0 0 1 0 10M5 4a10 10 0 0 0 0 16M19 4a10 10 0 0 1 0 16',
    calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15l2 2 4-4',
    stage: 'M5 10h14l-2 11H7zM10 10V5l4-2M9 14h6',
    user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21a8 7 0 0 1 16 0',
    note: 'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="${name === 'stop' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === 'more' ? 3.3 : 1.8}"><path d="${paths[name]}"/></svg>`;
  const buttonLabel = (button, label, glyph) => {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = icon(glyph);
  };
  const create = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text) item.textContent = text;
    return item;
  };

  const launcher = create('button', 'amr-launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Ask Amr');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'amr-chat');
  launcher.append(create('span', 'amr-caption', 'Ask Amr'));
  // Only small screens style this class. See Css/ask-amr.css.
  const stepAside = () => launcher.classList.toggle('amr-aside', scrollY > 240);
  addEventListener('scroll', stepAside, { passive: true });
  stepAside();
  const panel = create('dialog');
  panel.id = 'amr-chat';
  panel.setAttribute('aria-labelledby', 'amr-title');
  panel.setAttribute('data-nosnippet', '');
  panel.innerHTML = `
    <div class="amr-top">
      <div class="amr-stage" aria-hidden="true"></div>
      <div class="amr-title"><strong id="amr-title">Ask Amr</strong><span>AI assistant</span></div>
      <button type="button" class="amr-more" aria-expanded="false" aria-controls="amr-options" aria-label="Chat options" title="Chat options">${icon('more')}</button>
      <button type="button" class="amr-close" aria-label="Close chat" title="Close chat" autofocus>${icon('close')}</button>
    </div>
    <div id="amr-options" hidden>
      <button type="button" class="amr-motion">${icon('phone')}<span>Enable tilt</span></button>
      <button type="button" class="amr-still-switch"></button>
      <button type="button" class="amr-clear">${icon('trash')}Clear conversation</button>
      <div class="amr-confirm" hidden>
        <span>Clear this chat on this device?</span>
        <button type="button" class="amr-cancel">Cancel</button>
        <button type="button" class="amr-erase">Clear</button>
      </div>
      <small class="amr-usage" hidden></small>
      <small class="amr-gestures">Drag Amr to put him anywhere on the page. With the keyboard, focus the Ask Amr label and press Shift with an arrow key, and Shift+Home brings him back. Hold the Ask Amr label on the page to meet a little bird, or focus it and press Shift+Enter. Try holding his hand or shoes twice.</small>
      <small>Up to 10 exchanges are saved here for 7 days. Avoid sharing private details.</small>
    </div>
    <div class="amr-feed" role="region" aria-label="Conversation" tabindex="0">
      <div class="amr-hello">
        <div class="amr-intro">
          <div class="amr-host" aria-hidden="true"></div>
          <div><h2>Hi, I’m Amr.</h2><p>${intro}</p></div>
        </div>
        <div class="amr-starters"></div>
      </div>
      <div class="amr-messages"></div>
      <div class="amr-related"></div>
      <section class="amr-offer" aria-labelledby="amr-tilt-question" hidden>
        <div><strong id="amr-tilt-question">Let Amr react to tilts and turns?</strong>
          <small>Motion stays on this device.</small></div>
        <button type="button" class="amr-allow">${icon('phone')}Allow tilt</button>
        <button type="button" class="amr-later">Not now</button>
      </section>
    </div>
    <form class="amr-compose">
      <div class="amr-hint" role="status"></div>
      <div class="amr-field">
        <textarea aria-label="Message Amr" placeholder="Ask a question…" rows="1" maxlength="500" dir="auto" enterkeyhint="send"></textarea>
        <button type="button" class="amr-voice" title="Dictate message" aria-label="Dictate message">${icon('mic')}</button>
        <button type="submit" class="amr-send" aria-label="Send message" title="Send message" disabled>${icon('up')}</button>
      </div>
      <div class="amr-note"><span>AI can make mistakes. Check important details.</span><output hidden></output></div>
    </form>
    <div class="amr-announcement" role="status" aria-atomic="true"></div>`;
  document.body.append(launcher, panel);

  const find = selector => panel.querySelector(selector);
  const feed = find('.amr-feed');
  const welcome = find('.amr-hello');
  const host = find('.amr-host');
  const messages = find('.amr-messages');
  const related = find('.amr-related');
  const form = find('form');
  const input = find('textarea');
  const send = find('.amr-send');
  const mic = find('.amr-voice');
  const notice = find('.amr-hint');
  const announce = find('.amr-announcement');
  const counter = find('output');
  const more = find('.amr-more');
  const options = find('#amr-options');
  const motion = find('.amr-motion');
  const stillSwitch = find('.amr-still-switch');
  const offer = find('.amr-offer');
  const allow = find('.amr-allow');
  const later = find('.amr-later');
  const clear = find('.amr-clear');
  const confirm = find('.amr-confirm');
  const sprite = window.AmrSprite?.mount(launcher);
  let opener, pending, voice, hintTimer;
  // In the chat Amr stands large beside the conversation, from hair to shoes. In a low window, such as above the keyboard
  // of a phone, there is a small one in the corner instead. Both do the same, and only one of them shows.
  let large, small, spoken = 0, touched, times = 0, peekTimer, invitationTimer, lastFailure;
  function bringAmr() {
    if (large || !window.AmrSprite) return;
    small = window.AmrSprite.portrait(host);
    large = window.AmrSprite.portrait(find('.amr-stage'), { fine: true, above: 320 });        // from there his headphones come
    // Without a mouse there is less to look at, so there his other heads can wait. The quiet poses are for later as well.
    const him = large, mouse = matchMedia('(pointer: fine)').matches, parts = { fine: true, all: false, also: ['ways', 'more', 'quick', 'heads', 'things', ...mouse ? ['looks'] : []] };
    act(pending ? 'think' : input.value || voice ? 'listen' : 'hello', pending ? Infinity : 1);
    small.wake(parts);
    him.wake(parts).then(ready => {
      if (!ready || him !== large) return;
      panel.classList.add('amr-full');
      setTimeout(() => { if (him === large) window.AmrSprite.loadParts({ fine: true, all: false, also: ['calm', 'looks'] }); }, mouse ? 1200 : 5000);
    });
  }
  function sendAmrHome() {
    large?.destroy();
    small?.destroy();
    large = small = null;
    panel.classList.remove('amr-full');
  }
  // Without a number of rounds a gesture that repeats goes on until the next one. next() is what follows when it has ended.
  function act(name, rounds, next) {
    for (const amr of [large, small]) {
      if (name === 'rest') amr?.rest();
      else amr?.play(name, rounds).then(ended => { if (ended) next?.(amr); });
    }
  }
  // The first of these that he has all pictures for.
  const best = (...names) => names.find(name => window.AmrParts?.ready(name)) || names.at(-1);
  // They take turns: the one he has not done for the longest time.
  const lately = [];
  function inTurn(...names) {
    const name = best(...names.sort((a, b) => lately.indexOf(a) - lately.indexOf(b)));
    lately.splice(0, lately.length, ...lately.filter(old => old !== name), name);
    return name;
  }
  // He looks at something in the conversation with his whole head, and then back at the visitor.
  let lookTimer;
  function lookAt(thing) {
    const { left, right, top, bottom } = thing.getBoundingClientRect(), box = feed.getBoundingClientRect();
    const x = (left + Math.min(right, left + 200)) / 2, y = Math.min(box.bottom, Math.max(box.top, (Math.max(top, box.top) + bottom) / 2));
    for (const amr of [large, small]) amr?.look(x, y);
    clearTimeout(lookTimer);
    lookTimer = setTimeout(() => { large?.glanceAway(); small?.glanceAway(); }, 1500);
  }
  // After an answer he looks at it. Where he stands beside the conversation he turns to it with his whole body, and reads along.
  let readTimer;
  function readAlong(reply) {
    lookAt(reply);
    clearTimeout(readTimer);
    if (!large?.element.getClientRects().length || large.element.getBoundingClientRect().right > feed.getBoundingClientRect().left + 90) return;
    window.AmrSprite.loadParts({ fine: true, all: false, also: ['aside-right', 'turned-right'] });
    // First he turns a little.
    const turn = (name, rounds) => {
      if (!panel.open || pending || voice || input.value || large?.playing && large.playing !== 'aside-right' || !window.AmrParts.ready(name)) return;
      large.play(name, rounds);
      lookAt(reply);
    };
    readTimer = setTimeout(() => {
      turn('aside-right', 1);
      readTimer = setTimeout(turn, 2600, 'turned-right', 2);
    }, 500);
  }
  const say = text => { large?.say(text); small?.say(text); };
  const hush = () => { large?.hush(); small?.hush(); };
  const partAt = event => large?.partAt(event.clientX, event.clientY) || small?.partAt(event.clientX, event.clientY) || '';
  // Touching his hair, face, hands, jacket or shoes gets an answer, and touching the same part again gets another one.
  function touch(event) {
    const part = !event.target.closest('button, a, textarea') && partAt(event);
    if (!part || pending || voice) return !!part;
    if (!touched) window.AmrSprite.loadParts({ fine: true });         // he jumps, dances and sneezes too
    times = part === touched ? times + 1 : 0;
    touched = part;
    const answers = window.AmrSprite.TOUCHES[part];
    act(answers[times % answers.length], 1);
    schedulePeek();
    return true;
  }
  function schedulePeek() {
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      if (panel.open && !input.value && !pending && !voice && !document.hidden) act(inTurn('ask-me', 'cuff', 'peek', 'joined', 'whistle', 'peekaboo'), 1);
    }, 20000);
  }
  // He points at the question or the link under the pointer.
  let aimed, aimTimer;
  function aim(event) {
    const choice = event?.pointerType === 'mouse' && !pending && !voice && event.target.closest('.amr-starters button, .amr-related button, .amr-messages a');
    if (choice) for (const amr of [large, small]) amr?.point(event.clientX, event.clientY);
    if (choice && choice === aimed) return;
    clearTimeout(aimTimer);
    if (aimed && !choice) for (const amr of [large, small]) amr?.point();
    aimed = choice || null;
    if (choice) aimTimer = setTimeout(() => {
      const stage = find('.amr-stage').getBoundingClientRect(), left = event.clientX < stage.left + stage.width / 2;
      if (panel.open && !pending && !voice) act(!left ? 'show' : choice.matches('a') ? best('this-one', 'there') : 'there', 1);
    }, 80);
  }
  const bottom = () => { feed.scrollTop = welcome.hidden ? feed.scrollHeight : 0; };
  const nearBottom = () => feed.scrollHeight - feed.clientHeight - feed.scrollTop < 72;
  const hint = (message, ms = 4000) => {
    clearTimeout(hintTimer);
    notice.textContent = message;
    if (ms) hintTimer = setTimeout(() => { notice.textContent = ''; }, ms);
  };
  function displayWelcome(show) {
    welcome.hidden = !show;
    if (show) find('.amr-starters').innerHTML = [...new Set([...liked[sprite?.interest()] || [], ...starters])].slice(0, 3).map(name => {
      const [glyph, text] = prompts[name];
      return `<button type="button">${icon(glyph)}<span>${text}</span>${icon('next')}</button>`;
    }).join('');
    const position = find(show ? '.amr-intro' : '.amr-top');
    if (host.parentElement !== position) position.prepend(host);
  }
  function resizeChat() {
    if (!panel.open) return;
    const view = window.visualViewport;
    const sticky = nearBottom();
    panel.style.setProperty('--amr-height', (view?.height || innerHeight) + 'px');
    panel.style.setProperty('--amr-top', (view?.offsetTop || 0) + 'px');
    if (sticky) bottom();
  }
  function setOptions(show) {
    options.hidden = !show;
    more.setAttribute('aria-expanded', String(show));
    confirm.hidden = true;
    clear.hidden = false;
    clear.disabled = !messages.childElementCount;
    if (show) {
      updateMotionLabel();
      updateStillLabel();
      const usage = find('.amr-usage');
      const limits = api.rateLimits;
      usage.hidden = !limits.reported;
      usage.textContent = `AI usage · ${limits.daily}/${limits.dailyMax} today · ${limits.weekly}/${limits.weeklyMax} this week`;
      (motion.hidden && !clear.disabled ? clear : !motion.hidden ? motion : more).focus();
    }
  }
  function openChat() {
    if (panel.open) return;
    opener = document.activeElement;
    panel.showModal();
    document.documentElement.classList.add('amr-chat-open');
    launcher.setAttribute('aria-expanded', 'true');
    sprite?.setOpen(true);
    displayWelcome(!messages.childElementCount);
    clearTimeout(invitationTimer);
    bringAmr();
    schedulePeek();
    if (sprite?.motionStatus().offer && !input.value && !pending) {
      if (!welcome.hidden) find('.amr-intro').after(offer);
      else feed.append(offer);
      offer.hidden=false;
      sprite.markOffered();
    }
    resizeChat();
    bottom();
    if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
  }
  function closeChat() {
    if (!panel.open) return;
    offer.hidden=true;
    setOptions(false);
    stopVoice(true);
    clearTimeout(peekTimer);
    sendAmrHome();
    document.documentElement.classList.remove('amr-chat-open');
    panel.close();
    sprite?.setOpen(false);
    sprite?.react('goodbye');
    invitationTimer = setTimeout(() => {
      if (!panel.open && !document.hidden && !document.querySelector('dialog[open],input:focus,textarea:focus')) sprite?.react(best('ask-me', 'come'));
    }, 45000);
    launcher.setAttribute('aria-expanded', 'false');
    const target = opener && opener !== document.body && opener.getClientRects().length ? opener : launcher;
    target.focus({ preventScroll: true });
  }
  launcher.addEventListener('click', openChat);
  find('.amr-close').addEventListener('click', closeChat);
  more.addEventListener('click', () => setOptions(options.hidden));
  panel.addEventListener('cancel', event => {
    event.preventDefault();
    if (options.hidden) closeChat();
    else { setOptions(false); more.focus(); }
  });
  panel.addEventListener('keydown', event => event.stopPropagation());
  panel.addEventListener('pointerleave', () => aim());
  panel.addEventListener('pointermove', event => {
    large?.look(event.clientX, event.clientY);
    small?.look(event.clientX, event.clientY);
    aim(event);
    panel.style.cursor = partAt(event) ? 'pointer' : '';
  }, { passive: true });
  // He feels a press at once. The answer comes with the click.
  panel.addEventListener('pointerdown', event => {
    if (event.target.closest('button, a') || partAt(event)) for (const amr of [large, small]) amr?.nudge('dip', 1);
  }, { passive: true });
  panel.addEventListener('click', event => {
    event.stopPropagation();
    if (!touch(event) && event.target === panel) {
      const box = panel.getBoundingClientRect();
      if (event.clientX < box.left || event.clientY < box.top || event.clientX > box.right || event.clientY > box.bottom) closeChat();
    }
    if (!options.hidden && !event.target.closest('#amr-options,.amr-more')) setOptions(false);
  });
  window.visualViewport?.addEventListener('resize', resizeChat);
  window.visualViewport?.addEventListener('scroll', resizeChat);
  window.addEventListener('resize', resizeChat);

  function updateMotionLabel() {
    const state=sprite?.motionStatus();
    motion.hidden=!state?.available && !state?.enabled;
    motion.querySelector('span').textContent = state?.enabled ? 'Disable tilt' : 'Enable tilt';
    if (!state?.available || state.enabled) offer.hidden=true;
  }
  updateMotionLabel();
  window.addEventListener('amr:tilt', updateMotionLabel);
  later.addEventListener('click',()=>{
    sprite.disableMotion();
    offer.hidden=true;
    more.focus({preventScroll:true});
    hint('You can enable tilt in Chat options.');
  });
  async function toggleMotion() {
    if (motion.disabled) return;
    const on=sprite.motionStatus().enabled;
    motion.disabled=allow.disabled=later.disabled=true;
    const fromOffer=!offer.hidden && options.hidden;
    try {
      if (on) {
        sprite.disableMotion();
        hint('Tilt disabled.');
      } else if (await sprite.enableMotion()) {
        if (panel.open && !pending && !input.value) act('approve', 1);
        hint('Tilt is on. Close chat, then gently turn or tip your phone to see Amr react.', 7500);
      } else {
        hint('Tilt is off. Check motion access, then try Chat options.', 6000);
      }
    } catch {
      hint('Tilt is unavailable in this browser.');
    } finally {
      motion.disabled=allow.disabled=later.disabled=false;
      offer.hidden=true;
      setOptions(false);
      if (panel.open && (!fromOffer || document.activeElement!==input)) more.focus({preventScroll:true});
    }
  }
  // Who finds him distracting can keep him still, on every page and in the chat.
  function updateStillLabel() {
    const still = !!window.AmrSprite?.still;
    stillSwitch.hidden = !window.AmrSprite || matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData;
    stillSwitch.innerHTML = icon(still ? 'play' : 'pause') + `<span>${still ? 'Let Amr move' : 'Keep Amr still'}</span>`;
  }
  stillSwitch.addEventListener('click', () => {
    window.AmrSprite.keepStill(!window.AmrSprite.still);
    updateStillLabel();
    updateMotionLabel();
    hint(window.AmrSprite.still ? 'Amr stays still on every page. You can change this in Chat options.' : 'Amr moves again.');
  });
  motion.addEventListener('click',toggleMotion);
  allow.addEventListener('click',toggleMotion);
  clear.addEventListener('click', () => {
    confirm.hidden = false;
    clear.hidden = true;
    find('.amr-cancel').focus();
  });
  find('.amr-cancel').addEventListener('click', () => { setOptions(false); more.focus(); });
  find('.amr-erase').addEventListener('click', () => {
    pending?.abort();
    stopVoice(true);
    api.clearHistory();
    messages.replaceChildren();
    related.replaceChildren();
    announce.textContent = '';
    displayWelcome(true);
    setOptions(false);
    input.value = '';
    syncComposer();
    more.focus();
    hint('Conversation cleared.');
  });

  // Never use markup from visitors, storage or the model as HTML. Only the
  // prewritten knowledge-base entries below contain trusted HTML.
  function formatAnswer(node, text) {
    node.replaceChildren();
    const token = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>()]+[^\s<>().,!?;:]|\*\*([^*\n]+)\*\*|\*([^\s*](?:[^*\n]*[^\s*])?)\*/gi;
    let last = 0;
    for (const match of text.matchAll(token)) {
      node.append(text.slice(last, match.index));
      if (match[3] || match[4]) node.append(create(match[3] ? 'strong' : 'em', '', match[3] || match[4]));
      else {
        const a = create('a', '', match[1] || match[0]);
        a.href = match[2] || match[0];
        a.target = '_blank';
        a.rel = 'noreferrer noopener';
        node.append(a);
      }
      last = match.index + match[0].length;
    }
    node.append(text.slice(last));
  }
  // An answer that is still being written: marks that are open at its end are closed or left out for now, so nobody sees them.
  function draft(text) {
    text = text.replace(/[*\s]+$/, '').replace(/\[([^\]\n]*)(?:\](?:\([^\s)]*)?)?$/, '$1');
    const marks = text.replace(/(^|\s)\*(?=\s)/g, '$1').match(/\*\*?/g) || [];          // a star between spaces is none
    const open = mark => marks.filter(it => it === mark).length % 2;
    return text + (open('**') ? '**' : open('*') ? '*' : '');
  }
  function message(role, text = '') {
    const row = create('div', 'amr-message amr-' + role);
    row.setAttribute('aria-label', role === 'assistant' ? 'Amr' : 'You');
    const body = create('div', 'amr-answer', text);
    body.dir = 'auto';
    row.append(body);
    messages.append(row);
    return body;
  }
  function finishAnswer(body, text, source) {
    if (source === 'kb') body.innerHTML = text;
    else formatAnswer(body, text);
    const tools = create('div', 'amr-tools');
    tools.append(create('span', '', source === 'kb' ? 'From the portfolio' : source === 'local' ? 'On-device AI' : 'Amr'));
    if (navigator.clipboard?.writeText) {
      const copy = create('button');
      buttonLabel(copy, 'Copy answer', 'copy');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(body.innerText);
          buttonLabel(copy, 'Answer copied', 'check');
          announce.textContent = 'Answer copied.';
          if (!pending) {
            const name = best('catch', 'saved'), figure = [large, small].find(amr => amr?.element.getClientRects().length)?.element;
            lookAt(copy);
            act(name, 1);
            if (name === 'catch' && figure) window.AmrMind?.toss(copy, figure, panel);
          }
          setTimeout(() => buttonLabel(copy, 'Copy answer', 'copy'), 1800);
        } catch { hint('Select the answer to copy it.'); }
      });
      tools.append(copy);
    }
    if (window.AmrParts?.has('not-helpful')) {
      const feedback = create('button', 'amr-unhelpful', 'Not helpful');
      feedback.type = 'button';
      feedback.title = 'Show another way to ask on this device';
      feedback.addEventListener('click', () => {
        if (pending) return;
        act('not-helpful', 1);
        hint('Try adding a topic or asking a shorter question.');
        input.focus({ preventScroll: true });
      });
      tools.append(feedback);
    }
    body.after(tools);
  }
  function suggest(result, question) {
    const items = api.getFollowUps(result.matches.map(m => m.entry.cat))
      .filter(item => item !== question.toLowerCase()).slice(0, 3);
    for (const item of items) {
      const label = item === 'fintech bilinguals' ? 'Fintech Bilinguals' : item[0].toUpperCase() + item.slice(1);
      const choice = create('button', '', label);
      choice.addEventListener('click', () => ask(choice.textContent));
      related.append(choice);
    }
  }
  function syncComposer() {
    const sticky = nearBottom();
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
    send.disabled = !pending && (!input.value.trim() || !!voice);
    mic.disabled = !!pending;
    counter.hidden = input.value.length < 400;
    counter.textContent = input.value.length + '/500';
    if (sticky) bottom();
  }
  function ask(question) {
    if (pending || voice || !question.trim()) return;
    const controller = pending = new AbortController();
    offer.hidden=true;
    const { signal } = controller;
    clearTimeout(peekTimer);
    hush();
    // What the question is about, and time to fetch the pictures for it.
    const meant = window.AmrSprite?.replyPose(question);
    if (meant) window.AmrSprite.loadParts({ fine: true, all: false, also: [meant.pose] });
    let streaming = false, waited = false;
    const waiting = () => !streaming && pending === controller && panel.open;
    // While the answer is on its way he rubs his hands, because he looks forward to it, and then he takes his coffee.
    let waitTimer = setTimeout(() => {
      if (!waiting()) return;
      if (window.AmrParts?.ready('rubs')) act('rubs', 1, amr => { if (waiting() && !waited) amr.play('think'); });
      waitTimer = setTimeout(longer, 3600);
    }, 2400);
    const longer = () => {
      if (!waiting()) return;
      waited = true;
      act('wait');
      // After a long time he looks at his watch.
      waitTimer = setTimeout(() => { if (waiting()) act(inTurn('watch', 'whistle', 'wait'), 1, amr => { if (waiting()) amr.play('wait'); }); }, 9000);
    };
    spoken = 0;
    const current = () => pending === controller;
    displayWelcome(false);
    act('think');
    related.replaceChildren();
    message('user', question);
    const reply = message('assistant', 'Thinking…');
    reply.classList.add('amr-waiting');
    announce.textContent = 'Amr is thinking.';
    buttonLabel(send, 'Stop reply', 'stop');
    send.classList.add('amr-stop');
    if (matchMedia('(pointer:coarse)').matches) input.blur();
    else input.focus({ preventScroll: true });
    syncComposer();
    bottom();
    hint('');
    function settle() {
      clearTimeout(waitTimer);
      reply.classList.remove('amr-waiting');
      pending = null;
      buttonLabel(send, 'Send message', 'up');
      send.classList.remove('amr-stop');
      syncComposer();
    }
    function failed(err) {
      if (!current()) return;
      settle();
      const stopped = signal.aborted;
      hush();
      if (stopped) act('rest');
      else if (lastFailure === question) act('facepalm', 1);
      else act(inTurn('hair', 'oops'), 1, amr => { if (!pending && !input.value) amr.play('sorry', 1); });
      lastFailure = stopped ? null : question;
      const limited = err?.message === 'rate_limited';
      const reason = stopped ? 'Reply stopped.' : limited
        ? 'The chat limit has been reached. Please try again later.'
        : 'I couldn’t finish that reply. Please try again.';
      if (!stopped || reply.textContent === 'Thinking…') reply.textContent = '';
      reply.append(create('span', 'amr-status', reason));
      if (!limited) {
        const retry = create('button', '', 'Try again');
        retry.addEventListener('click', () => ask(question));
        related.append(retry);
      }
      announce.textContent = reason;
      bottom();
    }
    function done(text, result, stats) {
      if (!current()) return;
      const sticky = nearBottom();
      settle();
      hush();
      lastFailure = null;
      finishAnswer(reply, text, stats?.source);
      announce.textContent = reply.textContent;
      suggest(result, question);
      if (sticky) bottom();
      if (panel.open && !input.value && !voice) {
        const answer = reply.textContent.trim();
        const ending = !answer || (stats?.source === 'kb' && !result.matches.length) || /^(?:I (?:couldn't find|don’t know|don't know)|no (?:matches|results)|لم أجد)/i.test(answer) ? 'no-answer'
          : /[?؟]$/.test(answer) ? 'ask-you'
          : reply.querySelector('ol') || /(?:^|\n)\s*1[.)] /.test(text) ? 'count'
          : reply.querySelector('a[href]') || /https?:\/\//i.test(text) ? 'show' : '';
        act(ending && !meant?.said ? ending : meant ? best(meant.pose, 'approve') : inTurn('approve', 'thumbs', 'wink', 'guns', 'snap'), 1, () => { if (!pending && !voice && !input.value) readAlong(reply); });
      } else if (!input.value && !voice) act('rest');
      else act(voice ? 'listen' : best('type', 'write'));
      window.VDna?.addXp?.(2);
    }
    signal.addEventListener('abort', () => failed(), { once: true });
    api.streamChat(question, text => {
      if (!current()) return;
      const sticky = nearBottom();
      if (!streaming && text) {
        clearTimeout(waitTimer);
        act(waited ? 'snap' : 'idea', 1, amr => { if (current()) amr.play('talk'); });
      }
      if (!text) return;
      streaming = true;
      say(text.slice(spoken));
      spoken = text.length;
      reply.classList.remove('amr-waiting');
      formatAnswer(reply, draft(text));
      if (sticky) bottom();
    }, done, failed, signal).catch(failed);
  }
  for (const row of api.chatHistory) {
    if (row.role === 'assistant') finishAnswer(message('assistant'), row.content);
    else message('user', row.content);
  }
  find('.amr-starters').addEventListener('click', event => {
    const choice = event.target.closest('button');
    if (choice) ask(choice.textContent);
  });
  input.addEventListener('input', event => {
    clearTimeout(peekTimer);
    if (!input.value) schedulePeek();
    syncComposer();
    if (pending || voice) return;
    if (!input.value) act('rest');
    else if (input.value.length===(event.data?.length || 1) || event.inputType==='insertFromPaste') act(best('type', 'write'));
    else for (const amr of [large, small]) amr?.nudge('tap', 1);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) {
      event.preventDefault();
      if (!pending && !send.disabled) form.requestSubmit();
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) { pending.abort(); return; }
    if (!input.value.trim() || voice) return;
    const question = input.value.trim();
    input.value = '';
    ask(question);
  });

  // Native dictation where available. The fallback only downloads Whisper
  // after the mic is used. Audio stays on the device in this fallback.
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  mic.hidden = !Recognition && !(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  let model;
  async function transcribe(recording) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    const context = new Audio({ sampleRate: 16000 });
    let audio;
    try {
      const decoded = await context.decodeAudioData(await recording.arrayBuffer());
      audio = decoded.getChannelData(0);
    } finally { await context.close(); }
    if (!model) {
      model = import('https://esm.run/@xenova/transformers')
        .then(m => m.pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', { quantized: true }))
        .catch(err => { model = null; throw err; });
    }
    const answer = await (await model)(audio);
    return answer.text?.trim();
  }
  const release = stream => stream?.getTracks().forEach(track => track.stop());
  function stopVoice(cancel) {
    if (!voice) return;
    const active = voice;
    if (cancel) {
      voice = null;
      clearTimeout(active.timer);
      buttonLabel(mic, 'Dictate message', 'mic');
      mic.classList.remove('amr-recording');
      hint('');
      syncComposer();
      act('rest');
    }
    const { recorder, speech, stream } = active;
    try {
      if (speech) cancel ? speech.abort() : speech.stop();
      if (recorder?.state === 'recording') recorder.stop();
    } finally { release(stream); }
  }
  mic.addEventListener('click', async () => {
    if (voice) { stopVoice(voice.transcribing || !voice.started); return; }
    const active = voice = {};
    buttonLabel(mic, 'Stop dictation', 'stop');
    mic.classList.add('amr-recording');
    syncComposer();
    hint('Allow microphone access to dictate.', 0);
    const start = () => {
      active.started = true;
      hint('Listening… Tap stop when you’re done.', 0);
      act('listen');
      active.timer = setTimeout(() => { if (voice === active) stopVoice(false); }, 30000);
    };
    const finish = (text, error) => {
      if (active !== voice) return;
      stopVoice(true);
      if (text) {
        input.value = [input.value.trim(), text.trim()].filter(Boolean).join(' ').slice(0, input.maxLength);
        syncComposer();
        input.focus();
      } else hint(error || 'I didn’t catch that. Try again or type your question.');
    };
    try {
      if (Recognition) {
        const speech = active.speech = new Recognition();
        speech.lang = 'en-US';
        speech.onstart = () => { if (active === voice) start(); };
        speech.onresult = e => finish(e.results[0]?.[0]?.transcript);
        speech.onerror = e => finish('', e.error === 'not-allowed' ? 'Allow microphone access or type your question.' : '');
        speech.onend = () => finish('');
        speech.start();
      } else {
        const stream = active.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (active !== voice) { release(stream); return; }
        const recorder = active.recorder = new MediaRecorder(stream);
        const chunks = [];
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onerror = () => finish('');
        recorder.onstop = async () => {
          release(stream);
          if (active !== voice) return;
          active.transcribing = true;
          hint('Transcribing on this device… Tap stop to cancel.', 0);
          try { finish(await transcribe(new Blob(chunks, { type: recorder.mimeType }))); }
          catch { finish('', 'Voice input is unavailable. Please type your question.'); }
        };
        recorder.start();
        start();
      }
    } catch { finish('', 'Allow microphone access or type your question.'); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopVoice(true);
  });
  window.addEventListener('AmrOS:Suspended', () => {
    stopVoice(true);
    sprite?.react('rest');
  });
  window.addEventListener('AmrOS:Revived', () => { if (!panel.open) sprite?.react('listen'); });
  if (document.getElementById('topBtns') && !window._peripheralsShown) {
    launcher.hidden = true;
    window.addEventListener('AmrOS:PeripheralsReady', () => { launcher.hidden = false; }, { once: true });
  }
  window._openMascot = openChat;
  window.TermCmds.mascot = () => {
    setTimeout(openChat, 200);
    return 'Opening Ask Amr…';
  };
})();

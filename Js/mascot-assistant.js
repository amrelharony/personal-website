// Ask Amr, the chat. Visitors choose a question, and Amr gives the answer that stands in Js/amr-answers.js. Or they type one, and
// the AI service of Amr's sites answers it. Without the service there is no box to type in, and the rest works as always.
// Js/amr-sprite.js moves him, and this file only tells him what happens in the conversation.
(() => {
  'use strict';
  if (!window.AmrAnswers || document.querySelector('.amr-launcher')) return;
  const { questions, topics, pages, liked, ai } = window.AmrAnswers;
  const [intro, starters] = pages[location.pathname.replace(/\.html$|\/$/g, '')] || pages[''];

  const paths = {
    close: 'M6 6l12 12M18 6 6 18',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    next: 'M5 12h14m-5-5 5 5-5 5',
    out: 'M8 16 17 7M9 7h8v8',
    up: 'M12 19V5M6 11l6-6 6 6',
    stop: 'M7 7h10v10H7z',
    again: 'M5 12a7 7 0 1 0 2-5L4 10M4 4v6h6',
    pause: 'M9 5v14M15 5v14',
    play: 'M8 5l11 7-11 7z',
    phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2zM11 19h2',
    copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
    check: 'M5 13l4 4 10-10',
    book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    radio: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M8 7a6 6 0 0 0 0 10M16 7a6 6 0 0 1 0 10M5 4a10 10 0 0 0 0 16M19 4a10 10 0 0 1 0 16',
    calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15l2 2 4-4',
    microphone: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8',
    mail: 'M3 5h18v14H3zM3 7l9 6 9-6',
    user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21a8 7 0 0 1 16 0'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === 'more' ? 3.3 : 1.8}"><path d="${paths[name]}"/></svg>`;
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
  panel.lang = launcher.lang = 'en';                // also on the Arabic page
  panel.innerHTML = `
    <div class="amr-top">
      <div class="amr-stage" aria-hidden="true"></div>
      <div class="amr-title"><strong id="amr-title">Ask Amr</strong><span>Pick a question</span></div>
      <button type="button" class="amr-more" aria-expanded="false" aria-controls="amr-options" aria-label="Chat options" title="Chat options">${icon('more')}</button>
      <button type="button" class="amr-close" aria-label="Close chat" title="Close chat" autofocus>${icon('close')}</button>
    </div>
    <div id="amr-options" hidden>
      <button type="button" class="amr-motion">${icon('phone')}<span>Enable tilt</span></button>
      <button type="button" class="amr-still-switch"></button>
      <button type="button" class="amr-again">${icon('again')}Start over</button>
      <small class="amr-gestures">Drag Amr to put him anywhere on the page. With the keyboard, focus the Ask Amr label and press Shift with an arrow key, and Shift+Home brings him back. Hold the Ask Amr label on the page to meet a little bird, or focus it and press Shift+Enter. Try holding his hand or shoes twice.</small>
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
    <div class="amr-hint" role="status"></div>
    <form class="amr-compose" hidden>
      <div>
        <textarea aria-label="Your own question" aria-describedby="amr-ai-note" placeholder="Or ask your own question…" rows="1" maxlength="500" dir="auto" enterkeyhint="send"></textarea>
        <button type="submit" class="amr-send" aria-label="Send question" title="Send question" disabled>${icon('up')}</button>
      </div>
      <small id="amr-ai-note"></small>
    </form>
    <nav class="amr-topics" aria-label="Topics">${topics.map(({ name, icon: glyph, questions: [first] }) =>
      `<button type="button" data-ask="${first}">${icon(glyph)}<span>${name}</span></button>`).join('')}</nav>
    <div class="amr-announcement" role="status" aria-atomic="true"></div>`;
  document.body.append(launcher, panel);

  const find = selector => panel.querySelector(selector);
  const feed = find('.amr-feed');
  const welcome = find('.amr-hello');
  const host = find('.amr-host');
  const messages = find('.amr-messages');
  const related = find('.amr-related');
  const tabs = [...panel.querySelectorAll('.amr-topics button')];
  const notice = find('.amr-hint');
  const announce = find('.amr-announcement');
  const more = find('.amr-more');
  const options = find('#amr-options');
  const motion = find('.amr-motion');
  const stillSwitch = find('.amr-still-switch');
  const offer = find('.amr-offer');
  const allow = find('.amr-allow');
  const later = find('.amr-later');
  const again = find('.amr-again');
  const sprite = window.AmrSprite?.mount(launcher);
  // The questions of this conversation, each with its two rows, and the topic it is about.
  const asked = new Map();
  let topic = null, opener, hintTimer;
  // In the chat Amr stands large beside the conversation, from hair to shoes. In a low window, such as on a phone that lies on its
  // side, there is a small one in the corner instead. Both do the same, and only one of them shows.
  let large, small, touched, times = 0, peekTimer, invitationTimer;
  function bringAmr() {
    if (large || !window.AmrSprite) return;
    small = window.AmrSprite.portrait(host);
    large = window.AmrSprite.portrait(find('.amr-stage'), { fine: true, above: 320 });        // from there his headphones come
    // Reserve the final header while the poster is displayed. Swapping it for
    // the canvas must not move either consent button under a finger.
    panel.classList.add('amr-full');
    // Without a mouse there is less to look at, so there his other heads can wait. The quiet poses are for later as well.
    const him = large, mouse = matchMedia('(pointer: fine)').matches, roomy = matchMedia('(min-width: 761px)').matches;
    const parts = { fine: true, all: false, also: ['ways', 'more', 'quick', 'heads', 'things', ...mouse || roomy ? ['looks'] : [], ...roomy ? ['calm'] : []] };
    act('hello', 1);
    small.wake(parts);
    him.wake(parts).then(ready => {
      if (!ready || him !== large) return;
      faceChat();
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
  // Whatever he does next, he stops talking first.
  function act(name, rounds, next) {
    for (const amr of [large, small]) {
      amr?.hush();
      amr?.play(name, rounds).then(ended => { if (ended) next?.(amr); });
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
  // Where he stands beside the conversation he turns to it. On phones it is below him, and he faces the visitor.
  function faceChat() {
    if (large?.element.getClientRects().length) large.beside(large.element.getBoundingClientRect().right < feed.getBoundingClientRect().left + 90);
  }
  // He speaks the beginning of an answer: a sentence, or as much of it as he can say in about six seconds. The gesture that belongs to
  // the answer starts it, then he talks on with his hands, and at the end he looks at what he said.
  let told = 0;
  function tell(answer, pose, reply) {
    const start = answer.slice(0, 76), [words] = start.match(/^[^]{29,}\D[.?!:](?=\s|$)/) || start.match(/^[^]*(?=\s)/) || [start], turn = ++told;
    for (const amr of [large, small]) {
      if (!amr) continue;
      amr.hush();
      const end = performance.now() + amr.say(words);
      answering = Math.max(performance.now() + 2800, end);
      amr.play(best(pose, 'approve'), 1).then(ended => {
        const left = end - performance.now();
        if (!ended || turn !== told) return;
        if (left < 800) return lookAt(reply);
        amr.play('talk');
        setTimeout(() => {
          if (turn !== told || amr.playing !== 'talk') return;
          amr.rest();
          lookAt(reply);
        }, left);
      });
    }
  }
  const partAt = event => large?.partAt(event.clientX, event.clientY) || small?.partAt(event.clientX, event.clientY) || '';
  // Touching his hair, face, hands, jacket or shoes gets an answer, and touching the same part again gets another one.
  function touch(event) {
    const part = !event.target.closest('button, a, form') && partAt(event);
    if (!part) return false;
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
      if (panel.open && !document.hidden) act(inTurn('ask-me', 'cuff', 'peek', 'joined', 'whistle', 'peekaboo', 'wait'), 1);
    }, 20000);
  }
  // The pictures for an answer that may come next.
  const fetchPose = name => questions[name] && window.AmrSprite?.loadParts({ fine: true, all: false, also: [questions[name].pose] });
  // He points at the question or the link under the pointer.
  let aimed, aimTimer, answering = 0;
  function aim(event) {
    const choice = event?.pointerType === 'mouse' && event.target.closest('[data-ask], .amr-messages a');
    if (choice) for (const amr of [large, small]) amr?.point(event.clientX, event.clientY);
    if (choice && choice === aimed) return;
    clearTimeout(aimTimer);
    if (aimed && !choice) for (const amr of [large, small]) amr?.point();
    aimed = choice || null;
    if (choice) aimTimer = setTimeout(() => {
      const stage = find('.amr-stage').getBoundingClientRect(), left = event.clientX < stage.left + stage.width / 2;
      fetchPose(choice.dataset.ask);
      if (panel.open && performance.now() > answering) act(!left ? 'show' : choice.matches('a') ? best('this-one', 'there') : 'there', 1);
    }, 80);
  }
  // The last question stands at the top, with its answer below. Before the first question it is the greeting.
  // It stays there when the window changes, such as when a phone is turned, until the visitor scrolls.
  let follows = true;
  function showLast() {
    follows = true;
    const row = [...asked.values()].at(-1)?.[0];
    if (row) feed.scrollTop += row.getBoundingClientRect().top - feed.getBoundingClientRect().top - 14;
    else feed.scrollTop = 0;
  }
  const hint = (message, ms = 4000) => {
    clearTimeout(hintTimer);
    notice.textContent = message;
    if (ms) hintTimer = setTimeout(() => { notice.textContent = ''; }, ms);
  };
  function questionButton(name, glyph) {
    const button = create('button', '', questions[name].ask);
    button.type = 'button';
    button.dataset.ask = name;
    if (glyph) button.innerHTML = icon(glyph) + `<span>${questions[name].ask}</span>` + icon('next');
    return button;
  }
  const topicOf = name => topic?.questions.includes(name) ? topic : topics.find(it => it.questions.includes(name));
  function displayWelcome(show) {
    welcome.hidden = !show;
    if (show) find('.amr-starters').replaceChildren(...[...new Set([...liked[sprite?.interest()] || [], ...starters])].slice(0, 3)
      .map(name => questionButton(name, topics.find(it => it.questions.includes(name)).icon)));
    const position = find(show ? '.amr-intro' : '.amr-top');
    if (host.parentElement !== position) position.prepend(host);
  }
  function resizeChat() {
    if (!panel.open) return;
    const view = window.visualViewport;
    panel.style.setProperty('--amr-height', (view?.height || innerHeight) + 'px');
    panel.style.setProperty('--amr-top', (view?.offsetTop || 0) + 'px');
    if (follows) showLast();
    faceChat();
  }
  function setOptions(show) {
    options.hidden = !show;
    more.setAttribute('aria-expanded', String(show));
    again.disabled = !asked.size;
    if (show) {
      updateMotionLabel();
      updateStillLabel();
      ([motion, stillSwitch, again].find(it => !it.hidden && !it.disabled) || more).focus();
    }
  }
  function openChat() {
    if (panel.open) return;
    opener = document.activeElement;
    panel.showModal();
    document.documentElement.classList.add('amr-chat-open');
    launcher.setAttribute('aria-expanded', 'true');
    sprite?.setOpen(true);
    displayWelcome(!asked.size);
    clearTimeout(invitationTimer);
    bringAmr();
    schedulePeek();
    if (sprite?.motionStatus().offer) {
      if (!welcome.hidden) find('.amr-intro').after(offer);
      else feed.append(offer);
      offer.hidden=false;
      sprite.markOffered();
    }
    resizeChat();
    showLast();
    offerTyping();
  }
  function closeChat() {
    if (!panel.open) return;
    offer.hidden=true;
    setOptions(false);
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
    fetchPose(event.target.closest('[data-ask]')?.dataset.ask);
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
  for (const kind of ['wheel', 'touchmove', 'keydown']) feed.addEventListener(kind, () => { follows = false; }, { passive: true });
  feed.addEventListener('pointerdown', event => { if (event.target === feed) follows = false; }, { passive: true });          // the scrollbar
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
    try {
      if (on) {
        sprite.disableMotion();
        hint('Tilt disabled.');
      } else if (await sprite.enableMotion()) {
        if (panel.open) act('approve', 1);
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
      if (panel.open) more.focus({preventScroll:true});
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
  again.addEventListener('click', () => {
    asked.clear();
    said.length = 0;
    pending?.abort();
    topic = null;
    markTopic();
    messages.replaceChildren();
    related.replaceChildren();
    announce.textContent = '';
    displayWelcome(true);
    setOptions(false);
    showLast();
    act('hello', 1);
    find('.amr-starters button').focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------- questions and answers

  function markTopic() {
    tabs.forEach((tab, i) => tab.setAttribute('aria-current', String(topics[i] === topic)));
  }
  const plain = answer => answer.replaceAll('**', '');
  // Lines that start with a dot, a dash or a number are a list, and every other line is a paragraph. Words between two stars are
  // bold, and addresses become links. Everything else stays text, whoever wrote it.
  function write(body, words) {
    body.replaceChildren();
    for (const line of words.split('\n').map(line => line.trim().replace(/^#+ /, '')).filter(Boolean)) {
      const [, mark = '', rest] = line.match(/^(?:(•|[-*](?= )|\d{1,2}[.)](?= )) *)?(.+)$/), kind = !mark ? 'P' : /\d/.test(mark) ? 'OL' : 'UL';
      if (kind !== 'P' && body.lastChild?.nodeName !== kind) body.append(create(kind));
      const item = create(mark ? 'li' : 'p');
      let last = 0;
      for (const { 0: all, 1: bold, 2: label, 3: address, index } of rest.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|https:\/\/[^\s<>()]*[^\s<>().,!?;:*]/g)) {
        item.append(rest.slice(last, index), bold ? create('strong', '', bold)
          : linkTo([label || all.slice(8), (address || all).replace(/^https:\/\/(?:www\.)?amrelharony\.com(?=\/|$)/, '') || '/']));
        last = index + all.length;
      }
      item.append(rest.slice(last));
      (mark ? body.lastChild : body).append(item);
    }
  }
  function message(role, words) {
    const row = create('div', 'amr-message amr-' + role);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', role === 'assistant' ? 'Amr' : 'You');
    const body = create('div', 'amr-answer');
    body.dir = 'auto';
    write(body, words);
    row.append(body);
    messages.append(row);
    return row;
  }
  function linkTo([words, address]) {
    const link = create('a', '', words), away = !address.startsWith('/');
    link.href = address;
    if (away) {
      link.target = '_blank';
      link.rel = 'noopener';
      link.insertAdjacentHTML('beforeend', icon('out') + '<span class="amr-unseen">, opens in a new tab</span>');
    } else if (address.endsWith('.pdf')) link.download = '';
    else link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      closeChat();
      if (link.pathname !== location.pathname || link.hash) return;
      event.preventDefault();            // he is on this page already
      scrollTo({ top: 0 });
    });
    return link;
  }
  function toolsFor(answer, links) {
    const tools = create('div', 'amr-tools');
    if (navigator.clipboard?.writeText) {
      const copy = create('button');
      copy.type = 'button';
      buttonLabel(copy, 'Copy answer', 'copy');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(plain(answer));
          buttonLabel(copy, 'Answer copied', 'check');
          announce.textContent = 'Answer copied.';
          const name = best('catch', 'saved'), figure = [large, small].find(amr => amr?.element.getClientRects().length)?.element;
          lookAt(copy);
          act(name, 1);
          if (name === 'catch' && figure) window.AmrMind?.toss(copy, figure, panel);
          setTimeout(() => buttonLabel(copy, 'Copy answer', 'copy'), 1800);
        } catch { hint('Select the answer to copy it.'); }
      });
      tools.append(copy);
    }
    // It tells nobody. He only offers another way to ask.
    const feedback = create('button', 'amr-unhelpful', 'Not helpful');
    feedback.type = 'button';
    feedback.addEventListener('click', () => {
      act(inTurn('not-helpful', 'no-answer', 'facepalm', 'comfort'), 1);
      const [name, address] = questions.contact.links[0];
      // Below the button, so that nothing moves under the finger.
      if (!tools.nextSibling && ![...links.children].some(link => link.href === address)) {
        const row = create('div', 'amr-links');
        row.append(linkTo([name, address]));
        tools.after(row);
      }
      hint('Try another question, or send me yours on LinkedIn.', 7000);
      setTimeout(() => (tools.nextSibling || feedback).scrollIntoView({ block: 'nearest' }), 600);          // not between two quick taps
    });
    tools.append(feedback);
    return tools;
  }
  // First the other questions of this topic, then the topics that are still new.
  function suggest() {
    const fresh = names => names.filter(name => !asked.has(name)).slice(0, 3), here = topic ? fresh(topic.questions) : [];
    related.replaceChildren(...(here.length ? here : fresh(topics.map(it => it.questions[0]))).map(name => questionButton(name)));
  }
  function ask(name) {
    const { ask: question, answer, links, pose } = questions[name];
    pending?.abort();
    said.push({ role: 'user', text: question }, { role: 'assistant', text: plain(answer) });
    offer.hidden = true;
    hint('');
    displayWelcome(false);
    for (const row of asked.get(name) || []) row.remove();          // asked again, it moves to the end
    const news = !asked.delete(name), row = message('user', question), reply = message('assistant', answer);
    asked.set(name, [row, reply]);
    const buttons = create('div', 'amr-links');
    buttons.append(...links.map(linkTo));
    reply.append(buttons, toolsFor(answer, buttons));
    topic = topicOf(name);
    markTopic();
    suggest();
    // The button that was pressed is gone, so the keyboard goes on from the answer.
    reply.tabIndex = -1;
    reply.focus({ preventScroll: true });
    showLast();
    announce.textContent = plain(answer);
    fetchPose(name);
    tell(plain(answer), pose, reply);
    schedulePeek();
    if (news) window.VDna?.addXp?.(2);
  }
  panel.addEventListener('click', event => {
    const name = event.target.closest('[data-ask]')?.dataset.ask;
    if (!name) return;
    // A topic starts with its own first question, also where another topic has the same one.
    const tab = tabs.indexOf(event.target.closest('.amr-topics button'));
    if (tab >= 0) topic = topics[tab];
    ask(name);
  });

  // ---------------------------------------------------------------- questions in the visitor's own words

  // The AI service answers them from what this site says (scripts/ask-amr-notes.mjs). When the chat opens it only asks whether the
  // service is there. A question goes out when the visitor sends it, with the last three questions and answers. Nothing is stored.
  const form = find('.amr-compose'), input = find('textarea'), send = find('.amr-send'), said = [];
  let pending, service;
  function offerTyping() {
    if (service || !ai) return;
    service = fetch(ai, { credentials: 'omit' }).then(reply => reply.json()).then(({ on, by }) => {
      if (!on) throw new Error('off');
      find('#amr-ai-note').textContent = `AI by ${by} answers from this site and can be wrong. Please leave out personal details.`;
      find('.amr-title span').textContent = 'Pick or type a question';
      form.hidden = false;
      resizeChat();
    }).catch(() => { service = null; });
  }
  const TROUBLE = {
    visitor_limit: 'That was your last typed question for today. The questions below still work.',
    slow_down: 'That was quick. Please try again in a minute.',
    stopped: 'Stopped.',
  };
  function syncTyping() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
    send.disabled = !pending && !input.value.trim();
  }
  // An answer that is still being written: marks that are open at its end are left out for now, so nobody sees them.
  const draft = text => {
    text = text.replace(/\[([^\]\n]*)(?:\](?:\([^\s)]*)?)?$/, '$1').replace(/\*+$/, '');
    return text.split('**').length % 2 ? text : text + '**';
  };
  async function askAi(question) {
    const mine = pending = new AbortController(), history = said.slice(-6);
    offer.hidden = true;
    hint('');
    displayWelcome(false);
    const row = message('user', question), reply = message('assistant', 'Thinking…'), body = reply.firstChild;
    reply.classList.add('amr-waiting');
    asked.set(mine, [row, reply]);
    topic = null;
    markTopic();
    related.replaceChildren();
    buttonLabel(send, 'Stop the answer', 'stop');
    if (matchMedia('(pointer: coarse)').matches) input.blur();
    syncTyping();
    showLast();
    announce.textContent = 'Amr is thinking.';
    act('think');
    clearTimeout(peekTimer);
    let text = '', trouble = 'unavailable', speaks = false;
    const speak = () => { if (!speaks && panel.open) { speaks = true; tell(plain(text), 'idea', reply); } };
    try {
      const response = await fetch(ai, {
        method: 'POST', credentials: 'omit', signal: mine.signal, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, history, page: { title: document.title, text: location.pathname } }),
      });
      if (!response.ok) trouble = (await response.json()).error;
      else for (let reader = response.body.pipeThrough(new TextDecoderStream()).getReader(), rest = '', part; !(part = await reader.read()).done;) {
        const events = (rest + part.value).split('\n\n');
        rest = events.pop();
        for (const event of events) {
          const { text: more, done, error } = JSON.parse(event.slice(6));
          if (done) trouble = '';
          if (error) trouble = error;
          if (!more) continue;
          text += more;
          reply.classList.remove('amr-waiting');
          write(body, draft(text));
          if (follows) showLast();
          if (text.length > 90) speak();
        }
      }
    } catch {}
    if (mine.signal.aborted) trouble = 'stopped';
    if (pending === mine) {
      pending = null;
      buttonLabel(send, 'Send question', 'up');
      syncTyping();
    }
    if (!asked.has(mine)) return;                    // the visitor started over
    reply.classList.remove('amr-waiting');
    write(body, trouble ? draft(text) : text);
    if (trouble) body.append(create('p', 'amr-trouble', TROUBLE[trouble] || (text ? 'The answer broke off. Please ask again.' : 'I can’t answer typed questions right now. The questions below still work.')));
    if (text) {
      const links = create('div', 'amr-links'), tools = toolsFor(text, links);
      tools.prepend(create('span', 'amr-by-ai', 'AI answer'));
      reply.append(links, tools);
      if (!trouble) said.push({ role: 'user', text: question }, { role: 'assistant', text });
    }
    if ([...asked.keys()].at(-1) !== mine) return;             // another question came after it
    suggest();
    if (follows) showLast();
    announce.textContent = body.textContent;
    if (!trouble) speak();
    else if (panel.open) act(mine.signal.aborted ? 'rest' : 'sorry', 1);
    schedulePeek();
    if (!trouble) window.VDna?.addXp?.(2);
  }
  input.addEventListener('input', event => {
    syncTyping();
    clearTimeout(peekTimer);
    if (!input.value) { schedulePeek(); act('rest'); }
    else if (input.value.length === (event.data?.length || 1)) act(best('type', 'write'));
  });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey) return;
    event.preventDefault();
    if (!pending) form.requestSubmit();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) return pending.abort();
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    askAi(question);
  });

  // The AI that used to answer here kept conversations in this browser, and for some visitors also its models, which are large.
  // What is left of them goes.
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('elharonyclaw_history')) localStorage.removeItem(key);
    window.caches?.keys().then(names => names.filter(name => /^webllm\/|^transformers-cache$/.test(name)).forEach(name => caches.delete(name))).catch(() => {});
  } catch {}

  window.addEventListener('AmrOS:Suspended', () => sprite?.react('rest'));
  window.addEventListener('AmrOS:Revived', () => { if (!panel.open) sprite?.react('listen'); });
  if (document.getElementById('topBtns') && !window._peripheralsShown) {
    launcher.hidden = true;
    window.addEventListener('AmrOS:PeripheralsReady', () => { launcher.hidden = false; }, { once: true });
  }
  window._openMascot = openChat;
  // Only the homepage has a terminal.
  if (window.TermCmds) window.TermCmds.mascot = () => {
    setTimeout(openChat, 200);
    return 'Opening Ask Amr…';
  };
})();

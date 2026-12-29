// Ask Amr, the chat. Visitors choose a question, and Amr gives the answer that stands in Js/amr-answers.js.
// The prepared questions stay local. A separate, optional online panel has its own input and consent.
(() => {
  'use strict';
  if (!window.AmrAnswers || document.querySelector('.amr-launcher')) return;
  const { questions, topics, pages, liked } = window.AmrAnswers;
  const [intro, starters] = pages[location.pathname.replace(/\.html$|\/$/g, '')] || pages[''];

  const paths = {
    close: 'M6 6l12 12M18 6 6 18',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    next: 'M5 12h14m-5-5 5 5-5 5',
    out: 'M8 16 17 7M9 7h8v8',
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
    user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21a8 7 0 0 1 16 0',
    ball: 'M12 3l7 3 2 7-4 7-8 1-6-6 2-8zM5 7l6 4-2 10M11 11l8-5M11 11l10 2',
    padel: 'M10 3a7 7 0 0 1 5 12l-2 1-4-1a7 7 0 0 1 1-12zM11 16l-2 6M8 8h.1M12 8h.1M10 11h.1M18 19a2 2 0 1 0 .1 0',
    light: 'M8 2h8v20H8zM12 6.500h.1M12 12h.1M12 17.500h.1'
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
      <small class="amr-gestures">Drag Amr to put him anywhere on the page, or double-click an empty spot and he comes there. Put on the edge of a card, he sits down. With the keyboard, focus the Ask Amr label and press Shift with an arrow key, and Shift+Home brings him back. Hold the Ask Amr label on the page to meet a little bird, or focus it and press Shift+Enter. Try holding his hand or shoes twice.</small>
    </div>
    <div class="amr-feed" role="region" aria-label="Conversation" tabindex="0">
      <div class="amr-hello">
        <div class="amr-intro">
          <div class="amr-host" aria-hidden="true"></div>
          <div><h2>Hi, I’m Amr.</h2><p>${intro}</p></div>
        </div>
        <div class="amr-starters"></div>
        <div class="amr-games" role="group" aria-label="Play with me" hidden>
          <span aria-hidden="true">Play with me</span>
          <button type="button" data-play="ball">${icon('ball')}Paper ball</button>
          <button type="button" data-play="padel">${icon('padel')}Padel</button>
          <button type="button" data-play="light" aria-label="Red light, green light" title="Red light, green light">${icon('light')}Red light</button>
        </div>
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
  let topic = null, latest = null, opener, hintTimer;       // latest: the question that was asked last
  // In the chat Amr stands large beside the conversation, from hair to shoes. In a low window, such as on a phone that lies on its
  // side, there is a small one in the corner instead. Both do the same, and only one of them shows.
  let large, small, touched, did = '', times = 0, peekTimer, invitationTimer;
  // He was drawn for this window as well: he pulls it in, catches the question, looks it up and brings the link. in his hands is a
  // small copy of it, see Js/amr-props.js. FIRST: what may be needed soon, and NEXT: what comes after the first answer.
  const OPENS = 'slides-the-window-open', WAITS = 'waits-for-your-choice', ALONG = 'points-along-the-questions', SIGNS = 'one-sign-for-each-topic-';
  const FIRST = ['catches-your-question', WAITS], NEXT = ['serves-you-the-link', 'follows-the-line-with-his-finger', 'brings-the-next-question', 'looks-it-up', 'fetches-a-better-one', 'two-of-the-same', 'squares-his-papers'];
  let held = null, about = '';
  const isRoomy = () => matchMedia('(min-width: 761px) and (min-height: 501px)').matches;
  const fetchFilms = names => { if (moves()) window.AmrSprite?.loadParts({ fine: true, all: false, also: names }); };
  launcher.addEventListener('pointerenter', () => { if (isRoomy()) fetchFilms([OPENS]); }, { once: true });
  function bringAmr() {
    if (large || !window.AmrSprite) return;
    small = window.AmrSprite.portrait(host);
    large = window.AmrSprite.portrait(find('.amr-stage'), { fine: true, above: 320, aside: 90 });        // from there his headphones come, and he reaches out to the sides
    // Reserve the final header while the poster is displayed. Swapping it for
    // the canvas must not move either consent button under a finger.
    panel.classList.add('amr-full');
    // Without a mouse there is less to look at, so there his other heads can wait. The quiet poses are for later as well.
    const him = large, mouse = matchMedia('(pointer: fine)').matches, roomy = matchMedia('(min-width: 761px)').matches;
    const parts = { fine: true, all: false, also: ['ways', 'more', 'quick', 'heads', 'things', ...mouse || roomy ? ['looks'] : [], ...roomy ? ['calm'] : []] };
    // He comes up to the visitor, and then he says hello.
    const comes = isRoomy() ? best(OPENS, 'comes-closer', 'hello') : best('comes-closer', 'hello');
    act(comes, 1, amr => { if (comes !== 'hello' && !asked.size) amr.play('hello', 1); });
    small.wake(parts);
    him.wake(parts).then(ready => {
      if (!ready || him !== large) return;
      faceChat();
      window.AmrSprite.loadProps().then(props => { if (props && him === large && !held) held = props.watch(find('.amr-stage'), him); });
      setTimeout(() => { if (him === large) fetchFilms([...FIRST, ...mouse ? [ALONG, SIGNS + 1] : []]); }, mouse ? 300 : 2500);
      setTimeout(() => { if (him === large) window.AmrSprite.loadParts({ fine: true, all: false, also: ['calm', 'looks', ...moves() ? [EXPLAINS[0]] : []] }); }, mouse ? 1200 : 5000);
    });
  }
  function sendAmrHome() {
    held?.stop();
    held = trail = null;
    large?.destroy();
    small?.destroy();
    large = small = null;
    panel.classList.remove('amr-full');
  }
  // One movement after the other: 'the-wind-up-robot>a-hand-says-stop'.
  function run(amr, chain, rounds) {
    const [name, ...rest] = chain.split('>');
    if (trail) { trail = null; for (const one of [large, small]) one?.fly(); }
    if (amr === large) held?.show(name, null, about);
    return amr.play(name, rest.length ? 0 : rounds).then(ended => ended && rest.length ? run(amr, rest.join('>'), rounds) : ended);
  }
  // Without a number of rounds a gesture that repeats goes on until the next one. next() is what follows when it has ended.
  // Whatever he does next, he stops talking first.
  function act(name, rounds, next) {
    for (const amr of [large, small]) {
      amr?.hush();
      if (amr) run(amr, name, rounds).then(ended => { if (ended) next?.(amr); });
    }
  }
  // The first of these that he has all pictures for. What was drawn small would not be sharp where he stands large.
  const isClear = name => { const size = window.AmrParts.drawn(name); return !size || size * 3000 > find('.amr-stage').offsetHeight * devicePixelRatio; };
  const best = (...chains) => chains.find(chain => chain.split('>').every(name => window.AmrParts?.ready(name) && isClear(name))) || chains.at(-1);
  // He explains with one hand, and next time with both.
  const EXPLAINS = ['explains-with-one-hand', 'explains-with-both-hands'];
  // His open hand goes along beside the questions, up and down with the pointer.
  let trail = null;
  function goAlong(y) {
    const stage = find('.amr-stage').getBoundingClientRect();
    if (!stage.height || best(ALONG, '') !== ALONG) return false;
    if (!trail) for (const amr of [large, small]) { amr?.rest(); amr?.fly(ALONG, 0); }
    trail = ALONG;
    held?.show(ALONG);
    for (const amr of [large, small]) amr?.follow(ALONG, Math.min(1, Math.max(0, (y - stage.top - stage.height * .2) / (stage.height * .62))), 130);
    return true;
  }
  function letGo() {
    if (!trail) return;
    trail = null;
    for (const amr of [large, small]) amr?.fly();
  }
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
  function tell(answer, poses, reply) {
    const talks = inTurn(...EXPLAINS, 'talk'), start = answer.slice(0, 76), [words] = start.match(/^[^]{29,}\D[.?!:](?=\s|$)/) || start.match(/^[^]*(?=\s)/) || [start], turn = ++told;
    for (const amr of [large, small]) {
      if (!amr) continue;
      amr.hush();
      const end = performance.now() + amr.say(words);
      answering = Math.max(performance.now() + 6500, end);
      run(amr, best(...poses, 'approve'), 1).then(ended => {
        const left = end - performance.now();
        if (!ended || turn !== told) return;
        answering = Math.max(performance.now(), end);              // now he may point again
        if (left < 800) return lookAt(reply);
        amr.play(talks);
        setTimeout(() => {
          if (turn !== told || amr.playing !== talks) return;
          amr.rest();
          lookAt(reply);
          if (amr === large) setTimeout(() => { if (turn === told && !amr.playing && !trail) ends(reply); }, 1700);
        }, left);
      });
    }
  }
  // When he has said it, he brings what belongs to the answer: its link, its most important words or the next question.
  function ends(reply) {
    const link = reply.querySelector('.amr-links a'), bold = reply.querySelector('strong'), next = related.querySelector('button');
    const could = [link && 'serves-you-the-link', bold && 'follows-the-line-with-his-finger', next && 'brings-the-next-question'].filter(name => name && window.AmrParts?.ready(name) && isClear(name));
    if (!could.length || !panel.open || document.hidden) return;
    const name = inTurn(...could);
    about = { 'serves-you-the-link': link, 'brings-the-next-question': next }[name] || '';
    lookAt(about || bold);
    act(name, 1);
  }
  // What he holds out can be pressed like the button it is a copy of. The keyboard has the button itself.
  function servedAt({ clientX, clientY }) {
    const { left, right, top, bottom } = (about?.matches?.('a,button') && about.isConnected && find('.amr-stage .amr-prop-bubble'))?.getBoundingClientRect?.() || {};
    return clientX > left && clientX < right && clientY > top && clientY < bottom ? about : null;
  }
  const partAt = event => large?.partAt(event.clientX, event.clientY) || small?.partAt(event.clientX, event.clientY) || '';
  // Touching his hair, face, hands, jacket or shoes gets an answer, and touching the same part again gets another one.
  function touch(event) {
    const part = !event.target.closest('button, a') && partAt(event);
    if (!part) return false;
    if (!touched) window.AmrSprite.loadParts({ fine: true });         // he jumps, dances and sneezes too
    times = part === touched ? times + 1 : 0;
    touched = part;
    // He jumps higher than the picture where he stands, which on a phone is right below the edge of the screen.
    const stage = find('.amr-stage').getBoundingClientRect(), low = stage.top - panel.getBoundingClientRect().top < stage.height * .1;
    did = window.AmrSprite.answerTo(part, times, times ? did : '', name => isClear(name) && !(low && name === 'jumps-for-real'));
    act(did, 1);
    schedulePeek();
    return true;
  }
  function schedulePeek() {
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      if (panel.open && !document.hidden && !aimed) act(inTurn(...[WAITS, 'listens-to-you', 'ask-me', 'thinks-and-has-it', 'cuff', 'peek', 'joined', 'whistle', 'peekaboo', 'wait'].filter(window.AmrSprite.may)), 1);
    }, asked.size ? 20000 : 11000);
  }
  // Nobody has asked him to stand still.
  const moves = () => !!window.AmrSprite && !window.AmrSprite.still && !navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The pictures for an answer that may come next.
  const posesOf = name => [].concat(questions[name].pose);
  const fetchPose = (name, waits) => questions[name] && moves() && window.AmrSprite?.loadParts({ fine: true, all: false, also: posesOf(name).flatMap(chain => chain.split('>')), waits });
  // He points at the question or the link under the pointer.
  let aimed, aimTimer, answering = 0;
  function aim(event) {
    const choice = event?.pointerType === 'mouse' && event.target.closest('[data-ask], .amr-messages a, .amr-more, .amr-again');
    const sign = !choice ? 0 : tabs.indexOf(choice) + 1 || (choice === more ? 7 : choice === again ? 8 : 0), row = choice && !sign && choice.matches('[data-ask]');
    if (choice && !sign && !trail) for (const amr of [large, small]) amr?.point(event.clientX, event.clientY);
    if (trail && row) goAlong(event.clientY);
    if (choice && choice === aimed) return;
    clearTimeout(aimTimer);
    if (!row) letGo();
    if (!sign) for (const amr of [large, small]) if (amr?.playing.startsWith(SIGNS)) amr.rest();
    if (aimed && (!choice || sign)) for (const amr of [large, small]) amr?.point();
    aimed = choice || null;
    if (choice) aimTimer = setTimeout(() => {
      const stage = find('.amr-stage').getBoundingClientRect(), left = event.clientX < stage.left + stage.width / 2;
      fetchPose(choice.dataset.ask);
      if (row || sign) fetchFilms([row ? ALONG : SIGNS + 1]);              // they may be gone again after a while
      if (!panel.open || performance.now() <= answering) return;
      if (row && goAlong(event.clientY)) for (const amr of [large, small]) amr?.point();
      else if (sign && best(SIGNS + sign, '')) act(SIGNS + sign);
      else act(!left ? 'show' : choice.matches('a') ? best('this-one', 'there') : 'there', 1);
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
    if (show) showGames();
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
      if (!motion.hidden) fetchFilms(['shows-how-to-tilt']);
      ([motion, stillSwitch, again].find(it => !it.hidden && !it.disabled) || more).focus();
    }
  }
  function mountOnlineChat() {
    feed.querySelector('ask-amr-chat')?.remove();
    const chat = document.createElement('ask-amr-chat');
    chat.setAttribute('data-ai', '');
    chat.dataset.title = 'Amr Elharony';
    chat.lang = document.documentElement.lang || 'en';
    chat.addEventListener('focusin', () => { follows = false; });
    // Both sizes of the existing portrait move together. Do not pass text
    // into the portrait, the prepared conversation or its analytics.
    const poses = new Map([
      ['listening', 'listen'], ['speaking', 'talk'],
      ['welcome', 'hello'], ['thinking', 'think'], ['explain', 'talk'],
      ['point', 'there'], ['encourage', 'approve'], ['unsure', 'no-answer']
    ]);
    let active, onlineTurn;
    chat.addEventListener('ask-amr-gesture', ({detail}) => {
      if (detail === 'rest') {
        if (onlineTurn !== told) return;
        for (const amr of [large, small]) {
          if (amr && amr.playing === active) amr.rest();
        }
        answering = 0;
        active = null;
        return;
      }
      if (!panel.open || window.AmrSprite?.still || navigator.connection?.saveData ||
          matchMedia('(prefers-reduced-motion: reduce)').matches || !poses.has(detail)) return;
      active = best(poses.get(detail), detail === 'unsure' ? 'listen' : 'show');
      onlineTurn = ++told;
      answering = performance.now() + 4800;
      clearTimeout(aimTimer);
      clearTimeout(lookTimer);
      const continuous = ['explain', 'thinking', 'listening', 'speaking'].includes(detail);
      act(active, continuous ? undefined : 1);
      schedulePeek();
    });
    feed.prepend(chat);
  }
  function openChat() {
    if (panel.open) return;
    opener = document.activeElement;
    panel.showModal();
    mountOnlineChat();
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
      fetchFilms(['shows-how-to-tilt']);
      sprite.markOffered();
    }
    resizeChat();
    // Reopening starts at the online option. A new prepared answer resumes following.
    if (window.customElements?.get('ask-amr-chat')) {
      follows = false;
      feed.scrollTop = 0;
    } else showLast();
  }
  // plays: he begins a game now, so he doesn't say goodbye.
  function closeChat(plays) {
    if (!panel.open) return;
    offer.hidden=true;
    setOptions(false);
    clearTimeout(peekTimer);
    sendAmrHome();
    document.documentElement.classList.remove('amr-chat-open');
    feed.querySelector('ask-amr-chat')?.remove();
    panel.close();
    sprite?.setOpen(false);
    if (plays !== true) sprite?.react(best(inTurn('goes-back-to-his-corner', OPENS + '-back'), 'goodbye'));
    if (plays !== true) invitationTimer = setTimeout(() => {
      if (!panel.open && !document.hidden && !document.querySelector('dialog[open],input:focus,textarea:focus')) sprite?.react(best('ask-me', 'come'));
    }, 45000);
    launcher.setAttribute('aria-expanded', 'false');
    const target = opener && opener !== document.body && opener.getClientRects().length ? opener : launcher;
    target.focus({ preventScroll: true });
  }
  launcher.addEventListener('click', openChat);
  // A game with him on the page, see Js/amr-games.js. For red light, green light a mouse is needed.
  const games = find('.amr-games');
  function showGames() {
    games.hidden = !sprite?.play || !moves();
    games.querySelector('[data-play=light]').hidden = !matchMedia('(pointer: fine)').matches;
  }
  window.addEventListener('amr:still', showGames);
  games.addEventListener('click', event => {
    const kind = event.target.closest('[data-play]')?.dataset.play;
    if (!kind) return;
    closeChat(true);
    launcher.focus({ preventScroll: true });
    sprite.play(kind);
  });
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
    panel.style.cursor = servedAt(event) || partAt(event) ? 'pointer' : '';
  }, { passive: true });
  // He feels a press at once. The answer comes with the click.
  panel.addEventListener('pointerdown', event => {
    fetchPose(event.target.closest('[data-ask]')?.dataset.ask);
    if (event.target.closest('button, a') || partAt(event)) for (const amr of [large, small]) amr?.nudge('dip', 1);
  }, { passive: true });
  panel.addEventListener('click', event => {
    event.stopPropagation();
    const served = event.target === panel && event.isTrusted && servedAt(event);
    if (served) served.click();
    else if (!touch(event) && event.target === panel) {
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
  window.addEventListener('amr:still', () => held?.clear(true));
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
        if (panel.open) act(best('shows-how-to-tilt', 'approve'), 1);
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
    mountOnlineChat();
    topic = null;
    markTopic();
    messages.replaceChildren();
    related.replaceChildren();
    announce.textContent = '';
    displayWelcome(true);
    setOptions(false);
    showLast();
    act(best('squares-his-papers', 'hello'), 1);
    find('.amr-starters button').focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------- questions and answers

  function markTopic() {
    tabs.forEach((tab, i) => tab.setAttribute('aria-current', String(topics[i] === topic)));
  }
  const plain = answer => answer.replaceAll('**', '');
  function message(role, words) {
    const row = create('div', 'amr-message amr-' + role);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', role === 'assistant' ? 'Amr' : 'You');
    const body = create('div', 'amr-answer');
    // Lines that start with a dot or a number are a list, and every other line is a paragraph. In a line, every second piece
    // stands between two stars.
    for (const line of words.split('\n').filter(Boolean)) {
      const [, mark = '', rest] = line.match(/^(•|\d+\.)? *(.+)$/), kind = !mark ? 'P' : mark === '•' ? 'UL' : 'OL';
      if (kind !== 'P' && body.lastChild?.nodeName !== kind) body.append(create(kind));
      const item = create(mark ? 'li' : 'p');
      rest.split('**').forEach((piece, i) => item.append(i % 2 ? create('strong', '', piece) : piece));
      (mark ? body.lastChild : body).append(item);
    }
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
          const name = best(inTurn('two-of-the-same', 'catch>safe-in-the-jacket'), 'catch', 'saved'), figure = [large, small].find(amr => amr?.element.getClientRects().length)?.element;
          lookAt(copy);
          act(name, 1);
          if (name.startsWith('catch') && figure) window.AmrMind?.toss(copy, figure, panel);
          setTimeout(() => buttonLabel(copy, 'Copy answer', 'copy'), 1800);
        } catch { hint('Select the answer to copy it.'); }
      });
      tools.append(copy);
    }
    // It tells nobody. He only offers another way to ask.
    const feedback = create('button', 'amr-unhelpful', 'Not helpful');
    feedback.type = 'button';
    feedback.addEventListener('click', () => {
      act(inTurn('fetches-a-better-one', 'honestly-i-dont-know', 'not-helpful', 'no-answer', 'facepalm', 'comfort'), 1);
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
    const fresh = names => names.filter(name => !asked.has(name)).slice(0, 3), here = fresh(topic.questions);
    related.replaceChildren(...(here.length ? here : fresh(topics.map(it => it.questions[0]))).map(name => questionButton(name)));
  }
  function ask(name) {
    const { ask: question, answer, links } = questions[name];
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
    // The visitor sees the answer at once. He looks at the question first, and for that moment the pictures of his gesture have time to
    // come. If they take longer, he shows something that is here.
    const poses = posesOf(name), say = () => { if (panel.open && latest === row) tell(plain(answer), poses, reply); };
    latest = row;
    const coming = fetchPose(name, true);
    // For the first questions he catches the bubble, or he looks it up in his box of cards.
    const takes = asked.size < 4 && inTurn('catches-your-question', 'looks-it-up'), own = large;
    if (takes && own && window.AmrParts?.ready(takes) && isClear(takes) && own.element.getClientRects().length) {
      const turn = ++told;
      answering = performance.now() + 2500;
      about = row.querySelector('.amr-answer');
      for (const amr of [large, small]) { amr?.hush(); if (amr) run(amr, takes, 1).then(ended => { if (amr === own && ended && turn === told) say(); }); }
    } else if (!coming || best(...poses) === poses[0]) say();
    else {
      told++;
      for (const amr of [large, small]) amr?.hush();
      lookAt(row);
      Promise.race([coming, new Promise(done => setTimeout(done, 800))]).then(say, say);
    }
    // What comes after the first answers.
    setTimeout(() => { if (own && own === large && moves()) window.AmrSprite.loadParts({ fine: true, all: false, also: [...NEXT, FIRST[0], EXPLAINS[1], 'goes-back-to-his-corner', 'listens-to-you', ...asked.size > 1 ? ['honestly-i-dont-know'] : []] }); }, 2500);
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

  // The AI that used to answer here kept conversations in this browser, and for some visitors also its models, which are large.
  // What is left of them goes.
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('elharonyclaw_history')) localStorage.removeItem(key);
    window.caches?.keys().then(names => names.filter(name => /^webllm\/|^transformers-cache$/.test(name)).forEach(name => caches.delete(name))).catch(() => {});
  } catch {}

  window.addEventListener('AmrOS:Suspended', () => sprite?.react('rest'));
  // Who comes back to this tab is welcome. On the page that is up to Js/amr-mind.js.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = performance.now();
    else if (panel.open && performance.now() - hiddenAt > 5000) {
      act(inTurn('welcome-back', 'hello', 'ta-da'), 1);
      schedulePeek();
    }
  });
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

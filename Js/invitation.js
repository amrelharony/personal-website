// Only the allowlisted topic can cross a language or page boundary. The draft
// and event details stay in this document until the organizer sends or copies.
for (const panel of document.querySelectorAll('[data-invitation]')) {
  const ar = panel.lang === 'ar';
  const fields = [...panel.querySelectorAll('input')];
  const topic = panel.querySelector('[data-topic-choice]');
  const outcome = panel.querySelector('#event3');
  const email = panel.querySelector('[data-open-email]');
  const draft = panel.querySelector('textarea');
  const result = panel.querySelector('[data-review]');
  const status = panel.querySelector('[role=status]');
  const language = document.querySelector('#invite [data-language]');
  const subject = ar ? 'دعوة للتحدث في فعالية' : 'Speaking invitation';
  const suggestions = ar ? {
    banking: 'تحديد متى يجب إيقاف الرد الآلي وإحالة الحالة إلى مراجع بشري.',
    engineering: 'تحديد من يتحقق من ملخص الاجتماع الذي أنشأه الذكاء الاصطناعي.',
    careers: 'شرح تغير معدل إتمام الطلبات لمصرفي ومهندس.'
  } : {
    banking: 'Decide when to stop an AI reply and hand the case to a person.',
    engineering: 'Assign a human reviewer for an AI-generated team update.',
    careers: 'Explain a change in completion rates to a banker and an engineer.'
  };
  let generated = null;
  let suggested = '';
  const report = (action, content = 'speaker-email') => {
    document.dispatchEvent(new CustomEvent('ae:outcome', {detail:{action, content}}));
  };
  const updateLink = () => {
    email.href = 'mailto:a.elharony@gmail.com?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(draft.value);
  };
  const detailsChanged = () => {
    if (!result.hidden) status.textContent = ar
      ? 'لم تتغير المسودة. لإنشائها بالتفاصيل الجديدة، اضغط على زر إنشاء مسودة.'
      : 'Your draft is unchanged. Build it again to include the new details.';
  };
  const choose = (code, selected) => {
    if (code && !Object.hasOwn(suggestions, code)) return;
    topic.value = code;
    if (!outcome.value || outcome.value === suggested) outcome.value = suggestions[code] || '';
    suggested = suggestions[code] || '';
    language.href = (ar ? '/speaking' : '/ar') + (code ? '?topic=' + code : '') + '#invite';
    if (selected && code) report('selected', 'topic-' + code);
    detailsChanged();
  };
  const open = (code, selected) => {
    choose(code, selected);
    panel.open = true;
    topic.focus({preventScroll:true});
    topic.scrollIntoView({block:'center'});
  };
  language.addEventListener('click', event => {
    if ((fields.some(f => f.value && f.value !== suggested) || draft.value) &&
      !window.confirm(ar ? 'سيتم فتح صفحة جديدة دون نقل التفاصيل أو المسودة. هل تريد المتابعة؟'
        : 'The new page will carry only the topic. Leave your details and draft behind?')) event.preventDefault();
  });
  for (const link of document.querySelectorAll('[data-topic]')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const method = location.hash === '#invite' ? 'replaceState' : 'pushState';
      history[method](null, '', link.href);
      open(link.dataset.topic, true);
    });
  }
  topic.addEventListener('change', () => {
    choose(topic.value, true);
    history.replaceState(null, '', (ar ? '/ar' : '/speaking') + (topic.value ? '?topic=' + topic.value : '') + '#invite');
  });
  for (const field of fields) field.addEventListener('input', detailsChanged);
  panel.querySelector('[data-compose]').addEventListener('click', () => {
    if (generated !== null && draft.value !== generated &&
        !window.confirm(ar ? 'هل تريد استبدال المسودة التي عدّلتها بمسودة جديدة؟'
          : 'Replace your edited draft with a new one from the details above?')) {
      draft.focus();
      return;
    }
    const lines = [topic, ...fields].filter(field => field.value.trim()).map(field =>
      field.labels[0].textContent.trim() + ' — ' + (field === topic ? field.selectedOptions[0].textContent : field.value.trim()));
    generated = [ar ? 'مرحبًا عمرو،\nأود دعوتك للتحدث في فعالية.' : 'Hello Amr,\nI’d like to invite you to speak at our event.',
      lines.join('\n'), ar ? 'هل يناسبك الموعد؟ شكرًا لك.' : 'Would you be available? Thank you.'].filter(Boolean).join('\n\n');
    draft.value = generated;
    result.hidden = false;
    status.textContent = '';
    updateLink();
    draft.focus();
    report('drafted');
  });
  draft.addEventListener('input', () => { status.textContent = ''; updateLink(); });
  panel.querySelector('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = ar ? 'تم نسخ المسودة.' : 'Draft copied.';
      report('copied');
    } catch {
      draft.focus();
      draft.select();
      status.textContent = ar ? 'انسخ النص المحدد.' : 'Copy the selected text.';
    }
  });
  panel.hidden = false;
  const initial = new URLSearchParams(location.search).get('topic');
  if (location.hash === '#invite' && Object.hasOwn(suggestions, initial)) open(initial, false);
}

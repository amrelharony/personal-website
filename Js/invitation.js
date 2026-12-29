// Keep the invitation on this page until the organizer explicitly opens their mail app.
for (const panel of document.querySelectorAll('[data-invitation]')) {
  const ar = panel.lang === 'ar';
  const fields = [...panel.querySelectorAll('input')];
  const email = panel.querySelector('[data-open-email]');
  const draft = panel.querySelector('textarea');
  const result = panel.querySelector('[data-review]');
  const subject = ar ? 'دعوة للتحدث في فعالية' : 'Speaking invitation';
  const updateLink = () => {
    email.href = 'mailto:a.elharony@gmail.com?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(draft.value);
  };
  panel.querySelector('[data-compose]').onclick = () => {
    const lines = fields.map(field => field.value.trim() && field.labels[0].textContent.trim() + ' — ' + field.value.trim()).filter(Boolean);
    draft.value = [ar ? 'مرحبًا عمرو،\nأود دعوتك للتحدث في فعالية.' : 'Hello Amr,\nI’d like to invite you to speak at our event.',
      lines.join('\n'), ar ? 'هل يناسبك الموعد؟ شكرًا لك.' : 'Would you be available? Thank you.'].filter(Boolean).join('\n\n');
    result.hidden = false;
    updateLink();
    draft.focus();
  };
  draft.addEventListener('input',updateLink);
  panel.querySelector('[data-copy]').onclick = async () => {
    const status = panel.querySelector('[role=status]');
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = ar ? 'تم نسخ المسودة.' : 'Draft copied.';
    } catch {
      draft.focus();
      draft.select();
      status.textContent = ar ? 'انسخ النص المحدد.' : 'Copy the selected text.';
    }
  };
  panel.hidden = false;
}

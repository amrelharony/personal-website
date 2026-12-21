// Copy only the public text the visitor chooses. Never open a messaging app.
(() => {
  for (const button of document.querySelectorAll('[data-kit-copy]')) {
    const target = document.getElementById(button.dataset.kitCopy);
    const note = target.querySelector('[data-note]');
    const ar = target.lang === 'ar';
    const content = () => {
      if (!note) return target.textContent.trim();
      const lines = [...target.querySelectorAll('a[href]')].map(link =>
        link.textContent.trim().replace(/ →$/, '') + '\n' + link.href);
      return ['Amr Elharony · ' + target.querySelector('h3').textContent,
        note.textContent.trim(), ...lines].join('\n\n');
    };
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    status.className = 'kit-status';
    button.after(status);
    button.hidden = false;
    button.addEventListener('click', async () => {
      status.textContent = '';
      const text = content();
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = ar ? 'تم النسخ' : 'Copied';
      } catch {
        let manual = button.parentElement.querySelector('.kit-manual');
        if (!manual) {
          manual = document.createElement('textarea');
          manual.readOnly = true;
          manual.className = 'kit-manual';
          manual.setAttribute('aria-label', ar ? 'النص المطلوب نسخه' : 'Text to copy');
          status.after(manual);
        }
        manual.value = text;
        manual.focus();
        manual.select();
        status.textContent = ar ? 'انسخ النص المحدد.' : 'Copy the selected text.';
      }
    });
  }
  const print = document.getElementById('print-kit');
  print.hidden = false;
  print.addEventListener('click', () => window.print());
})();

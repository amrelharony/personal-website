// A local estimate using only numbers. Never store or submit worksheet values.
(() => {
  const form = document.getElementById('review-form');
  const output = form.querySelector('output');
  const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  const rate = form.elements.namedItem('exceptions');
  const rates = Array.from(form.querySelectorAll('[data-rate]'));
  function update() {
    // Js/review-desk.js draws the same numbers.
    form.dispatchEvent(new Event('review'));
    for (const button of rates) {
      button.setAttribute('aria-pressed', String(rate.valueAsNumber === Number(button.dataset.rate)));
    }
    const inputs = Array.from(form.querySelectorAll('input'));
    const invalid = inputs.find(field => !field.validity.valid);
    if (invalid) {
      const label = invalid.closest('label').textContent.trim();
      output.textContent = label + ' must be ' + (invalid.step === '1' ? 'a whole number ' : '') +
        'between ' + invalid.min + ' and ' + invalid.max + '.';
      return;
    }
    const [cases, minutes, exceptions, extra, hours] = inputs.map(field => field.valueAsNumber);
    const perCase = minutes + exceptions / 100 * extra;
    const required = cases * perCase / 60;
    const delta = hours - required;
    const count = Math.floor((hours * 60 + 1e-9) / perCase);
    const quantity = n => (n > 0 && n < 0.005 ? 'under 0.01' : format.format(n)) + (n === 1 ? ' hour' : ' hours');
    const balance = Math.abs(delta) < 1e-9 ? 'No time left over' :
      quantity(Math.abs(delta)) + (delta > 0 ? ' spare' : ' short');
    const headline = document.createElement('strong');
    headline.textContent = quantity(required) + ' of review per day';
    output.replaceChildren(headline, balance + '. Estimated capacity at this mix is ' +
      format.format(count) + (count === 1 ? ' case' : ' cases') + ' a day.');
    // Ask Amr carries the pile and is glad when it fits, see Js/amr-mind.js.
    form.dispatchEvent(new CustomEvent('amr:review', { bubbles: true, detail: { spare: delta, load: hours ? required / hours : 2 } }));
  }

  form.addEventListener('submit', event => event.preventDefault());
  // Run after the browser has restored the initial field values.
  form.addEventListener('reset', () => setTimeout(update, 0));
  form.addEventListener('input', update);
  // A shared scenario sets only the exception rate, leaving the reader’s other inputs alone.
  function selectRate(value) {
    rate.value = value;
    update();
  }
  for (const button of rates) {
    button.addEventListener('click', () => selectRate(button.dataset.rate));
  }
  function applyLink() {
    if (location.hash === '#review-50') selectRate('50');
    else if (location.hash === '#review-time') selectRate('25');
    else update();
  }
  form.hidden = false;
  applyLink();
  window.addEventListener('hashchange', applyLink);
  const print = document.getElementById('print-guide');
  print.hidden = false;
  print.addEventListener('click', () => window.print());
})();

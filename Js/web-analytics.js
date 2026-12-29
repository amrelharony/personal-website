// Load only on public production pages that have explicitly enabled measurement.
// Honor browser privacy signals. Never forward invitations, drafts or result URLs.
(() => {
  const source = '/_vercel/insights/script.js';
  if (location.protocol !== 'https:' || navigator.globalPrivacyControl || navigator.webdriver || document.prerendering ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
      document.querySelector('script[src="' + source + '"]')) return;
  // An external page could place an invitation or identifier in its referrer.
  if (document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.origin !== location.origin && (ref.search || ref.hash || ref.pathname !== '/')) return;
    } catch { return; }
  }
  const host = 'amrelharony.com';
  const paths = new Set(['/', '/books', '/speaking', '/mentoring']);
  function publicURL(input) {
    try {
      const url = new URL(input, location.origin);
      if (url.origin !== 'https://' + host || !paths.has(url.pathname)) return null;
      const clean = new URL(url.pathname, url.origin);
      return clean.href;
    } catch {
      return null;
    }
  }
  if (!publicURL(location.href)) return;
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  window.va('beforeSend', event => {
    if (event.type !== 'pageview' || !event.url) return null;
    const url = publicURL(event.url);
    return url ? { type: 'pageview', url } : null;
  });
  const agent = document.createElement('script');
  agent.defer = true;
  agent.src = source;
  agent.referrerPolicy = 'no-referrer';
  document.head.appendChild(agent);
})();

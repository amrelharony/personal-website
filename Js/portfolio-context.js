// These destination links also drive the terminal, command palette and voice controls.
const portfolioBooks = Object.freeze({
    library: 'https://amrelharony.com/books',
    agile: 'https://amrelharony.com/books#agile-at-work',
    podcast: 'https://open.spotify.com/show/08ztyXxTyUnh7HOIytwTRg',
    streams: 'https://www.youtube.com/@amrmelharony/streams',
    series: 'https://bilingualexecutive.amrelharony.com/',
    first: 'https://bilingualexecutive.amrelharony.com/the-bilingual-executive/',
    second: 'https://bilingualexecutive.amrelharony.com/human-ai/',
    card(url) { return document.querySelector(`a.lk[href="${url}"]`); },
    open(url) {
        const card = this.card(url);
        if (card) card.click();
        else window.open(url, '_blank', 'noopener');
    }
});

const _SB_URL = 'https://ninughddcomniliqimlu.supabase.co';
const _SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5pbnVnaGRkY29tbmlsaXFpbWx1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE4MjI5MzEsImV4cCI6MjA4NzM5ODkzMX0.50OkvD0C7AtQBhbUVd-RItVDpegUcDLyGT0kFIPhNyE';
let _sb = window.supabase ? window.supabase.createClient(_SB_URL, _SB_KEY) : null;
window._sb = _sb;
window._SB_URL = _SB_URL;

// The standalone pages have no third-party SDK dependency until a visitor
// submits a question. Reuse the homepage's auth client whenever available.
let portfolioAuthLoading;
async function ensurePortfolioAuth() {
    if (window._sb || !navigator.onLine) return;
    if (!portfolioAuthLoading) {
        portfolioAuthLoading = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
        }).then(() => {
            _sb = window._sb = window.supabase.createClient(_SB_URL, _SB_KEY);
            window.dispatchEvent(new Event('portfolio-auth-ready'));
        }).catch(() => { portfolioAuthLoading = null; });
    }
    await portfolioAuthLoading;
}

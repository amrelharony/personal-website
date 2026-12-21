// Resolve the network preference before first paint, including on static pages.
(() => {
    const root = document.documentElement;
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const system = () => dark.matches ? 'dark' : 'light';
    function preference() {
        try {
            const shared = document.cookie.match(/(?:^|;\s*)amr_theme=(dark|light|auto)(?:;|$)/);
            if (shared) return shared[1] === 'auto' ? system() : shared[1];
            const saved = localStorage.getItem('theme');
            if (saved === 'light' || saved === 'dark') return saved;
        } catch { /* Private storage may be unavailable. */ }
        return system();
    }
    function set(mode, save = false) {
        if (mode !== 'dark' && mode !== 'light' && mode !== 'auto') return;
        if (save) {
            try { localStorage.setItem('theme', mode); } catch {}
        }
        if (mode === 'auto') mode = system();
        root.dataset.amrTheme = mode;
        const color = document.querySelector('meta[name="theme-color"]');
        if (color) color.content = mode === 'light' ? '#faf9f5' : '#102329';
        document.body?.classList.toggle('light-mode', mode === 'light');
    }
    const sync = () => set(preference());
    sync();
    document.addEventListener('DOMContentLoaded', () => set(root.dataset.amrTheme), { once: true });
    window.addEventListener('amr:theme', event => set(event.detail?.theme, true));
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', event => { if (event.key === 'theme') sync(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
    dark.addEventListener?.('change', sync);
})();

/* Masareef — boot */
(function () {
  const $ = s => document.querySelector(s);

  async function boot() {
    const lang = await window.DB.get('lang', (navigator.language || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en');
    window.I18N.setLang(lang);
    window.UI.state.mk = window.DB.nowMonth();
    // the page he was on survives a reload: his phone's, or the one this app does for a new build
    try {
      const want = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
      if (['home', 'insights', 'plan', 'import', 'settings'].indexOf(want) > -1) window.UI.state.tab = want;
    } catch (e) {}
    await window.UI.load();
    window.UI.state.lastAccount = await window.DB.get('lastAccount', null);
    window.UI.render();

    // ask the browser to keep this data (Android can evict storage under pressure)
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

    document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
      window.UI.goTab(b.dataset.tab);
    }));

    $('#fab').addEventListener('click', () => window.UI.openSheet(null));
    $('#prevM').addEventListener('click', () => {
      window.UI.state.mk = window.DB.shiftMonth(window.UI.state.mk, -1);
      window.UI.render();
    });
    $('#nextM').addEventListener('click', () => {
      window.UI.state.mk = window.DB.shiftMonth(window.UI.state.mk, 1);
      window.UI.render();
    });

    // the theme button cycles Follow the phone -> Dark -> Light, and the phone's own flip is followed live in Follow
    window.UI.applyTheme();
    const tb = $('#themeBtn');
    if (tb) tb.addEventListener('click', () => {
      const order = ['auto', 'dark', 'light'];
      const cur = window.UI.themeChoice();
      window.UI.setTheme(order[(order.indexOf(cur) + 1) % order.length]);
    });
    try {
      window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => {
        if (window.UI.themeChoice() === 'auto') window.UI.applyTheme();
      });
    } catch (e) {}

    // install prompt (Android Chrome / desktop)
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      window.__install = e;
      document.dispatchEvent(new Event('install-ready'));
    });
    window.addEventListener('appinstalled', () => { window.__install = null; });

    if (window.Sync && window.Sync.enabled()) window.Sync.init().catch(() => {});

    // build check that does not depend on service-worker update timing
    (function () {
      const mine = window.APP_BUILD || '';
      const check = async () => {
        try {
          const r = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' });
          if (!r.ok) return;
          const j = await r.json();
          if (j && j.build && j.build !== mine) {
            const u = new URL(location.href);
            const tries = Number(u.searchParams.get('r') || 0);
            if (tries >= 2) return;            // two goes only: never a reload loop if a deploy is half out
            u.searchParams.set('v', j.build);
            u.searchParams.set('r', String(tries + 1));
            u.searchParams.set('t', String(Date.now()));   // a URL the HTTP cache cannot answer with the old page
            location.replace(u.href);          // fresh HTML from the network
          }
        } catch (e) {}
      };
      setTimeout(check, 1200);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      window.addEventListener('online', check);
    })();

    if ('serviceWorker' in navigator) {
      const BUILD = window.APP_BUILD || '1';

      navigator.serviceWorker.register('sw.js?v=' + BUILD, { updateViaCache: 'none' }).then(reg => {
        const check = () => reg.update().catch(() => {});
        check();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
        window.addEventListener('online', check);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              nw.postMessage({ type: 'SKIP_WAITING' });   // the worker then reloads clients onto ?v=<build>
            }
          });
        });
      }).catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* Masareef — boot */
(function () {
  const $ = s => document.querySelector(s);

  async function boot() {
    const lang = await window.DB.get('lang', (navigator.language || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en');
    window.I18N.setLang(lang);
    window.UI.state.mk = window.DB.nowMonth();
    await window.UI.load();
    window.UI.state.lastAccount = await window.DB.get('lastAccount', null);
    window.UI.render();

    // ask the browser to keep this data (Android can evict storage under pressure)
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

    document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
      window.UI.state.tab = b.dataset.tab;
      window.UI.render();
      window.scrollTo(0, 0);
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

    // install prompt (Android Chrome / desktop)
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      window.__install = e;
      document.dispatchEvent(new Event('install-ready'));
    });
    window.addEventListener('appinstalled', () => { window.__install = null; });

    if (window.Sync && window.Sync.enabled()) window.Sync.init().catch(() => {});

    if ('serviceWorker' in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // a new build took over: load it once, quietly
        if (!hadController || reloaded) return;
        reloaded = true;
        location.reload();
      });

      navigator.serviceWorker.register('sw.js').then(reg => {
        const check = () => reg.update().catch(() => {});
        check();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
        window.addEventListener('online', check);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              nw.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      }).catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* Masareef — statement view: period, totals, breakdown, transactions, print to PDF */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const $ = s => document.querySelector(s);
  const esc = s => window.UI.esc(s);
  const money = n => window.UI.money(n);
  const lines = n => n === 0 ? t('noLines') : n + ' ' + (n === 1 ? t('foundLines1') : t('foundLines'));
  const signed = n => (n < 0 ? '-' : '+') + money(Math.abs(n));

  function fmtDate(ds) {
    const d = new Date(ds + 'T12:00:00');
    try {
      return d.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (e) { return ds; }
  }

  function totals(rec) {
    const items = rec.items || [];
    const out = items.filter(i => i.dir !== 'in');
    const inn = items.filter(i => i.dir === 'in');
    const sum = a => a.reduce((x, i) => x + (Number(i.amount) || 0), 0);
    return { outTotal: sum(out), inTotal: sum(inn), outCount: out.length, inCount: inn.length };
  }

  function byCat(rec) {
    const map = new Map();
    for (const i of (rec.items || [])) {
      if (i.dir === 'in') continue;
      const k = i.cat || 'other';
      const cur = map.get(k) || { total: 0, n: 0 };
      cur.total += Number(i.amount) || 0;
      cur.n++;
      map.set(k, cur);
    }
    return [...map.entries()].map(([id, v]) => ({ id, cat: window.DB.catById(window.UI.state.cats, id), ...v }))
      .sort((a, b) => b.total - a.total);
  }

  function period(rec) {
    const dates = (rec.items || []).map(i => i.date).filter(Boolean).sort();
    return { from: dates[0] || '', to: dates[dates.length - 1] || '' };
  }

  function render(rec) {
    const T = totals(rec), P = period(rec), cats = byCat(rec);
    const net = T.inTotal - T.outTotal;
    const st = window.UI.state;

    let html = '<div class="stmt" id="stmtPage">' +
      '<div class="stmtHead">' +
      '<div class="stmtBrand">' + t('appName') + ' · ' + t('statement') + '</div>' +
      '<h2 class="stmtTitle">' + esc(rec.title || rec.name || '') + '</h2>' +
      '<div class="stmtPeriod">' + (P.from ? fmtDate(P.from) + ' — ' + fmtDate(P.to) : '') + (rec.name ? ' · ' + esc(rec.name) : '') + '</div>' +
      '</div>' +
      '<div class="stmtGrid">' +
      '<div class="stmtBox"><span>' + t('moneyIn') + '</span><b class="down">' + money(T.inTotal) + '</b><small>' + lines(T.inCount) + '</small></div>' +
      '<div class="stmtBox"><span>' + t('moneyOut') + '</span><b class="up">' + money(T.outTotal) + '</b><small>' + lines(T.outCount) + '</small></div>' +
      '<div class="stmtBox"><span>' + t('net') + '</span><b>' + (net >= 0 ? '+' : '') + money(net) + '</b><small>' + t('total') + ' ' + lines((rec.items || []).length) + '</small></div>' +
      '</div>';

    html += '<h3 class="stmtH">' + t('whereMoneyWent') + '</h3><div class="stmtCats">';
    for (const c of cats) {
      const pct = T.outTotal ? Math.round((c.total / T.outTotal) * 100) : 0;
      html += '<div class="stmtCat"><span>' + c.cat.e + ' ' + esc(window.UI.catName(c.cat)) + '</span>' +
        '<b>' + money(c.total) + ' · ' + pct + '%</b></div>';
    }
    html += '</div>';

    html += '<h3 class="stmtH">' + t('entries') + '</h3><div class="stmtTable">';
    const items = (rec.items || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    for (const i of items) {
      const c = window.DB.catById(st.cats, i.cat);
      html += '<div class="stmtRow"><span class="sd">' + i.date + '</span>' +
        '<span class="sn">' + esc(i.desc) + '<i>' + esc(window.UI.catName(c)) + '</i></span>' +
        '<span class="sa ' + (i.dir === 'in' ? 'down' : '') + '">' + (i.dir === 'in' ? '+' : '') + money(i.amount) + '</span></div>';
    }
    html += '</div>';
    html += '<div class="stmtFoot">' + t('appName') + ' · ' + new Date(rec.at).toLocaleString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB') + '</div>';
    html += '</div>';

    html += '<div class="stmtActions">' +
      '<button class="btn" id="stmtPdf">' + t('savePdf') + '</button>' +
      (rec.hasFile ? '<button class="btn ghost" id="stmtOrig">' + t('openOriginal') + '</button>' : '') +
      '<button class="btn ghost" id="stmtBack">' + t('back') + '</button></div>';

    $('#view').innerHTML = html;
    $('#monthLabel').textContent = t('statement') + ' · ' + t('net');
    $('#monthTotal').textContent = signed(net);
    $('#fab').style.display = 'none';

    $('#stmtPdf').addEventListener('click', () => window.print());
    $('#stmtBack').addEventListener('click', () => {
      window.UI.state.tab = 'import';
      window.UI.render();
    });
    const ob = $('#stmtOrig');
    if (ob) ob.addEventListener('click', async () => {
      const full = await window.DB.getStatement(rec.id);
      if (!full || !full.file) return;
      const url = URL.createObjectURL(full.file);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  }

  async function open(id) {
    const rec = await window.DB.getStatement(id);
    if (!rec) return;
    window.UI.state.tab = 'statement';
    render(rec);
    window.scrollTo(0, 0);
  }

  window.StatementPage = { open, render, totals, byCat, period };
})();

/* Masareef — core UI: shell, home, add/edit sheet, receipt, toast */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const $ = s => document.querySelector(s);
  const state = { mk: null, tab: 'home', expenses: [], cats: [], currency: 'EGP' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function money(n) { return state.currency + ' ' + window.Insights.fmt(n); }
  const catOf = id => window.DB.catById(state.cats, id);
  const catName = c => (L() === 'ar' ? c.ar : c.en);

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 1900);
  }

  function monthLabel(mk) {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    try {
      return d.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' });
    } catch (e) { return mk; }
  }

  function dayLabel(ds) {
    const today = window.DB.todayStr();
    const y = window.DB.todayStr(new Date(Date.now() - 864e5));
    if (ds === today) return t('today');
    if (ds === y) return t('yesterday');
    const d = new Date(ds + 'T12:00:00');
    try {
      return d.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    } catch (e) { return ds; }
  }

  async function load() {
    state.expenses = await window.DB.allExpenses();
    state.cats = await window.DB.categories();
    state.currency = (await window.DB.get('currency', 'EGP')) || 'EGP';
    state.budget = Number(await window.DB.get('budget', 0)) || 0;
  }

  /* ---------- home ---------- */
  function renderHome() {
    const mk = state.mk;
    const list = state.expenses.filter(e => (e.date || '').slice(0, 7) === mk);
    const isIn = e => (e.dir || 'out') === 'in';
    const outList = list.filter(e => !isIn(e));
    const inList = list.filter(isIn);
    const sumOf = a => a.reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const total = sumOf(outList), inTotal = sumOf(inList);
    const hasIn = inList.length > 0;
    $('#monthLabel').textContent = monthLabel(mk);
    $('#monthTotal').textContent = money(total);

    const budget = Number(state.budget || 0);
    let html = '';

    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (window.__install && !standalone && !localStorage.getItem('m_install_hide')) {
      html += '<div class="card" id="installCard" style="display:flex;gap:10px;align-items:center">' +
        '<div style="flex:1"><b style="font-size:15px">' + t('installTitle') + '</b>' +
        '<div style="font-size:13px;color:var(--muted)">' + t('installHint') + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;align-items:center">' +
        '<button class="btn sm" id="installBtn" style="max-width:110px">' + t('install') + '</button>' +
        '<button class="linkbtn" id="installHide" style="font-size:12px">' + t('close') + '</button></div></div>';
    }

    if (!list.length) {
      html += '<div class="card empty"><span class="big">🧾</span>' + t('noSpend') +
        '<div style="margin-top:6px;font-size:13.5px">' + t('noSpendHint') + '</div></div>';
      $('#view').innerHTML = html;
      return;
    }

    if (budget > 0) {
      const pct = Math.min(100, Math.round((total / budget) * 100));
      const left = budget - total;
      html += '<div class="card"><h3>' + t('budgetLeft') + '</h3>' +
        '<div class="barTop" style="margin-bottom:8px"><b style="font-size:20px">' + money(Math.max(0, left)) + '</b>' +
        '<span>' + money(total) + ' / ' + money(budget) + '</span></div>' +
        '<div class="track"><div class="fill" style="width:' + pct + '%;background:' + (left < 0 ? 'var(--danger)' : 'var(--accent)') + '"></div></div></div>';
    }

    if (hasIn) {
      const net = inTotal - total;
      html += '<div class="card"><h3>' + t('monthSummary') + '</h3>' +
        '<div class="stat"><span>' + t('moneyIn') + '</span><b class="down">' + money(inTotal) + '</b></div>' +
        '<div class="stat"><span>' + t('moneyOut') + '</span><b class="up">' + money(total) + '</b></div>' +
        '<div class="stat"><span>' + t('netLabel') + '</span><b class="' + (net >= 0 ? 'down' : 'up') + '">' +
        (net >= 0 ? '+' : '-') + money(Math.abs(net)) + '</b></div></div>';
    }

    const cats = window.Insights.byCategory(outList, state.cats);
    html += '<div class="card"><h3>' + t('whereMoneyWent') + '</h3><div class="bars">';
    for (const c of cats.slice(0, 6)) {
      const pct = total ? Math.round((c.total / total) * 100) : 0;
      html += '<div class="bar"><div class="barTop"><b>' + c.cat.e + ' ' + esc(catName(c.cat)) + '</b>' +
        '<span>' + money(c.total) + ' · ' + pct + '%</span></div>' +
        '<div class="track"><div class="fill" style="width:' + Math.max(2, pct) + '%;background:' + c.cat.c + '"></div></div></div>';
    }
    if (cats.length > 6) {
      const rest = cats.slice(6).reduce((a, c) => a + c.total, 0);
      html += '<div class="barTop"><b>' + t('other') + '</b><span>' + money(rest) + '</span></div>';
    }
    html += '</div></div>';

    const byDay = new Map();
    for (const e of list) {
      if (!byDay.has(e.date)) byDay.set(e.date, []);
      byDay.get(e.date).push(e);
    }
    const days = [...byDay.keys()].sort().reverse();
    for (const d of days) {
      const items = byDay.get(d).sort((a, b) => (b.ts || 0) - (a.ts || 0));
      const dayOut = items.filter(e => !isIn(e)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const dayIn = items.filter(isIn).reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const dayTxt = dayOut > 0 ? money(dayOut) : (dayIn > 0 ? '+' + money(dayIn) : '');
      html += '<div class="dayHead"><span>' + dayLabel(d) + '</span><span' +
        (dayOut > 0 ? '' : ' class="down"') + '>' + dayTxt + '</span></div>';
      for (const e of items) {
        const c = catOf(e.cat);
        const subParts = [];
        if (e.note) subParts.push(catName(c));
        if (isIn(e)) subParts.push(t('received'));
        if (e.source === 'statement') subParts.push(t('sourceStatement'));
        html += '<div class="row" data-edit="' + e.id + '">' +
          '<div class="ic" style="background:' + c.c + '22">' + c.e + '</div>' +
          '<div class="rowMain"><div class="rowTitle">' + esc(e.note || catName(c)) + '</div>' +
          '<div class="rowSub">' + esc(subParts.join(' · ')) + '</div></div>' +
          (e.receiptId ? '<div class="thumb" data-thumb="' + e.receiptId + '" style="display:grid;place-items:center;background:var(--accent-soft)">📎</div>' : '') +
          '<div class="rowAmt' + (isIn(e) ? ' down' : '') + '">' + (isIn(e) ? '+' : '') + money(e.amount) + '</div></div>';
      }
    }
    html += '<div style="height:76px"></div>';
    $('#view').innerHTML = html;
    $('#view').querySelectorAll('[data-edit]').forEach(r =>
      r.addEventListener('click', () => openSheet(state.expenses.find(x => x.id === r.dataset.edit))));
    const ih = $('#installHide');
    if (ih) ih.addEventListener('click', () => { localStorage.setItem('m_install_hide', '1'); refresh(); });
    const ib = $('#installBtn');
    if (ib) ib.addEventListener('click', async () => {
      const ev = window.__install;
      if (!ev) return;
      ev.prompt();
      const r = await ev.userChoice.catch(() => null);
      if (r && r.outcome === 'dismissed') localStorage.setItem('m_install_hide', '1');
      window.__install = null;
      refresh();
    });
    $('#view').querySelectorAll('[data-thumb]').forEach(t => t.addEventListener('click', ev => {
      ev.stopPropagation(); viewReceipt(t.dataset.thumb);
    }));
  }

  /* ---------- add / edit sheet ---------- */
  let pendingReceipt = null;
  let editing = null;

  const catKind = c => c.kind || 'out';
  function chipsHtml(dir, selected) {
    return state.cats.filter(c => catKind(c) === dir).map(c =>
      '<button class="chip' + (c.id === selected ? ' on' : '') + '" data-cat="' + c.id + '">' + c.e + ' ' + esc(catName(c)) + '</button>').join('');
  }

  function closeSheet() {
    const s = $('#sheet');
    s.classList.add('hidden');
    s.innerHTML = '';
    pendingReceipt = null;
    editing = null;
  }

  function openSheet(exp) {
    editing = exp || null;
    pendingReceipt = null;
    const s = $('#sheet');
    const amount = exp ? exp.amount : '';
    const date = exp ? exp.date : window.DB.todayStr();
    const dir0 = exp ? (exp.dir || 'out') : 'out';
    const cat = exp ? exp.cat : (dir0 === 'in' ? 'salary' : 'food');

    s.innerHTML = '<div class="sheetInner"><div class="grab"></div>' +
      '<div class="sheetTitle"><span id="sheetTitle">' + (exp ? t('editExpense') : t('addExpense')) + '</span>' +
      '<button class="linkbtn" data-close>✕</button></div>' +
      '<div class="seg" id="seg">' +
      '<button data-dir="out" class="' + (dir0 === 'out' ? 'on' : '') + '">' + t('spent') + '</button>' +
      '<button data-dir="in" class="' + (dir0 === 'in' ? 'on' : '') + '">' + t('received') + '</button></div>' +
      '<input id="amt" class="amountInput" inputmode="decimal" placeholder="0" value="' + (amount || '') + '">' +
      '<div class="cur">' + state.currency + '</div>' +
      '<label class="f">' + t('category') + '</label>' +
      '<div class="chips" id="chips">' + chipsHtml(dir0, cat) + '</div>' +
      '<label class="f">' + t('date') + '</label>' +
      '<input id="date" class="inp" type="date" value="' + date + '">' +
      '<label class="f">' + t('note') + '</label>' +
      '<input id="note" class="inp" placeholder="' + t('note') + '" value="' + esc(exp ? exp.note : '') + '">' +
      '<label class="f">' + t('receipt') + '</label>' +
      '<div class="recWrap"><div class="recBox" id="recBox">' + t('addPhoto') + '</div>' +
      '<img class="recPrev hidden" id="recPrev" alt=""></div>' +
      '<input id="recFile" type="file" accept="image/*" capture="environment" style="display:none">' +
      '<button class="btn" id="saveBtn">' + t('save') + '</button>' +
      (exp ? '<div class="btnRow"><button class="btn ghost" data-close>' + t('cancel') + '</button>' +
        '<button class="btn danger" id="delBtn">' + t('delete') + '</button></div>' : '') +
      '</div>';

    s.classList.remove('hidden');
    setTimeout(() => { const a = $('#amt'); if (a) a.focus(); }, 120);

    s.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
    s.addEventListener('click', ev => { if (ev.target === s) closeSheet(); }, { once: true });

    s.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      s.querySelectorAll('[data-cat]').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
    }));
    s.querySelectorAll('#seg button').forEach(b => b.addEventListener('click', () => {
      s.querySelectorAll('#seg button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      const d = b.dataset.dir;
      const st0 = $('#sheetTitle');
      if (st0 && !exp) st0.textContent = d === 'in' ? t('addIncome') : t('addExpense');
      const first = state.cats.filter(c => catKind(c) === d)[0];
      $('#chips').innerHTML = chipsHtml(d, first ? first.id : null);
      $('#chips').querySelectorAll('[data-cat]').forEach(cb => cb.addEventListener('click', () => {
        $('#chips').querySelectorAll('[data-cat]').forEach(x => x.classList.remove('on'));
        cb.classList.add('on');
      }));
    }));

    const box = $('#recBox'), prev = $('#recPrev'), file = $('#recFile');
    box.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      if (!f) return;
      try {
        pendingReceipt = await compress(f);
        prev.src = URL.createObjectURL(pendingReceipt);
        prev.classList.remove('hidden');
        box.textContent = t('retake');
        box.classList.add('has');
      } catch (e) { toast(t('errFile')); }
    });

    if (exp && exp.receiptId) {
      window.DB.getReceipt(exp.receiptId).then(r => {
        if (r && r.blob) {
          pendingReceipt = r.blob;
          prev.src = URL.createObjectURL(r.blob);
          prev.classList.remove('hidden');
          box.textContent = t('retake');
          box.classList.add('has');
        }
      });
    }

    $('#saveBtn').addEventListener('click', save);
    if (exp) $('#delBtn').addEventListener('click', async () => {
      await window.DB.delExpense(exp.id);
      closeSheet(); await refresh(); toast(t('deleted'));
    });
  }

  async function compress(file, max = 1400, q = 0.72) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * scale);
    cv.height = Math.round(bmp.height * scale);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
  }

  async function save() {
    const amt = parseFloat(String($('#amt').value || '').replace(/[^\d.]/g, ''));
    if (!amt || amt <= 0) { $('#amt').focus(); return; }
    const catEl = $('#chips .chip.on');
    const seg = $('#seg .on');
    const row = {
      amount: amt,
      dir: seg ? seg.dataset.dir : 'out',
      cat: catEl ? catEl.dataset.cat : 'other',
      note: ($('#note').value || '').trim(),
      date: $('#date').value || window.DB.todayStr()
    };
    let saved;
    if (editing) {
      saved = await window.DB.putExpense(Object.assign({}, editing, row));
    } else {
      saved = await window.DB.addExpense(Object.assign({ source: 'manual' }, row, { ts: Date.now() }));
    }
    if (pendingReceipt) {
      await window.DB.putReceipt(saved.id, pendingReceipt);
      await window.DB.putExpense(Object.assign({}, saved, { receiptId: saved.id }));
    }
    closeSheet();
    state.mk = (saved.date || '').slice(0, 7);
    await refresh();
    toast(editing ? t('updated') : t('saved'));
  }

  function viewReceipt(id) {
    window.DB.getReceipt(id).then(r => {
      if (!r || !r.blob) return;
      const v = $('#viewer');
      v.innerHTML = '<button class="close">✕</button><img alt="receipt">';
      v.querySelector('img').src = URL.createObjectURL(r.blob);
      v.classList.remove('hidden');
      v.querySelector('.close').addEventListener('click', () => v.classList.add('hidden'));
      v.addEventListener('click', ev => { if (ev.target === v) v.classList.add('hidden'); }, { once: true });
    });
  }

  async function refresh() {
    await load();
    render();
  }

  function render() {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === state.tab));
    $('#fab').style.display = state.tab === 'settings' ? 'none' : 'grid';
    if (state.tab === 'home') renderHome();
    else if (state.tab === 'insights') window.Pages.renderInsights();
    else if (state.tab === 'import') window.Pages.renderImport();
    else window.Pages.renderSettings();
  }

  window.UI = { state, load, render, refresh, toast, openSheet, viewReceipt, money, esc, catOf, catName, monthLabel, dayLabel, closeSheet };
})();

/* Masareef — insights, statement import and settings pages */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const $ = s => document.querySelector(s);
  const esc = s => window.UI.esc(s);

  /* ---------------- insights ---------------- */
  function daysIn(mk) {
    const [y, m] = mk.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function renderInsights() {
    const st = window.UI.state;
    if (!st.accFilter) st.accFilter = 'all';
    const r = window.Insights.build(st.expenses, st.cats, st.mk, 0, st.accFilter);
    $('#monthLabel').textContent = window.UI.monthLabel(st.mk);
    $('#monthTotal').textContent = window.UI.money(r.total);

    const pdfCard = '<div class="card"><h3>' + t('saveMonthPdf') + '</h3>' +
      '<div class="progress" style="text-align:start;margin-bottom:8px">' + t('reportHint') + '</div>' +
      '<button class="btn sm" id="repBtn">' + t('saveMonthPdf') + '</button></div>';

    if (!r.count) {
      $('#view').innerHTML = '<div class="card empty"><span class="big">💡</span>' + t('noSpend') +
        '<div style="margin-top:6px;font-size:13.5px">' + t('noSpendHint') + '</div></div>' + window.UI.accountsTotalCard() + window.UI.budgetBlock() + pdfCard;
      const eb = $('#repBtn'); if (eb) eb.addEventListener('click', () => window.Report.printMonth(st.mk));
      return;
    }

    let html = '<div class="card"><h3>' + t('accounts') + '</h3><div class="chips" id="accFilter">' +
      '<button class="chip' + (st.accFilter === 'all' ? ' on' : '') + '" data-af="all">' + t('allAccounts') + '</button>' +
      window.UI.activeAccounts().map(a => '<button class="chip' + (st.accFilter === a.id ? ' on' : '') + '" data-af="' + a.id + '">' + esc(window.UI.accLabel(a)) + '</button>').join('') +
      '</div></div>';

    html += window.UI.accountsTotalCard();
    html += window.UI.budgetBlock();
    html += pdfCard;

    html += '<div class="card"><h3>' + t('monthVsLast') + '</h3>';
    html += '<div class="stat"><span>' + t('total') + '</span><b>' + window.UI.money(r.total) + '</b></div>';
    html += '<div class="stat"><span>' + t('entriesCount') + '</span><b>' + r.count + '</b></div>';
    html += '<div class="stat"><span>' + t('avgDay') + '</span><b>' + window.UI.money(r.avg) + '</b></div>';
    if (r.prevTotal > 0) {
      const d = r.total - r.prevTotal, pct = Math.round((d / r.prevTotal) * 100);
      html += '<div class="stat"><span>' + t('vsLast') + '</span><b class="' + (d > 0 ? 'up' : 'down') + '">' +
        (d > 0 ? '+' : '') + window.UI.money(d) + ' (' + (d > 0 ? '+' : '') + pct + '%)</b></div>';
    }
    html += '</div>';

    html += '<div class="card"><h3>' + t('insights') + '</h3>';
    for (const ln of r.lines) {
      html += '<p class="note"><span class="pill">' + ln.icon + '</span> ' + esc(ln.text) + '</p>';
    }
    if (!r.lines.length) html += '<p class="note">' + t('needTwoMonths') + '</p>';
    html += '</div>';

    html += '<div class="card"><h3>' + t('topCats') + '</h3><div class="bars">';
    for (const c of r.cats) {
      const pct = Math.round((c.total / r.total) * 100);
      const prev = r.catsPrev.get(c.id) || 0;
      const delta = prev > 0 ? Math.round(((c.total - prev) / prev) * 100) : null;
      const showDelta = delta !== null && delta !== 0;
      html += '<div class="bar"><div class="barTop"><b>' + c.cat.e + ' ' + esc(window.UI.catName(c.cat)) + '</b>' +
        '<span>' + window.UI.money(c.total) + ' · ' + pct + '%' +
        (showDelta ? ' · <span class="' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '') + delta + '%</span>' : '') +
        '</span></div><div class="track"><div class="fill" style="width:' + Math.max(2, pct) + '%;background:' + c.cat.c + '"></div></div></div>';
    }
    html += '</div></div>';

    if (r.unusual.length) {
      html += '<div class="card"><h3>' + t('unusual') + '</h3>';
      for (const u of r.unusual.slice(0, 5)) {
        html += '<div class="stat"><span>' + esc(u.e.note || window.UI.catName(window.UI.catOf(u.e.cat))) + '<br>' +
          '<small style="color:var(--muted)">' + u.e.date + ' · ' + window.UI.money(u.med) + ' ' + t('avgDay').toLowerCase() + '</small></span>' +
          '<b class="up">' + window.UI.money(u.e.amount) + '</b></div>';
      }
      html += '</div>';
    }
    $('#view').innerHTML = html;
    const rb = $('#repBtn');
    if (rb) rb.addEventListener('click', () => window.Report.printMonth(st.mk));

    $('#view').querySelectorAll('[data-af]').forEach(b => b.addEventListener('click', () => {
      st.accFilter = b.dataset.af;
      renderInsights();
    }));
  }

  /* ---------------- import ---------------- */
  let imp = { items: [], kind: '', name: '', file: null };

  function renderImport() {
    const st = window.UI.state;
    $('#monthLabel').textContent = window.UI.monthLabel(st.mk);
    $('#monthTotal').textContent = window.UI.money(
      st.expenses.filter(e => (e.date || '').slice(0, 7) === st.mk).reduce((a, e) => a + (Number(e.amount) || 0), 0));

    if (!st.impAccount) st.impAccount = window.UI.state.lastAccount || (window.UI.activeAccounts()[0] || {}).id;
    let html = '<div class="card"><h3>' + t('importTitle') + '</h3>' +
      '<label class="f">' + t('account') + '</label><div class="chips" id="impAcc">' +
      window.UI.activeAccounts().map(a => '<button class="chip' + (a.id === st.impAccount ? ' on' : '') + '" data-ia="' + a.id + '">' + esc(window.UI.accLabel(a)) + '</button>').join('') +
      '</div>' +
      '<div class="drop" id="drop"><b>📄 ' + t('pickFile') + '</b><small>' + t('importHint') + '</small></div>' +
      '<input id="impFile" type="file" accept=".pdf,.csv,.txt,image/*" style="display:none">' +
      '<div id="impProg" class="progress hidden"></div>' +
      '<label class="f" style="margin-top:14px">' + t('orPaste') + '</label>' +
      '<textarea id="impText" class="inp" rows="4" placeholder="12/03/2026  CARREFOUR MAADI  245.50"></textarea>' +
      '<button class="btn ghost" id="impPaste">' + t('parse') + '</button></div>';

    html += '<div id="impReview"></div>';

    html += '<div class="card"><h3>' + t('statementLog') + '</h3><div id="stmtLog" class="progress">…</div></div>';
    $('#view').innerHTML = html;

    $('#view').querySelectorAll('[data-ia]').forEach(b => b.addEventListener('click', () => {
      st.impAccount = b.dataset.ia;
      $('#view').querySelectorAll('[data-ia]').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
    }));

    const file = $('#impFile');
    $('#drop').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      if (!f) return;
      await runImport(f, null);
    });
    $('#impPaste').addEventListener('click', async () => {
      const txt = $('#impText').value || '';
      if (txt.trim().length < 5) return;
      const items = window.Parse.parseText(txt);
      showReview(items, 'text', 'pasted text');
    });
    renderLog();
    if (imp.items.length) showReview(imp.items, imp.kind, imp.name, true);
  }

  async function runImport(file, text) {
    const prog = $('#impProg');
    prog.classList.remove('hidden');
    prog.textContent = t('parsing');
    try {
      const res = await window.Importer.parseFile(file, p => {
        if (p.stage === 'pdf') prog.textContent = t('page') + ' ' + p.page + ' ' + t('of') + ' ' + p.pages + '…';
        else if (p.stage === 'ocr') prog.textContent = t('ocrWorking') + ' ' + Math.round((p.progress || 0) * 100) + '%';
      });
      prog.classList.add('hidden');
      if (!res.items.length) {
        prog.classList.remove('hidden');
        prog.textContent = t('noneFound') + (res.kind === 'pdf' ? ' ' + t('hintPdf') : '');
        return;
      }
      imp.file = file;
      showReview(res.items, res.kind, file.name);
    } catch (e) {
      prog.classList.remove('hidden');
      prog.textContent = t('errFile');
    }
  }

  function showReview(items, kind, name, keep) {
    imp = { items: keep ? imp.items : items, kind: keep ? imp.kind : kind, name: keep ? imp.name : name, file: imp.file };
    const st = window.UI.state;
    let html = '<div class="card"><h3>' + t('review') + '</h3>' +
      '<div class="progress">' + t('found') + ' ' + items.length + ' ' + (items.length === 1 ? t('foundLines1') : t('foundLines')) + ' · ' + esc(name) + '</div>';
    items.forEach((it, i) => {
      const on = it.dir === 'out';
      const kind = it.dir === 'in' ? 'in' : 'out';
      const incomeIds = st.cats.filter(c => (c.kind || 'out') === 'in').map(c => c.id);
      const selCat = kind === 'in'
        ? (incomeIds.includes(it.cat) ? it.cat : (/salary|راتب|payroll/i.test(it.desc) ? 'salary' : 'other_in'))
        : it.cat;
      html += '<div class="impRow">' +
        '<input type="checkbox" data-i="' + i + '"' + (on ? ' checked' : '') + '>' +
        '<div class="impMain"><div class="t">' + esc(it.desc) + '</div>' +
        '<div class="d">' + it.date + (kind === 'in' ? ' · ' + t('received') : '') + '</div>' +
        '<select class="inp" data-cat-sel="' + i + '" style="margin:6px 0 0;padding:7px;font-size:13px">' +
        st.cats.filter(c => (c.kind || 'out') === kind).map(c => '<option value="' + c.id + '"' + (c.id === selCat ? ' selected' : '') + '>' +
          c.e + ' ' + esc(window.UI.catName(c)) + '</option>').join('') + '</select>' +
        '</div>' +
        '<div class="impAmt' + (kind === 'in' ? ' down' : '') + '">' + (kind === 'in' ? '+' : '') + window.UI.money(it.amount) + '</div></div>';
    });
    html += '<button class="btn" id="impAdd" style="margin-top:12px">' + t('addSelected') + '</button></div>';
    $('#impReview').innerHTML = html;
    if (!keep) window.UI.navPush({ type: 'review' });

    $('#impAdd').addEventListener('click', async () => {
      const addBtn = $('#impAdd');
      if (addBtn.disabled) return;
      addBtn.disabled = true;
      addBtn.textContent = t('saving');
      const boxes = [...document.querySelectorAll('#impReview input[type=checkbox]')];
      let n = 0;
      for (const b of boxes) {
        if (!b.checked) continue;
        const i = Number(b.dataset.i);
        const it = imp.items[i];
        const sel = document.querySelector('[data-cat-sel="' + i + '"]');
        await window.DB.addExpense({
          amount: it.amount, dir: it.dir === 'in' ? 'in' : 'out',
          account: window.UI.state.impAccount || (window.UI.activeAccounts()[0] && window.UI.activeAccounts()[0].id) || null,
          cat: sel ? sel.value : it.cat, note: it.desc,
          date: it.date, source: 'statement', ts: Date.now() - (imp.items.length - i)
        });
        n++;
      }
      if (!n) { addBtn.disabled = false; addBtn.textContent = t('addSelected'); return; }
      const rec = {
        id: 'st' + Date.now(), name: imp.name, at: Date.now(), count: n, kind: imp.kind,
        account: window.UI.state.impAccount || null,
        title: (function(){ const d = (imp.items.map(i=>i.date).sort()[0] || ''); if (!d) return imp.name; const dt = new Date(d + 'T12:00:00'); return dt.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }); })(),
        hasFile: !!imp.file,
        items: imp.items.map((it, i) => {
          const sel = document.querySelector('[data-cat-sel="' + i + '"]');
          return { date: it.date, desc: it.desc, amount: it.amount, dir: it.dir, cat: sel ? sel.value : it.cat };
        })
      };
      if (imp.file) rec.file = imp.file;
      await window.DB.addStatement(rec);
      imp = { items: [], kind: '', name: '', file: null };
      $('#impReview').innerHTML = '';
      await window.UI.refresh();
      window.UI.toast(t('importDone') + ' ' + n);
      window.StatementPage.open(rec.id);
    });
  }

  function cancelReview() {
    imp = { items: [], kind: '', name: '', file: null };
    const r = $('#impReview');
    if (r) r.innerHTML = '';
    const p = $('#impProg');
    if (p) p.classList.add('hidden');
  }

  async function renderLog() {
    const rows = await window.DB.allStatements();
    const el = $('#stmtLog');
    if (!el) return;
    if (!rows.length) { el.textContent = t('noStatements'); return; }
    el.classList.remove('progress');
    el.innerHTML = rows.slice(0, 8).map(r =>
      '<div class="stat" data-open="' + r.id + '" style="cursor:pointer"><span>' + esc(r.name) + '<br><small style="color:var(--muted)">' +
      new Date(r.at).toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB') + '</small></span><b>' +
      r.count + ' ' + (r.count === 1 ? t('foundLines1') : t('foundLines')) + ' ›</b></div>').join('');
    el.querySelectorAll('[data-open]').forEach(x => x.addEventListener('click', () => window.StatementPage.open(x.dataset.open)));
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    const st = window.UI.state;
    $('#monthLabel').textContent = t('settings');
    $('#monthTotal').textContent = '';

    let html = '<div class="card"><h3>' + t('language') + '</h3><div class="chips">' +
      '<button class="chip' + (L() === 'en' ? ' on' : '') + '" data-lang="en">English</button>' +
      '<button class="chip' + (L() === 'ar' ? ' on' : '') + '" data-lang="ar">العربية</button></div>' +
      '<label class="f">' + t('currency') + '</label>' +
      '<input id="curInp" class="inp" value="' + esc(st.currency) + '">' +
      '<label class="f">' + t('dailyAmount') + '</label>' +
      '<input id="dailyInp" class="inp" inputmode="decimal" value="' + (st.dailyBudget || st.budget || 0) + '" placeholder="' + t('dailyBudgetHint') + '">' +
      '<label class="f">' + t('periodStart') + '</label>' +
      '<input id="startInp" class="inp" type="date" value="' + (st.budgetStart || window.DB.todayStr()) + '">' +
      '<label class="f">' + t('periodEnd') + '</label>' +
      '<input id="endInp" class="inp" type="date" value="' + (st.budgetEnd || (function () { const e = new Date(); e.setDate(e.getDate() + 30); return e.getFullYear() + '-' + String(e.getMonth() + 1).padStart(2, '0') + '-' + String(e.getDate()).padStart(2, '0'); })()) + '">' +
      (st.dailyBudget > 0 && st.budgetStart && st.budgetEnd
        ? '<div class="progress" style="text-align:start;margin-top:6px">' + t('periodTotal') + ': ' +
          window.UI.money(st.dailyBudget * (Math.round((new Date(st.budgetEnd) - new Date(st.budgetStart)) / 86400000) + 1)) + '</div>' : '') +
      (st.budget > 0 && !(st.dailyBudget > 0)
        ? '<div class="card" style="margin-top:10px;padding:12px"><div style="font-size:13.5px">' + t('oldMonthlyKept') + ' ' +
          window.UI.money(st.budget) + '</div>' +
          '<div class="progress" style="text-align:start;margin-top:4px">' + t('derivedHint') + '</div></div>'
        : '') +
      '<button class="btn ghost sm" id="saveSet">' + t('save') + '</button>' +
      '<div class="progress" style="text-align:start;margin-top:8px;font-size:11.5px">Build ' + (window.APP_BUILD || '—') + '</div></div>';

    const thc = window.UI.themeChoice ? window.UI.themeChoice() : 'auto';
    const thp = window.UI.paletteChoice ? window.UI.paletteChoice() : 'teal';
    html += '<div class="card"><h3>' + t('theme') + '</h3><div class="chips">' +
      [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].map(p =>
        '<button class="chip' + (thc === p[0] ? ' on' : '') + '" data-theme-choice="' + p[0] + '">' + t(p[1]) + '</button>').join('') +
      '</div>' +
      '<div class="stat"><span>' + t('palette') + '</span><span class="rowBtns">' +
      '<button class="linkbtn" data-open-theme>' + window.UI.paletteLabel(thp) + ' ›</button></span></div>' +
      '<div class="progress" style="text-align:start;margin-top:6px" id="themeNowLine">' +
      t('themeNow').replace('{x}', window.UI.paletteLabel(thp) + ' · ' + t(thc === 'dark' ? 'themeDark' : thc === 'light' ? 'themeLight' : 'themeAuto')) + '</div></div>';

    html += '<div class="card"><h3>' + t('accounts') + '</h3>';
    for (const a of st.accounts) {
      const typeLbl = t('type' + (a.type || 'other').charAt(0).toUpperCase() + (a.type || 'other').slice(1));
      const nameLbl = window.UI.accLabel(a);
      const dup = (nameLbl || '').trim().toLowerCase() === (typeLbl || '').trim().toLowerCase();
      html += '<div class="stat"><span>' + esc(nameLbl) + (dup && !a.archived ? '' : ' <small style="color:var(--muted)">' + esc(typeLbl) + (a.archived ? ' · ' + t('archive') : '') + '</small>') + '</span>' +
        '<span class="rowBtns"><button class="linkbtn" data-accopen="' + a.id + '">' + (a.opening == null ? t('setBalance') : window.UI.money(a.opening)) + '</button>' +
        '<button class="linkbtn" data-acctoggle="' + a.id + '">' + (a.archived ? t('unarchive') : t('archive')) + '</button></span></div>';
    }
    html += '<div class="btnRow" style="margin-top:10px"><input id="newAcc" class="inp" style="margin:0" placeholder="' + t('newAccount') + '">' +
      '<button class="btn sm" id="addAcc" style="max-width:120px">' + t('addAccount') + '</button></div></div>';

    html += '<div class="card"><h3>' + t('categories') + '</h3><div class="progress" style="text-align:start">' + t('editCats') + '</div>';
    for (const c of st.cats) {
      html += '<div class="stat"><span>' + c.e + ' ' + esc(window.UI.catName(c)) + '</span>' +
        '<span><button class="linkbtn" data-rename="' + c.id + '">✎</button>' +
        '<button class="linkbtn" data-delcat="' + c.id + '">✕</button></span></div>';
    }
    html += '<div class="btnRow" style="margin-top:10px"><input id="newCat" class="inp" style="margin:0" placeholder="' + t('newCat') + '">' +
      '<button class="btn sm" id="addCat" style="max-width:120px">' + t('addCat') + '</button></div></div>';

    html += '<div class="card"><h3>' + t('backup') + '</h3>' +
      '<button class="btn ghost sm" id="expJson">' + t('exportBackup') + '</button>' +
      '<div class="btnRow"><button class="btn ghost sm" id="impJson">' + t('importBackup') + '</button>' +
      '<button class="btn ghost sm" id="expCsv">' + t('exportCsv') + '</button></div>' +
      '<input id="jsonFile" type="file" accept=".json" style="display:none">' +
      '<div class="progress" style="margin-top:10px">' + t('storageOk') + '</div></div>';

    if (window.Sync && window.Sync.enabled()) {
      const ss = window.Sync.status;
      const line = ss.signedIn
        ? (ss.email ? ss.email : t('syncSignedIn')) + (ss.pending > 0 ? ' · ' + ss.pending + ' ' + t('syncPending') : '')
        : t('syncSignedOut');
      html += '<div class="card"><h3>' + t('sync') + '</h3>' +
        '<div class="stat"><span>' + line + '</span><b><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + (ss.signedIn ? 'var(--accent)' : 'var(--line)') + '"></span></b></div>' +
        '<button class="btn ' + (ss.signedIn ? 'ghost' : '') + ' sm" id="syncBtn" style="margin-top:10px">' +
        (ss.signedIn ? t('syncSignOut') : t('syncSignIn')) + '</button></div>';
    }

    if (window.__install) {
      html += '<div class="card"><button class="btn" id="installBtn2">📲 ' + t('install') + ' — ' + t('appName') + '</button></div>';
    }
    html += '<div class="card"><button class="btn danger sm" id="wipe">' + t('clearAll') + '</button></div>';
    html += '<div class="progress" style="text-align:start;margin:14px 0 0;font-size:11.5px;color:var(--muted)">' + t('buildLabel') + ' ' + esc(window.APP_BUILD || '?') + '</div>';
    $('#view').innerHTML = html;

    document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', async () => {
      window.I18N.setLang(b.dataset.lang);
      await window.DB.set('lang', b.dataset.lang);
      await window.UI.refresh();
    }));

    $('#saveSet').addEventListener('click', async () => {
      const cur = ($('#curInp').value || 'EGP').trim().toUpperCase() || 'EGP';
      const bud = parseFloat($('#dailyInp').value || '0') || 0;
      const s1 = $('#startInp').value || window.DB.todayStr();
      const e1 = $('#endInp').value || '';
      await window.DB.set('currency', cur);
      await window.DB.set('dailyBudget', bud);
      await window.DB.set('budgetStart', s1);
      await window.DB.set('budgetEnd', e1 || s1);
      await window.UI.refresh();
      window.UI.toast(t('saved'));
    });

    const sugBtn = $('#useSug');
    if (sugBtn) sugBtn.addEventListener('click', () => {
      $('#dailyInp').value = Math.max(1, Math.round(st.budget || 0));
      $('#startInp').value = window.DB.todayStr();
      const e = new Date(); e.setDate(e.getDate() + 30);
      $('#endInp').value = e.getFullYear() + '-' + String(e.getMonth() + 1).padStart(2, '0') + '-' + String(e.getDate()).padStart(2, '0');
      $('#dailyInp').focus();
    });

    document.querySelectorAll('[data-rename]').forEach(b => b.addEventListener('click', async () => {
      const c = st.cats.find(x => x.id === b.dataset.rename);
      const name = prompt(t('newCat'), window.UI.catName(c));
      if (!name) return;
      if (L() === 'ar') c.ar = name; else c.en = name;
      await window.DB.set('cats', st.cats);
      await window.UI.refresh();
    }));

    document.querySelectorAll('[data-delcat]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(t('delCatConfirm'))) return;
      st.cats = st.cats.filter(x => x.id !== b.dataset.delcat);
      await window.DB.set('cats', st.cats);
      await window.UI.refresh();
    }));

    document.querySelectorAll('[data-accopen]').forEach(b => b.addEventListener('click', async () => {
      const a = st.accounts.find(x => x.id === b.dataset.accopen);
      const cur = window.UI.balances().get(a.id);
      const v = prompt(t('setBalanceNow') + ' — ' + window.UI.accLabel(a), cur && cur.value != null ? cur.value : '');
      if (v === null) return;
      const num = parseFloat(String(v).replace(/[^\d.-]/g, ''));
      if (isNaN(num)) return;
      const delta = cur ? Number(cur.delta) || 0 : 0;
      a.opening = num - delta;                       // what he types is the balance he has now
      a.adjust = { at: window.DB.todayStr(), balance: num };
      await window.DB.putAccount(a);
      await window.UI.refresh();
      window.UI.toast(t('balanceSet') + ' ' + window.UI.money(num));
      renderSettings();
    }));
    document.querySelectorAll('[data-acctoggle]').forEach(b => b.addEventListener('click', async () => {
      const a = st.accounts.find(x => x.id === b.dataset.acctoggle);
      a.archived = !a.archived;
      await window.DB.putAccount(a);
      await window.UI.refresh();
      renderSettings();
    }));
    $('#addAcc').addEventListener('click', async () => {
      const name = ($('#newAcc').value || '').trim();
      if (!name) return;
      await window.DB.putAccount({
        id: 'a' + Date.now().toString(36), name, type: 'other', opening: null,
        currency: 'EGP', archived: false, order: (st.accounts.length + 1)
      });
      await window.UI.refresh();
      renderSettings();
    });

    $('#addCat').addEventListener('click', async () => {
      const name = ($('#newCat').value || '').trim();
      if (!name) return;
      const id = 'c' + Date.now().toString(36);
      st.cats.push({ id, en: name, ar: name, e: '🏷️', c: '#' + Math.floor(Math.random() * 0x888888 + 0x444444).toString(16) });
      await window.DB.set('cats', st.cats);
      await window.UI.refresh();
    });

    const sb = $('#syncBtn');
    if (sb) sb.addEventListener('click', async () => {
      try {
        if (window.Sync.status.signedIn) await window.Sync.signOut();
        else await window.Sync.signIn();
      } catch (e) { window.UI.toast(e.message || 'sync error'); }
      renderSettings();
    });

    const ib2 = $('#installBtn2');
    if (ib2) ib2.addEventListener('click', async () => {
      const ev = window.__install;
      if (!ev) return;
      ev.prompt();
      await ev.userChoice.catch(() => null);
      window.__install = null;
      renderSettings();
    });

    $('#expJson').addEventListener('click', async () => {
      const data = await window.DB.exportAll();
      download('masareef-backup-' + window.DB.todayStr() + '.json', JSON.stringify(data), 'application/json');
      window.UI.toast(t('backupDone'));
    });
    $('#expCsv').addEventListener('click', () => {
      const rows = [['date', 'amount', 'currency', 'category', 'note', 'source']];
      for (const e of window.UI.state.expenses.slice().sort((a, b) => (a.date < b.date ? -1 : 1))) {
        rows.push([e.date, e.amount, window.UI.state.currency, window.UI.catName(window.UI.catOf(e.cat)), (e.note || '').replace(/,/g, ' '), e.source]);
      }
      download('masareef-' + window.DB.todayStr() + '.csv', rows.map(r => r.join(',')).join('\n'), 'text/csv');
    });
    $('#impJson').addEventListener('click', () => $('#jsonFile').click());
    $('#jsonFile').addEventListener('change', async () => {
      const f = $('#jsonFile').files && $('#jsonFile').files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const n = await window.DB.importAll(data);
        await window.UI.refresh();
        window.UI.setTab('settings');
        window.UI.toast(t('restored') + ' · ' + n);
      } catch (e) { window.UI.toast(t('restoredBad')); }
    });
    $('#wipe').addEventListener('click', async () => {
      if (!confirm(t('clearConfirm'))) return;
      await window.DB.clearAll();
      await window.UI.refresh();
      window.UI.setTab('settings');
    });
  }

  function download(name, text, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  window.Pages = { renderInsights, renderImport, renderSettings, cancelReview };
})();

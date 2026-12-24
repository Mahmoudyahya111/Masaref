/* Masareef — printable monthly statement (PDF via the phone's print sheet).
   Built only from the entries that exist. Never writes, edits or removes anything. */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const esc = s => window.UI.esc(s);
  const num = x => '<span class="num">' + x + '</span>';
  const money = n => num(window.UI.money(n));
  const pct = n => num((n > 0 ? '+' : '') + Math.round(n) + '%');

  const sum = a => a.reduce((x, e) => x + (Number(e.amount) || 0), 0);
  const isIn = e => (e.dir || 'out') === 'in';
  /* A transfer between his own pots is not spending. Recognised by classification: the move flag
     or the transfer category, so an imported or older transfer is excluded too. */
  const isMove = e => (e.dir || 'out') === 'move' || (e.cat || '') === 'transfer';
  const isOut = e => !isIn(e) && !isMove(e);

  function monthName(mk) {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    try { return d.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }); }
    catch (e) { return mk; }
  }
  function dayNum(ds) { return Number(ds.slice(8, 10)); }
  function daysIn(mk) { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); }
  function fmtDay(ds) {
    if (!ds) return '';
    const d = new Date(ds + 'T12:00:00');
    try { return d.toLocaleDateString(L() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ds; }
  }
  function dateRange(list) {
    const d = list.map(e => e.date).filter(Boolean).sort();
    const sep = L() === 'ar' ? ' إلى ' : ' → ';
    return d.length ? fmtDay(d[0]) + sep + fmtDay(d[d.length - 1]) : '';
  }

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function build(mk) {
    const st = window.UI.state;
    const cats = st.cats, accounts = st.accounts;
    const all = st.expenses;
    const prevMk = window.DB.shiftMonth(mk, -1);
    const isCur = mk === window.DB.nowMonth();
    const cut = isCur ? Math.min(new Date().getDate(), daysIn(mk)) : daysIn(mk);
    const prevCut = Math.min(cut, daysIn(prevMk));
    const cur = all.filter(e => (e.date || '').slice(0, 7) === mk);
    const prevAll = all.filter(e => (e.date || '').slice(0, 7) === prevMk);
    const prev = prevAll.filter(e => dayNum(e.date) <= prevCut);
    const periodLabel = isCur
      ? (L() === 'ar' ? 'من أول الشهر لحد ' + cut : 'Month to date, 1–' + cut)
      : (L() === 'ar' ? 'الشهر كامل' : 'Full month');
    const colLabel = (m, d) => esc(monthName(m)) + (isCur ? ' (' + num('1–' + d) + ')' : '');
    const catName = c => (L() === 'ar' ? c.ar : c.en);

    const curOut = cur.filter(isOut), curIn = cur.filter(isIn), curMove = cur.filter(isMove);
    const prevOut = prev.filter(isOut), prevIn = prev.filter(isIn);
    const outT = sum(curOut), inT = sum(curIn), prevOutT = sum(prevOut), prevInT = sum(prevIn);
    const net = inT - outT, prevNet = prevInT - prevOutT;

    const countLabel = cur.length === 1
      ? (L() === 'ar' ? 'عملية واحدة' : '1 transaction')
      : cur.length + ' ' + t('foundLines');
    const monthStart = mk + '-01';
    const monthEnd = isCur ? todayStr() : mk + '-' + String(daysIn(mk)).padStart(2, '0');
    const periodParts = [periodLabel, esc(fmtDay(monthStart) + (L() === 'ar' ? ' إلى ' : ' → ') + fmtDay(monthEnd)), cur.length ? countLabel : ''].filter(Boolean);
    const head = '<div class="rep-head">' +
      '<div class="rep-brand">' + t('appName') + '</div>' +
      '<h1>' + esc(monthName(mk)) + '</h1>' +
      '<div class="rep-period">' + periodParts.join(' · ') + '</div>' +
      '</div>';

    if (!cur.length) {
      return head + '<div class="rep-empty">' + (L() === 'ar'
        ? 'مفيش أي عمليات مسجلة في ' + monthName(mk) + '.'
        : 'No entries recorded in ' + monthName(mk) + '.') + '</div>';
    }

    /* summary */
    const chg = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);
    const row3 = (label, a, b, invert) => {
      const c = chg(a, b);
      const cls = c == null ? '' : (invert ? (c > 0 ? 'bad' : 'good') : (c > 0 ? 'good' : 'bad'));
      return '<tr><th>' + label + '</th><td>' + money(a) + '</td><td>' + money(b) + '</td><td class="' + cls + '">' +
        (c == null ? '—' : pct(c)) + '</td></tr>';
    };
    const noPrevNote = prevAll.length === 0
      ? (L() === 'ar' ? 'مفيش أي بيانات للشهر اللي فات، فمفيش مقارنة.' : 'No entries at all last month, so there is nothing to compare against.')
      : (isCur && prev.length === 0
        ? (L() === 'ar' ? 'مفيش عمليات في أول ' + cut + ' يوم من الشهر اللي فات، فمفيش مقارنة.' : 'No entries in the first ' + cut + ' days of last month, so there is nothing to compare against.')
        : '');
    const summary = '<h2>' + (L() === 'ar' ? 'الملخص' : 'Summary') + '</h2>' +
      '<table class="rep-table"><thead><tr><th></th><th>' + colLabel(mk, cut) + '</th><th>' + colLabel(prevMk, prevCut) + '</th><th>%</th></tr></thead><tbody>' +
      row3(t('moneyIn'), inT, prevInT, false) +
      row3(t('moneyOut'), outT, prevOutT, true) +
      row3(t('netLabel'), net, prevNet, false) +
      '</tbody></table>' +
      (noPrevNote ? '<div class="rep-note">' + noPrevNote + '</div>' : '');

    /* categories */
    const catMap = new Map();
    for (const e of curOut) {
      const k = e.cat || 'other';
      if (!catMap.has(k)) catMap.set(k, 0);
      catMap.set(k, catMap.get(k) + (Number(e.amount) || 0));
    }
    const prevCat = new Map();
    for (const e of prevOut) {
      const k = e.cat || 'other';
      prevCat.set(k, (prevCat.get(k) || 0) + (Number(e.amount) || 0));
    }
    const catRows = [...catMap.entries()].sort((a, b) => b[1] - a[1]).map(([id, amt]) => {
      const c = window.DB.catById(cats, id);
      const p = prevCat.get(id) || 0;
      const ch = p > 0 ? chg(amt, p) : null;
      const share = outT ? Math.round((amt / outT) * 100) : 0;
      return '<tr><td>' + esc(catName(c)) + '</td><td>' + money(amt) + '</td><td>' + share + '%</td>' +
        '<td class="' + (ch == null ? '' : (ch > 0 ? 'bad' : 'good')) + '">' + (ch == null ? '—' : pct(ch)) + '</td></tr>';
    }).join('');
    const catTable = '<h2>' + t('whereMoneyWent') + '</h2>' +
      '<table class="rep-table"><thead><tr><th>' + t('category') + '</th><th>' + t('total') + '</th><th>%</th><th>' + t('vsLast') + '</th></tr></thead><tbody>' +
      catRows + '</tbody></table>';

    /* accounts */
    const accIds = new Set(accounts.map(a => a.id));
    const loose = cur.filter(e => !e.account || !accIds.has(e.account));
    const looseRow = loose.length
      ? '<tr><td>' + t('unassigned') + '</td><td>—</td>' +
        '<td>' + money(sum(loose.filter(isIn))) + '</td><td>' + money(sum(loose.filter(isOut))) + '</td>' +
        '<td>' + (sum(loose.filter(isMove)) ? money(sum(loose.filter(isMove))) : '—') + '</td><td>—</td></tr>'
      : '';
    const accRows = accounts.filter(a => !a.archived).map(a => {
      const inA = sum(cur.filter(e => e.account === a.id && isIn(e)));
      const outA = sum(cur.filter(e => e.account === a.id && isOut(e)));
      const moveOut = sum(curMove.filter(e => e.account === a.id));
      const moveIn = sum(curMove.filter(e => e.toAccount === a.id));
      const bal = window.UI.balances().get(a.id) || { opening: 0, value: 0, hasOpening: false };
      const empty = !bal.hasOpening && !inA && !outA && !moveOut && !moveIn;
      const signed = n => (n > 0 ? '+' : '') + money(n);
      return '<tr><td>' + esc(window.UI.accLabel(a)) + '</td>' +
        '<td>' + (bal.hasOpening ? money(bal.opening) : '—') + '</td>' +
        '<td>' + money(inA) + '</td><td>' + money(outA) + '</td>' +
        '<td>' + (moveOut || moveIn ? signed(moveIn - moveOut) : '—') + '</td>' +
        '<td><b>' + (empty ? '—' : money(bal.value)) + '</b></td></tr>';
    }).join('');
    const accTable = '<h2>' + t('accounts') + '</h2>' +
      '<table class="rep-table"><thead><tr><th>' + t('account') + '</th><th>' + t('opening') + '</th><th>' + t('moneyIn') + '</th><th>' + t('moneyOut') + '</th><th>' + t('transfer') + '</th><th>' + t('balance') + '</th></tr></thead><tbody>' +
      accRows + looseRow + '</tbody></table>' +
      (curMove.length ? '<div class="rep-note">' + t('transferHint') + ' (' + curMove.length + ')</div>' : '');

    /* daily shape */
    const days = daysIn(mk);
    const chartDays = isCur ? Math.max(cut, ...cur.map(e => dayNum(e.date))) : days;
    const perDay = new Array(days + 1).fill(0);
    for (const e of curOut) perDay[dayNum(e.date)] += Number(e.amount) || 0;
    const max = Math.max.apply(null, perDay.slice(1).concat([1]));
    let bars = '', axis = '';
    for (let d = 1; d <= chartDays; d++) {
      const v = perDay[d];
      const h = v > 0 ? Math.max(3, Math.round((v / max) * 68)) : 0;
      bars += '<div class="rep-bar"><div class="rep-barFill" style="height:' + h + 'px"></div></div>';
      if (d % 5 === 0) axis += '<span style="left:' + (((d - 0.5) / chartDays) * 100).toFixed(2) + '%">' + d + '</span>';
    }
    const chart = '<h2>' + (L() === 'ar' ? 'الصرف على الشهر' : 'Spending across the month') + '</h2>' +
      '<div class="rep-chart"><div class="rep-bars">' + bars + '</div><div class="rep-axis">' + axis + '</div></div>';

    /* biggest + repeated */
    const biggest = curOut.slice().sort((a, b) => b.amount - a.amount).slice(0, 5).map(e => {
      const c = window.DB.catById(cats, e.cat);
      return '<tr><td class="c-date">' + esc(fmtDay(e.date)) + '</td><td class="c-note">' + esc(e.note || catName(c)) + '</td><td class="c-amt">' + money(e.amount) + '</td></tr>';
    }).join('');
    const notes = new Map();
    for (const e of curOut) {
      const k = (e.note || '').trim().toLowerCase();
      if (!k || k.length < 3) continue;
      const cur2 = notes.get(k) || { n: 0, amt: 0, label: e.note.trim() };
      cur2.n++; cur2.amt += Number(e.amount) || 0;
      notes.set(k, cur2);
    }
    const repeated = [...notes.values()].filter(x => x.n > 1).sort((a, b) => b.amt - a.amt).slice(0, 5).map(x =>
      '<tr><td>' + esc(x.label) + '</td><td>' + x.n + '</td><td>' + money(x.amt) + '</td></tr>').join('');
    const lists = '<h2>' + (L() === 'ar' ? 'أكبر المصاريف' : 'Biggest single expenses') + '</h2>' +
      '<table class="rep-table rep-big"><colgroup><col style="width:23%"><col><col style="width:26%"></colgroup><tbody>' + biggest + '</tbody></table>' +
      (repeated ? '<h2>' + (L() === 'ar' ? 'أماكن بتتكرر' : 'Places you keep paying') + '</h2>' +
        '<table class="rep-table"><thead><tr><th></th><th>#</th><th>' + t('total') + '</th></tr></thead><tbody>' + repeated + '</tbody></table>' : '');

    /* plain read */
    const top = [...catMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCat = top ? window.DB.catById(cats, top[0]) : null;
    const avg = outT / (isCur ? cut : days);
    const readLines = [];
    if (topCat) {
      readLines.push(L() === 'ar'
        ? 'أكبر بند كان ' + esc(catName(topCat)) + ' بـ ' + money(top[1]) + ' (' + num(Math.round((top[1] / outT) * 100) + '%') + ' من الصرف).'
        : 'The biggest category was ' + esc(catName(topCat)) + ' at ' + money(top[1]) + ' (' + num(Math.round((top[1] / outT) * 100) + '%') + ' of spending).');
    }
    const c = prevOutT > 0 ? chg(outT, prevOutT) : null;
    const sameSpan = isCur ? (L() === 'ar' ? 'نفس أيام الشهر اللي فات' : 'the same days last month') : (L() === 'ar' ? 'الشهر اللي فات' : 'last month');
    readLines.push(c == null
      ? (L() === 'ar' ? 'مفيش بيانات للشهر اللي فات، فمفيش نسبة تغيير.' : 'No data for last month, so there is no change to show.')
      : (L() === 'ar'
        ? 'الصرف ' + (c > 0 ? 'زاد' : 'قل') + ' ' + num(Math.abs(Math.round(c)) + '%') + ' عن ' + sameSpan + '.'
        : 'Spending ' + (c > 0 ? 'rose' : 'fell') + ' ' + num(Math.abs(Math.round(c)) + '%') + ' against ' + sameSpan + '.'));
    readLines.push(L() === 'ar'
      ? 'المتوسط اليومي ' + money(avg) + '، والصافي ' + (net >= 0 ? '+' : '-') + money(Math.abs(net)) + (isCur ? ' لحد دلوقتي.' : ' للشهر.')
      : 'That is ' + money(avg) + ' a day, and a net of ' + (net >= 0 ? '+' : '-') + money(Math.abs(net)) + (isCur ? ' so far this month.' : ' for the month.'));
    const read = '<h2>' + (L() === 'ar' ? 'قراءة سريعة' : 'In short') + '</h2>' +
      '<ul class="rep-read">' + readLines.map(x => '<li>' + x + '</li>').join('') + '</ul>';

    return head + summary + read + catTable + accTable + chart + lists;
  }

  function printMonth(mk) {
    const html = build(mk);
    const root = document.getElementById('printRoot');
    root.setAttribute('dir', L() === 'ar' ? 'rtl' : 'ltr');
    root.setAttribute('lang', L());
    root.innerHTML = html;
    const old = document.title;
    document.title = 'Masareef-' + mk;
    setTimeout(() => {
      window.print();
      setTimeout(() => { document.title = old; }, 800);
    }, 120);
  }

  window.Report = { build, printMonth };
})();

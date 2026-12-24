/* Masareef — insights computed from the logged expenses */
(function () {
  const t = k => window.I18N.t(k);
  const fmt = n => {
    const v = Number(n) || 0;
    return Number.isInteger(v) ? v.toLocaleString('en-US')
      : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const money = n => 'EGP ' + fmt(n);

  function monthOf(expenses, mk) { return expenses.filter(e => (e.date || '').slice(0, 7) === mk); }
  function sum(list) { return list.reduce((a, e) => a + (Number(e.amount) || 0), 0); }
  function daysInMonth(mk) { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); }
  function median(a) {
    if (!a.length) return 0;
    const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function byCategory(list, cats) {
    const map = new Map();
    for (const e of list) map.set(e.cat || 'other', (map.get(e.cat || 'other') || 0) + (Number(e.amount) || 0));
    return [...map.entries()].map(([id, total]) => ({ id, total, cat: window.DB.catById(cats, id) }))
      .sort((a, b) => b.total - a.total);
  }

  function build(expenses, cats, mk, budget, accountId) {
    if (accountId && accountId !== 'all') expenses = expenses.filter(e => e.account === accountId || e.toAccount === accountId);
    const isIn = e => (e.dir || 'out') === 'in';
    /* A transfer between his own pots is not spending. Recognised by classification: the move flag
     or the transfer category, so an imported or older transfer is excluded too. */
  const isMove = e => (e.dir || 'out') === 'move' || (e.cat || '') === 'transfer';
    const curAll = monthOf(expenses, mk);
    const prevMk = window.DB.shiftMonth(mk, -1);
    const prevAll = monthOf(expenses, prevMk);
    const cur = curAll.filter(e => !isIn(e) && !isMove(e));
    const prev = prevAll.filter(e => !isIn(e) && !isMove(e));
    const curIn = curAll.filter(isIn);
    const total = sum(cur), prevTotal = sum(prev);
    const inTotal = sum(curIn), prevInTotal = sum(prevAll.filter(isIn));
    const [y, m] = mk.split('-').map(Number);
    const now = new Date();
    const isCurrent = (now.getFullYear() === y && now.getMonth() + 1 === m);
    const dayCount = isCurrent ? now.getDate() : daysInMonth(mk);
    const avg = total / Math.max(1, dayCount);
    const catsNow = byCategory(cur, cats);
    const catsPrev = new Map(byCategory(prev, cats).map(c => [c.id, c.total]));

    // unusual: an expense far above its own category's normal size
    const hist = expenses.filter(e => e.date >= window.DB.shiftMonth(mk, -2) + '-01' && e.date <= mk + '-31');
    const byCat = new Map();
    for (const e of hist) { const k = e.cat || 'other'; if (!byCat.has(k)) byCat.set(k, []); byCat.get(k).push(Number(e.amount) || 0); }
    const unusual = [];
    for (const e of cur) {
      const arr = byCat.get(e.cat || 'other') || [];
      if (arr.length < 3) continue;
      const med = median(arr);
      if (med > 0 && (Number(e.amount) || 0) > med * 2.5 && Number(e.amount) > 200) unusual.push({ e, med });
    }
    unusual.sort((a, b) => b.e.amount - a.e.amount);

    // weekday + no-spend days
    const week = [0, 0, 0, 0, 0, 0, 0];
    const days = new Set();
    for (const e of cur) {
      const d = new Date(e.date + 'T12:00:00');
      week[d.getDay()] += Number(e.amount) || 0;
      days.add(e.date);
    }
    const dayNames = window.I18N.getLang() === 'ar'
      ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let bestDay = -1, bestVal = 0;
    week.forEach((v, i) => { if (v > bestVal) { bestVal = v; bestDay = i; } });

    const biggest = cur.slice().sort((a, b) => b.amount - a.amount)[0] || null;
    const catName = c => window.I18N.getLang() === 'ar' ? c.ar : c.en;

    const lines = [];
    const pct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;

    if (total > 0) {
      lines.push({
        icon: '📊',
        text: t('insightTop') + ' ' + catName(catsNow[0].cat) + ' — ' + money(catsNow[0].total) +
          ' (' + Math.round((catsNow[0].total / total) * 100) + '% ' + t('ofTotal') + ').'
      });
    }
    if (pct !== null) {
      const up = pct >= 0;
      lines.push({
        icon: up ? '📈' : '📉',
        cls: up ? 'up' : 'down',
        text: (up ? t('insightUp') : t('insightDown')) + ' ' + Math.abs(pct) + '% ' + t('vsLast') +
          ' (' + money(prevTotal) + ' → ' + money(total) + ').'
      });
    } else if (total > 0) {
      lines.push({ icon: '🆕', text: t('needTwoMonths') });
    }
    if (curIn.length) {
      const net = inTotal - total;
      const up = net >= 0;
      const sign = up ? '+' : '-';
      lines.push({
        icon: up ? '🟢' : '🔻',
        cls: up ? 'down' : 'up',
        text: t('moneyIn') + ' ' + money(inTotal) + ' · ' + t('moneyOut') + ' ' + money(total) + ' · ' +
          t('netLabel') + ' ' + sign + money(Math.abs(net)) +
          (prevInTotal > 0 ? ' (' + t('vsLast') + ': ' + money(prevInTotal) + ' → ' + money(inTotal) + ')' : '') +
          (up ? ' — ' + (window.I18N.getLang() === 'ar' ? 'الشهر طلع زيادة' : 'the month ended up') :
                ' — ' + (window.I18N.getLang() === 'ar' ? 'الشهر طلع ناقص' : 'the month ended down')) + '.'
      });
    }
    if (cur.length) {
      lines.push({ icon: '🗓️', text: t('avgDay') + ': ' + money(avg) + ' · ' + cur.length + ' ' + t('foundLines') + '.' });
    }
    if (biggest) {
      lines.push({
        icon: '🔺',
        text: t('biggest') + ': ' + money(biggest.amount) + ' · ' + catName(window.DB.catById(cats, biggest.cat)) +
          (biggest.note ? ' · ' + biggest.note : '') + ' · ' + biggest.date + '.'
      });
    }
    for (const u of unusual.slice(0, 3)) {
      lines.push({
        icon: '⚠️',
        text: t('unusual') + ': ' + money(u.e.amount) + ' · ' + (u.e.note || catName(window.DB.catById(cats, u.e.cat))) +
          ' · ' + u.e.date + ' — ' + Math.round(u.e.amount / Math.max(1, u.med)) + '× ' +
          (window.I18N.getLang() === 'ar' ? 'المعتاد' : 'the usual') + '.'
      });
    }
    if (bestDay > -1) {
      lines.push({ icon: '📅', text: t('busiestDay') + ': ' + dayNames[bestDay] + ' (' + money(bestVal) + ').' });
    }
    if (isCurrent && total > 0) {
      lines.push({ icon: '🫱', text: t('noSpendDays') + ': ' + Math.max(0, dayCount - days.size) + ' / ' + dayCount + '.' });
    }
    if (budget > 0) {
      const left = budget - total;
      lines.push({
        icon: left >= 0 ? '🎯' : '🚨', cls: left >= 0 ? 'down' : 'up',
        text: left >= 0
          ? t('leftInBudget') + ': ' + money(left) + ' (' + money(total) + ' ' + t('budgetSpent') + ' ' + money(budget) + ').'
          : t('overBudget') + ' ' + money(-left) + '.'
      });
    }

    return { total, prevTotal, inTotal, prevInTotal, hasIn: curIn.length > 0, avg, count: cur.length, cats: catsNow, catsPrev, biggest, unusual, lines, pct, bestDay, bestVal };
  }

  window.Insights = { build, byCategory, monthOf, sum, money, fmt };
})();

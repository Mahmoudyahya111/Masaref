/* Masareef — the planner: a budget for the month, and what his own daily rate leaves him.
   READ-ONLY on his records. The only things this file writes are its own settings keys
   (planMonthly, planIncome, planCats). It never adds, edits, re-dates or deletes an entry. */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const $ = s => document.querySelector(s);
  const esc = s => window.UI.esc(s);
  const money = n => window.UI.money(n);
  const catName = c => window.UI.catName(c);

  const todayStr = () => window.DB.todayStr();
  function dparse(ds) { const a = (ds || '').split('-').map(Number); return new Date(a[0], (a[1] || 1) - 1, a[2] || 1); }
  function dfmt(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dadd(ds, n) { const d = dparse(ds); d.setDate(d.getDate() + n); return dfmt(d); }
  function ddiff(a, b) { return Math.round((dparse(b) - dparse(a)) / 86400000); }
  /* The budget period he set for the daily budget is the period everything is worked out over -
     not a calendar month. Same defaults as the daily budget card: today, thirty days. */
  function periodOf() {
    const st = window.UI.state;
    const start = st.budgetStart || todayStr();
    const end = st.budgetEnd || dadd(start, 29);
    return { start, end, days: Math.max(1, ddiff(start, end) + 1) };
  }

  /* ---------- settings (his to set; nothing here touches an entry) ---------- */
  async function settings() {
    return {
      monthly: Number(await window.DB.get('planMonthly', 0)) || 0,
      income: Number(await window.DB.get('planIncome', 0)) || 0,
      cats: (await window.DB.get('planCats', {})) || {},
      rhythm: (await window.DB.get('planRhythm', {})) || {},
      fixed: (await window.DB.get('planFixed', [])) || [],
      incomeCcy: '', incomeAmount: 0, incomeRate: 0, incomeRateSrc: '', incomeRateAt: '',
      salary: (await window.DB.get('planSalary', {})) || {}
    };
  }
  async function saveSettings(s) {
    if (s.monthly !== undefined) await window.DB.set('planMonthly', Number(s.monthly) || 0);
    if (s.income !== undefined) await window.DB.set('planIncome', Number(s.income) || 0);
    if (s.cats !== undefined) await window.DB.set('planCats', s.cats || {});
    if (s.rhythm !== undefined) await window.DB.set('planRhythm', s.rhythm || {});
    if (s.fixed !== undefined) await window.DB.set('planFixed', s.fixed || []);
    if (s.salary !== undefined) await window.DB.set('planSalary', s.salary || {});
  }

  /* Same classification the rest of the app uses: a transfer between his own pots is not spending. */
  function isOut(e) { const d = e.dir || 'out'; return d !== 'in' && d !== 'move' && (e.cat || '') !== 'transfer'; }
  function isIn(e) { return (e.dir || 'out') === 'in'; }
  const sum = a => a.reduce((x, e) => x + (Number(e.amount) || 0), 0);

  /* ---------- refunds ----------
     A refund is its own Received entry that names the expense it refunds (and how much of it).
     The expense's cost falls by that amount; the refund never counts as income and never enters the period
     total. Nothing is deleted or rewritten - only the arithmetic of the expense it points at changes. */
  function isRefund(e) {
    return !!e && ((e.dir || 'out') === 'in') && (e.cat === 'refund' || !!e.refundOf);
  }
  function refundSums(list) {
    const m = {};
    for (const e of (list || [])) {
      if (!isRefund(e) || !e.refundOf) continue;
      const v = Number(e.refundAmount != null ? e.refundAmount : e.amount) || 0;
      m[e.refundOf] = (m[e.refundOf] || 0) + v;
    }
    return m;
  }
  /* the list with each expense's cost reduced by what was refunded, so every sum in the app is the net cost */
  function netExpenses(list) {
    const m = refundSums(list);
    return (list || []).map(e => {
      const back = m[e.id];
      if (!back) return e;
      const net = Math.max(0, Math.round(((Number(e.amount) || 0) - back) * 100) / 100);
      return Object.assign({}, e, { amount: net, refundedBack: back, refundedFull: net <= 0.005 });
    });
  }
  /* ---------- the daily rhythm: which categories count as day-to-day spending ----------
     A category outside the rhythm still counts once in the period total; it is only left out of the daily
     figure and of the saving worked out from that figure.

     The default is his own declaration, never a name list: a category that carries one of his monthly
     commitments is a fixed monthly cost he already planned, so it starts outside the rhythm. It only moves
     when he adds or removes a commitment, so his daily figure never drifts on its own.
     His own switch always wins and is remembered per category (planRhythm). */
  let rhythmOutMemo = null, rhythmOutKey = '';
  function rhythmDefaultOut() {
    const st = window.UI.state || {};
    const fixed = (((st.plan || {}).fixed) || []).filter(f => f && f.monthly);
    const cats = st.cats || [];
    const key = fixed.map(f => (f.id || '') + '|' + (f.name || '')).join(',') + '#' + cats.map(c => c.id + ':' + c.en).join(',');
    if (rhythmOutMemo && rhythmOutKey === key) return rhythmOutMemo;
    const out = new Set();
    for (const f of fixed) for (const id of catIdsFor(f)) out.add(id);
    rhythmOutMemo = out; rhythmOutKey = key;
    return out;
  }
  /* where a category's state comes from: him, or the rule above, or plain default */
  function rhythmWhy(catId) {
    const r = (window.UI.state.plan && window.UI.state.plan.rhythm) || {};
    if (r[catId] === false || r[catId] === true) return 'you';
    return rhythmDefaultOut().has(catId) ? 'commitment' : 'default';
  }
  /* a one-time payment is never in the daily rhythm, whatever its category says */
  function inRhythm(e) {
    if (!e) return true;
    if (e.once) return false;
    const id = e.cat || 'other';
    const r = (window.UI.state.plan && window.UI.state.plan.rhythm) || {};
    if (r[id] === false) return false;
    if (r[id] === true) return true;
    return !rhythmDefaultOut().has(id);
  }

  function byCat(outs, cats) {
    const m = new Map();
    for (const e of outs) m.set(e.cat || 'other', (m.get(e.cat || 'other') || 0) + (Number(e.amount) || 0));
    return [...m.entries()].map(([id, total]) => ({ id, total, cat: window.DB.catById(cats, id) })).sort((a, b) => b.total - a.total);
  }
  /* ---------- the arithmetic ---------- */
  function compute(expensesRaw, cats, per, plan) {
    const expenses = netExpenses(expensesRaw);
    const td = todayStr();
    const start = per.start, end = per.end, days = Math.max(1, per.days);
    const notStarted = td < start;
    const ended = td > end;
    const isNow = !notStarted && !ended;
    const elapsed = notStarted ? 0 : (ended ? days : ddiff(start, td) + 1);
    const daysLeft = Math.max(0, days - elapsed);
    const upto = td < end ? td : end;                    // a future-dated entry is not spending yet
    const inRange = (e, a, b) => (e.date || '') >= a && (e.date || '') <= b;
    const outsAll = expenses.filter(e => isOut(e) && inRange(e, start, end));   // whole period, for matching
    /* a commitment paid by a transfer between his own pots still left his account: it counts as paid for
       the commitment, and being a transfer it never enters the daily rate or the spending totals */
    const pool = expenses.filter(e => !isIn(e) && inRange(e, start, end));
    const outs = outsAll.filter(e => (e.date || '') <= upto);
    const ins = expenses.filter(e => isIn(e) && !isRefund(e) && inRange(e, start, upto));
    /* refunds that name no expense: kept out of income, and flagged so he can attach them later */
    const refundsAll = expensesRaw.filter(isRefund);
    const refundsUnmatched = refundsAll.filter(e => !e.refundOf);
    const spent = sum(outs), incomeIn = sum(ins);
    /* a payment matched to a fixed commitment is a monthly cost, already counted once as a commitment:
       it must not enter the daily rate and must not be projected forward */
    const fixedList = Array.isArray(plan.fixed) ? plan.fixed : [];
    const matchedIds = new Set();
    for (const f of fixedList) {
      if (!(f && (f.monthly || f.mk === start.slice(0, 7)))) continue;
      const st = paidState(f, { outsAll: pool, start, fixed: fixedList });
      (st.linked || (st.entry ? [st.entry] : [])).forEach(e => matchedIds.add(e.id));
    }
    /* one-time payments, as he asked for them (26 Dec): the amount is divided evenly over the period's days,
       and that share is part of his observed daily rate - 1,000 over 39 days costs 25.64 a day, every day,
       including the days before he bought it, so the day of purchase is not punished. The projection is the
       rate over the WHOLE period, which makes the payment land exactly once: not once in the rate and again
       in the projection. */
    /* one-time money that is also a commitment payment is counted once as that commitment, so it is not
       one-time money here either: one definition, used by the card and by this planner alike */
    const onceOuts = outs.filter(e => e.once && !matchedIds.has(e.id));
    const onceSpent = onceOuts.reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const onceShare = days > 0 ? onceSpent / days : 0;
    const varOuts = outs.filter(e => !matchedIds.has(e.id) && inRhythm(e));
    const rhythmSpent = outs.filter(e => !inRhythm(e)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const rhythmOnly = Math.max(0, rhythmSpent - onceSpent);   // rhythm spending that is not one-time money
    const varSpent = sum(varOuts);
    const rateVar = elapsed > 0 ? varSpent / elapsed : 0;
    const rate = rateVar + onceShare;                          // his own rate, with the payment's daily share in it
    /* do not extrapolate from a period too young to have a rate, or from one lump that dominates it */
    const biggest = varOuts.slice().sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0] || null;
    const lumpShare = (biggest && varSpent > 0) ? (Number(biggest.amount) || 0) / varSpent : 0;
    const tooYoung = isNow && elapsed < 7;
    const tooLumpy = isNow && lumpShare >= 0.3;
    /* a short window is a caveat, not a reason to hide the number he asked for. We withhold only when a single
       payment dominates the spending (a rate would be fiction) - and, separately, when there is no income at all. */
    /* never hide the figure: the caveat travels with it instead (v94) */
    const canProject = !ended && !notStarted && varSpent > 0;
    /* single-counted by construction: the rhythm money that is not one-time, plus his rate over the period */
    const projected = canProject ? rhythmOnly + rate * days : spent;
    /* what he records is the truth: a salary entry in the period is the income the projection uses.
       If none is inside it, the salary received just before it funds it - the most recent one, and only
       when it falls inside the previous period of the same length, so one salary can never fund two. */
    let carry = null;
    if (!ins.length) {
      const prevStart = dadd(start, -days);
      const cands = expenses.filter(e => isIn(e) && (e.date || '') < start && (e.date || '') >= prevStart)
        .sort((a, b) => (a.date < b.date ? 1 : -1));
      /* a salary first, so a freelance payment does not stand in for the salary that funds the period */
      carry = cands.find(e => (e.cat || '') === 'salary') || cands[0] || null;
    }
    const income = ins.length ? incomeIn : (carry ? (Number(carry.amount) || 0) : (Number(plan.income) || 0));
    const incomeSrc = ins.length ? 'recorded' : (carry ? 'carry' : (Number(plan.income) > 0 ? 'set' : 'none'));
    /* when no income is found, say what the nearest income entry actually is - that is the difference between
       "you recorded nothing" and "your entry is one day outside the period" */
    let nearIncome = null;
    if (!ins.length) {
      const anyIn = expenses.filter(isIn).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
      nearIncome = anyIn[0] || null;
    }
    const incomeFrom = carry ? carry.date : '';
    const recordedNotAdded = 0;
    const budget = plan.monthly || 0;
    const savings = (income > 0 && canProject) ? income - projected : null;
    /* the same projection with the one big payment left out, so he can see which he believes */
    const varNoLump = biggest ? Math.max(0, varSpent - (Number(biggest.amount) || 0)) : varSpent;
    const rateNoLump = (elapsed > 0 ? varNoLump / elapsed : 0) + onceShare;
    const projectedNoLump = canProject ? rhythmOnly + rateNoLump * days : spent;
    const savingsNoLump = (income > 0 && canProject) ? income - projectedNoLump : null;
    const savingsAtBudget = (income > 0 && budget > 0) ? income - budget : null;
    const enough = spent > 0 && outs.length >= 5 && elapsed >= 5;
    const catRows = byCat(outs, cats);
    const fixed = Array.isArray(plan.fixed) ? plan.fixed : [];
    const fixedMonthly = fixed.filter(f => f && f.monthly).reduce((a, f) => a + (Number(f.amount) || 0), 0);
    const fixedThisMonth = fixed.filter(f => f && (f.monthly || f.mk === start.slice(0, 7))).reduce((a, f) => a + (Number(f.amount) || 0), 0);
    /* the paid commitments are already inside the projection (their entries are in `spent`), so only the
       remainder still to be paid may be taken off income - otherwise his payment is counted twice */
    const paidFixed = outsAll.filter(e => matchedIds.has(e.id) && (e.date || '') <= upto).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const unpaidFixed = Math.max(0, Math.round((fixedThisMonth - paidFixed) * 100) / 100);
    /* the period before this one, of the same length - not last calendar month */
    const prevEnd = dadd(start, -1), prevStart = dadd(prevEnd, -(days - 1));
    const lastSpent = expenses.filter(e => isOut(e) && inRange(e, prevStart, prevEnd)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    return {
      start, end, days, notStarted, ended, isNow, elapsed, daysLeft, spent, incomeIn, income, incomeSrc, nearIncome, budget,
      rate, projected, savings, savingsNoLump, projectedNoLump, rateNoLump, savingsAtBudget, enough, cats: catRows, top: catRows[0] || null, count: outs.length,
      refundsUnmatched, refundsUnmatchedSum: sum(refundsUnmatched), fixed, fixedMonthly, fixedThisMonth, lastSpent, prevStart, prevEnd, outsAll, pool, varSpent, rhythmSpent, matchedIds, rate, matchedCount: matchedIds.size,
      biggest, lumpShare, tooYoung, tooLumpy, canProject, onceSpent, onceCount: onceOuts.length, onceShare, rateVar,
      canSpend: income > 0 ? income - fixedThisMonth : null,
      savingAtLast: (income > 0 && lastSpent > 0) ? income - lastSpent : null,
      savingNet: (income > 0 && canProject ? income - projected - unpaidFixed : null), paidFixed, unpaidFixed, recordedNotAdded, incomeFrom
    };
  }

  /* a cap suggestion from the same category in the three periods before this one */
  function suggestion(expenses, catId, per) {
    const seen = [];
    let end = dadd(per.start, -1);
    for (let i = 0; i < 3; i++) {
      const start = dadd(end, -(per.days - 1));
      const s = expenses.filter(e => isOut(e) && (e.cat || 'other') === catId && (e.date || '') >= start && (e.date || '') <= end)
        .reduce((a, e) => a + (Number(e.amount) || 0), 0);
      if (s > 0) seen.push(s);
      end = dadd(start, -1);
    }
    if (!seen.length) return null;
    return Math.round(seen.reduce((a, b) => a + b, 0) / seen.length);
  }

  /* ---------- the card on Home ---------- */
  function homeCard() {
    const st = window.UI.state;
    if (!st.plan) return '';
    const r = compute(st.expenses, st.cats, periodOf(), st.plan);
    let body = '';
    if (r.budget > 0) {
      const left = r.budget - r.spent;
      const pct = Math.min(100, Math.round((r.spent / r.budget) * 100));
      body += '<div class="planBig"><b>' + money(r.spent) + '</b><span>' + t('plSpentOf') + ' ' + money(r.budget) + '</span></div>' +
        '<div class="track planTrack"><div class="fill" style="width:' + Math.max(2, pct) + '%;background:' +
        (left < 0 ? 'var(--danger)' : 'var(--accent)') + '"></div></div>' +
        '<div class="planRow"><span>' + (left >= 0 ? t('plLeftToSpend') : t('plOverBy')) + '</span>' +
        '<b class="' + (left >= 0 ? '' : 'up') + '">' + money(Math.abs(left)) + '</b></div>' +
        (r.isNow && r.daysLeft > 0 && left > 0
          ? '<div class="accNote">' + money(left / r.daysLeft) + ' ' + t('plPerDay') + ' · ' + r.daysLeft + ' ' + t('plDaysLeft') + '</div>' : '');
    } else {
      body += '<div class="accNote">' + t('plNoBudget') + '</div>';
    }
    if (r.spent > 0) {
      if (r.savings !== null && r.enough) {
        body += '<div class="planSave">💰 ' + t('plSaved') + ' <b>' + money(r.savingNet) + '</b> ' + t('plSavedPct') + ' ' + money(r.income) + '</div>';
      } else if (r.incomeSrc === 'none') {
        body += '<div class="accNote">' + t('plIncomeNone') + '</div>';
      } else if (!r.enough) {
        body += '<div class="accNote">' + t('plThin') + '</div>';
      }
    }
    return '<div class="card planCard"><div class="planHead"><h3>' + t('plTitle') + '</h3>' +
      '<button class="linkbtn" data-plan="open">' + t('plOpen') + ' ›</button></div>' + body + '</div>';
  }

  /* ---------- the line inside his daily budget card ----------
     The daily budget is the card he reads every day, so the saving figure lives there too:
     what he spent a day so far this month, where that ends up, and what is left over. */
  function dailySavingHtml() {
    const st = window.UI.state;
    if (!st.plan) return '';
    const r = compute(st.expenses, st.cats, periodOf(), st.plan);
    const row = (label, value) => '<div class="budRow"><div class="budLabel">' + label + '</div><div class="budVal">' + value + '</div></div>';

    if (!r.isNow && !r.isPast) return '';
    if (!r.spent) return '<div class="accNote">' + t('plNothingYet') + '</div>';

    if (r.incomeSrc === 'none') {
      return row(t('plSaveNow'), '<span class="budEmpty">' + t('plNoIncomeShort') + '</span>') +
        '<div class="accNote">' + t('plIncomeNone') +
        (r.nearIncome ? ' ' + t('plIncomeNearest').replace('{x}', money(r.nearIncome.amount)).replace('{d}', r.nearIncome.date) : '') + '</div>';
    }
    if (r.savings === null && r.isNow) {
      /* the only case with no figure at all is a period with no day-to-day spending to rate */
      return row(t('plSaveNow'), '<span class="budEmpty">' + t('plTooLittleShort') + '</span>') +
        '<div class="accNote">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    }
    if (!r.enough) {
      return row(t('plSaveNow'), '<span class="budEmpty">' + t('plTooLittleShort') + '</span>') +
        '<div class="accNote">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    }
    const save = r.isPast ? (r.income - r.spent - r.unpaidFixed) : r.savingNet;
    const sign = save >= 0 ? '' : '-';
    return row(t('plSaveNow'),
        '<b class="nw ' + (save >= 0 ? 'down' : 'up') + '">' + sign + money(Math.abs(save)) + '</b>' +
        ' <span class="budOf">' + t('plSavedPct') + ' ' + money(r.income) + '</span>') +
      '<div class="accNote">' + t('plPaceRateLead') + ' ' + money(r.rateVar) + ' ' + t('plPerDayIs') + ' (' + money(r.varSpent) + ' ' +
        t('plInWord') + ' ' + r.elapsed + ' ' + t('plDaysWord') + ')' +
        (r.onceSpent > 0 ? ' + ' + money(r.onceShare) + ' ' + t('plPerDayOfOnce') + ' = ' + money(r.rate) + ' ' + t('plPerDayIs') : '') +
        (r.isNow && r.daysLeft > 0 ? ' · ' + r.daysLeft + ' ' + t('plDaysWord') + ' ' + t('plRestLine') + ' → ' + t('plProjected') + ' ' + money(r.projected) : '') +
        (r.unpaidFixed > 0 && r.savings !== null ? ' · ' + t('plBeforeUnpaid') + ' ' + money(r.savings) : '') +
        (r.unpaidFixed > 0 ? ' · ' + t('plMinusUnpaid') + ' ' + money(r.unpaidFixed) : '') +
        (r.onceSpent > 0 ? ' · ' + t(r.onceCount === 1 ? 'plOnceOffOne' : 'plOnceOff').replace('{x}', money(r.onceSpent)).replace('{n}', r.onceCount) : '') +
        (r.isPast ? ' · ' + t('plPastShort') : '') + '</div>' +
        (youngCaveat(r) ? '<div class="accNote">' + youngCaveat(r) + '</div>' : '') +
        '<div class="accNote">' + caveatText(r) + '</div>' +
        (noLumpLine(r) ? '<div class="accNote">' + noLumpLine(r) + '</div>' : '');
  }

  /* ---------- the responsibilities he types in, and the subtraction ---------- */
  function tag(txt, kind) { return txt ? '<span class="planTag ' + kind + '">' + txt + '</span>' : ''; }

  function respCard(r) {
    const items = r.fixed;
    let html = '<div class="card"><h3>' + t('plRespTitle') + '</h3>' +
      '<div class="progress" style="text-align:start">' + t('plRespHint') + '</div>';
    if (!items.length) html += '<div class="accNote">' + t('plRespEmpty') + '</div>';
    for (const f of items) {
      html += '<div class="planResp"><div class="planRespMain"><b>' + esc(f.name || t('plRespName')) + '</b>' +
        '<small>' + money(f.amount) + (f.monthly ? ' · ' + t('plRespPerMonth') : '') + '</small></div>' +
        '<button class="linkbtn planToggle ' + (f.monthly ? 'on' : '') + '" data-fmonthly="' + esc(f.id) + '">' +
        (f.monthly ? '✓ ' : '') + t('plRespMonthly') + '</button>' +
        '<button class="linkbtn planDel" data-fdel="' + esc(f.id) + '" aria-label="' + t('plRespRemove') + '">✕</button>' +
        paidLine(f, r) + '</div>';
    }
    html += '<div class="planAdd"><input id="plFName" class="inp" placeholder="' + t('plRespName') + '">' +
      '<input id="plFAmt" class="inp" inputmode="decimal" placeholder="' + t('plRespAmount') + '">' +
      '<button class="btn sm" id="plFAdd">' + t('plRespAdd') + '</button></div>' +
      '<div class="accNote">' + t('plPendingNote') + '</div>' +
      '<label class="planCheck"><input type="checkbox" id="plFMonthly" checked> ' + t('plRespMonthly') + '</label>' +
      '</div>';
    return html;
  }

  /* ---------- has this commitment been paid, according to his own entries ----------
     The commitment's own words against the entry's words; the amount only breaks a tie it did not create.
     When nothing clearly matches he picks the entry once, and the pick is remembered for that month. */
  function linkedIds(item, mk) {
    const v = (item.picked || {})[mk];
    if (!v) return [];
    return Array.isArray(v) ? v.slice() : [v];
  }

  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '')   // Arabic diacritics
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }

  /* his commitments are his own categories: an entry filed under "Gam3eya" is a gam3eya payment,
     whatever its description says. This is the first test, before any guessing. */
  /* how far apart two short names are, counting a swapped pair as one slip - "Feul" against "Fuel" */
  function editDist(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m || !n) return Math.max(m, n);
    const d = [];
    for (let i = 0; i <= m; i++) d.push([i]);
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function catIdsFor(item) {
    if (item && item.fromEntry) return [];          // born from one entry: that entry is its payment, not its category
    const want = norm(item.name);
    if (!want) return [];
    const cats = window.UI.state.cats || [];
    const exact = cats.filter(c => norm(c.en) === want || norm(c.ar) === want || norm(c.id) === want).map(c => c.id);
    if (exact.length) return exact;
    /* his own spelling may differ by a letter ("Feul" / "Fuel"): accept that only when exactly one category
       is that close, so a guess can never pick between two */
    if (want.length < 4) return [];
    const close = cats.filter(c => {
      const en = norm(c.en), ar = norm(c.ar);
      return (en && editDist(en, want) <= 1) || (ar && editDist(ar, want) <= 1);
    }).map(c => c.id);
    return close.length === 1 ? close : [];
  }
  /* the entry lists he opened stay open while he ticks several entries */
  const openPicks = new Set();
  function excludedIds(item, mk) {
    const v = (item.excluded || {})[mk];
    return Array.isArray(v) ? v.slice() : (v ? [v] : []);
  }
  function byCategory(item, r) {
    const ids = catIdsFor(item);
    if (!ids.length) return [];
    const out = new Set(excludedIds(item, r.start.slice(0, 7)));
    return r.outsAll.filter(e => ids.indexOf(e.cat) > -1 && !out.has(e.id));
  }
  /* nothing in the category inside this period: was it paid just before the period started?
     that is a different fact from "not paid", and saying which one it is saves him wondering. */
  function beforePeriod(item, start) {
    const ids = catIdsFor(item);
    if (!ids.length) return null;
    const from = dadd(start, -60), to = dadd(start, -1);
    const rows = (window.UI.state.expenses || []).filter(e => isOut(e) && (e.date || '') >= from && (e.date || '') <= to && ids.indexOf(e.cat) > -1);
    if (!rows.length) return null;
    return rows.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  }

  function paidState(item, r) {
    const mk = r.start.slice(0, 7);
    const amount = Number(item.amount) || 0;
    const catHits = byCategory(item, r);
    const picked = linkedIds(item, mk).map(id => r.outsAll.find(x => x.id === id)).filter(Boolean);
    const seen = new Set(catHits.map(e => e.id));
    const linked = catHits.concat(picked.filter(e => !seen.has(e.id)));
    if (linked.length) {
      const paidSum = linked.reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const remaining = Math.max(0, Math.round((amount - paidSum) * 100) / 100);
      const last = linked.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
      return { state: remaining <= 0.5 ? 'paid' : 'partial', linked, paidSum, remaining: Math.max(0, remaining), last,
        excess: Math.max(0, Math.round((paidSum - amount) * 100) / 100), byCat: catHits.length > 0 };
    }

    /* nothing linked yet: suggest, never decide */
    const key = String(item.matchKey || item.name || '').trim().toLowerCase();
    const words = key.split(/\s+/).filter(w => w.length > 2);
    const taken = new Set();
    for (const f of (Array.isArray(r.fixed) ? r.fixed : [])) {
      if (!f || f.id === item.id) continue;
      linkedIds(f, mk).forEach(id => taken.add(id));
    }
    const free = r.outsAll.filter(e => !taken.has(e.id));
    if (key) {
      const named = free.filter(e => {
        const n = String(e.note || '').toLowerCase();
        return n && (n.indexOf(key) > -1 || words.some(w => n.indexOf(w) > -1));
      });
      if (named.length === 1) return { state: 'paid', linked: named, paidSum: Number(named[0].amount) || 0, remaining: Math.max(0, amount - (Number(named[0].amount) || 0)), last: named[0] };
      if (named.length > 1) return { state: 'ambiguous', options: named, paidSum: 0, remaining: amount };
    }
    const exact = free.filter(e => Math.abs((Number(e.amount) || 0) - amount) < 0.5);
    if (exact.length === 1) return { state: 'suggest', entry: exact[0], paidSum: 0, remaining: amount };
    return { state: 'pending', paidSum: 0, remaining: amount };
  }

  /* every entry of the period he could point at, closest in amount first, then newest */
  function candidates(item, r) {
    const amount = Number(item.amount) || 0;
    return r.outsAll.slice().sort((a, b) => {
      const da = Math.abs((Number(a.amount) || 0) - amount), db = Math.abs((Number(b.amount) || 0) - amount);
      if (Math.abs(da - db) > 0.5) return da - db;
      return (a.date < b.date ? 1 : -1);
    });
  }

  function paidLine(item, r) {
    const st = paidState(item, r);
    let html = '';
    if (st.state === 'paid') {
      html = '<div class="planPaid ok">' + t('plPaidOn') + ' ' + (st.last ? st.last.date : '') + ' · ' + money(st.paidSum) +
        (st.excess > 0 ? ' · ' + money(st.excess) + ' ' + t('plMoreThanCommitment') : '') + '</div>';
    } else if (st.state === 'partial') {
      html = '<div class="planPaid amb">' + t('plPartPaid') + ' ' + money(st.paidSum) + ' ' + t('ofWord') + ' ' + money(item.amount) +
        ' · ' + money(st.remaining) + ' ' + t('plStillLeft') + (st.last ? ' · ' + t('plLastPaid') + ' ' + st.last.date : '') + '</div>';
    } else if (st.state === 'suggest') {
      html = '<div class="planPaid amb">' + t('plIsThisIt') + ' ' + esc(st.entry.note || '') + ' · ' + money(st.entry.amount) + ' · ' + st.entry.date + '</div>' +
        '<button class="linkbtn planAccept" data-accept-for="' + esc(item.id) + '" data-accept-entry="' + esc(st.entry.id) + '">' + t('plYesThisOne') + '</button>';
    } else if (st.state === 'ambiguous') {
      html = '<div class="planPaid amb">' + t('plAmbiguous') + ' ' + st.options.length + '</div>';
    } else {
      const before = beforePeriod(item, r.start);
      html = '<div class="planPaid pend">' + t('plPending') + '</div>' +
        (before ? '<div class="accNote">' + t('plBeforePeriod').replace('{x}', money(before.amount)).replace('{d}', before.date) + '</div>' : '');
    }
    /* one quiet line per commitment. The list is there when he asks for it and never before: an entry list
       shouting under every row is what made the screen hard to read, and a matched row already has its answer. */
    {
      const opts = candidates(item, r);
      /* every row says what it is: the amount, the date, the category it is filed under, and his comment when
         he wrote one. A row with only an amount is useless exactly when he left no comment. */
      const catNameOf = e => {
        if (!e.cat) return t('plNoCat');
        const c = window.DB.catById(window.UI.state.cats, e.cat);
        return (c && c.id !== 'other') || (c && e.cat === 'other') ? window.UI.catName(c) : t('plNoCat');
      };
      const onIds = new Set((st.linked || []).map(e => e.id));
      const catSet = new Set(catIdsFor(item));
      html += '<details class="planPickWrap" data-pick-wrap="' + esc(item.id) + '"' + (openPicks.has(item.id) ? ' open' : '') + '>' +
        '<summary>' + (st.state === 'paid' || st.state === 'partial' ? t('plPickOther') : t('plChooseEntry')) + '</summary>' +
        '<div class="planPickList">' + opts.map(e =>
          '<button class="planPickRow' + (onIds.has(e.id) ? ' on' : '') + '" data-pick-for="' + esc(item.id) + '" data-pick-entry="' + esc(e.id) + '" data-pick-cat="' + (catSet.has(e.cat) ? '1' : '') + '">' +
            '<b class="nw">' + (onIds.has(e.id) ? '<span class="pk">✓</span>' : '') + money(e.amount) + '</b><span class="pd">' + esc(e.date) + '</span>' +
            '<span class="pm"><span class="pc">' + esc(catNameOf(e)) + '</span>' +
            (String(e.note || '').trim() ? '<span class="pn">' + esc(String(e.note).trim()) + '</span>' : '') +
            '<span class="po' + (e.once ? ' on' : '') + '" data-once-entry="' + esc(e.id) + '">' + t('plOnceShort') + '</span>' +
            '</span></button>').join('') +
        '</div></details>';
    }
    return html;
  }

  /* what is committed but has no entry yet: owed, and said plainly so it is never silently set aside */
  function pendingTotal(r) {
    let owed = 0, n = 0;
    for (const f of r.fixed) {
      if (!(f.monthly || f.mk === r.start.slice(0, 7))) continue;
      const stf = paidState(f, r);
      if (stf.state === 'paid') continue;
      owed += Number(stf.remaining) || 0; n++;
    }
    return { owed, n };
  }

  /* what to say instead of a projection: the facts, and why a rate would mislead */
  /* what a payment is called when he wrote no comment: its category, never an empty gap */
  function labelOf(e) {
    if (!e) return '';
    const note = String(e.note || '').trim();
    if (note) return note;
    const c = window.DB.catById(window.UI.state.cats || [], e.cat);
    return c ? window.UI.catName(c) : '';
  }

  /* the facts behind a withheld figure, each one only when it is true */
  function guardText(r) {
    const parts = [];
    parts.push(t('plGuardSpent') + ' ' + money(r.varSpent) + ' ' + t('plInWord') + ' ' + r.elapsed + ' ' + t('plDaysWord'));
    if (r.matchedCount) parts.push(t('plGuardOut') + ' ' + money(Math.max(0, r.spent - r.varSpent - (r.rhythmSpent || 0))));
    if (r.biggest) parts.push(t('plGuardBiggest') + ' ' + money(r.biggest.amount) + ' · ' + labelOf(r.biggest) + ' · ' + r.biggest.date);
    if (r.income <= 0) parts.push(t('plWhyNoIncome'));
    if (r.tooLumpy) parts.push(t('plWhyLumpy').replace('{p}', Math.round(r.lumpShare * 100)));
    if (r.tooYoung) parts.push(t('plWhyYoung').replace('{d}', r.elapsed).replace('{n}', r.days));
    return parts.join(' · ');
  }

  /* shown with the figure when the only caveat is a young period */
  function youngCaveat(r) {
    return r.tooYoung ? t('plYoungCaveat').replace('{d}', r.elapsed).replace('{n}', r.days) : '';
  }

  /* the warning that travels with the number, always, instead of hiding the number */
  function caveatText(r) {
    const parts = [];
    parts.push(t('plCaveatRate').replace('{d}', r.elapsed).replace('{n}', r.days).replace('{y}', money(r.rate)));
    if (r.tooLumpy && r.biggest) {
      parts.push(t('plCaveatLump').replace('{x}', money(r.biggest.amount)).replace('{p}', Math.round(r.lumpShare * 100)));
    }
    return parts.join(' · ');
  }
  function noLumpLine(r) {
    if (!r.tooLumpy || r.savingsNoLump === null) return '';
    return t('plNoLumpLine').replace('{x}', money(r.biggest ? r.biggest.amount : 0)).replace('{y}', money(r.savingsNoLump));
  }

  function ledgerCard(r) {
    const money2 = n => (n == null ? '<span class="budEmpty">' + t('plNotSet') + '</span>' : money(n));
    let html = '<div class="card"><h3>' + t('plLedgerTitle') + '</h3>';
    const line = (label, value, tagHtml, cls) => '<div class="planStep planLedger"><span>' + label + ' ' + (tagHtml || '') + '</span>' +
      '<b class="' + (cls || '') + '">' + value + '</b></div>';

    const incLabel = r.incomeSrc === 'set' ? t('plLdIncomeSet')
      : (r.incomeSrc === 'carry' ? t('plLdIncomeCarry') + ' ' + r.incomeFrom : t('plLdIncome'));
    html += line(incLabel, r.income > 0 ? money(r.income) : '<span class="budEmpty">' + t('plNotSet') + '</span>',
      tag(r.incomeSrc === 'recorded' || r.incomeSrc === 'carry' ? t('plTagRecords') : (r.incomeSrc === 'set' ? t('plTagTyped') : ''), r.incomeSrc === 'set' ? 'typed' : 'rec'));
    if (r.recordedNotAdded > 0) html += '<div class="accNote">' + t('plRecordedNotAdded') + ' (' + money(r.recordedNotAdded) + ')</div>';
    html += line(t('plLdFixed'), money(r.fixedThisMonth), r.fixedThisMonth ? tag(t('plTagTyped'), 'typed') : '', '');
    html += line(t('plLdCanSpend'), money2(r.canSpend), '', 'down');
    if (r.lastSpent > 0) {
      html += line(t('plLdLast'), money(r.lastSpent), tag(t('plTagRecords'), 'rec'), '');
      html += line(t('plLdSaving'), money2(r.savingAtLast), '', r.savingAtLast != null && r.savingAtLast < 0 ? 'up' : 'down');
    } else {
      html += '<div class="accNote">' + t('plLdNoLast') + '</div>';
    }
    if (r.savings !== null && r.enough && r.isNow) {
      html += line(t('plLdPace'), money(r.savingNet), '', r.savingNet < 0 ? 'up' : 'down');
    } else if (r.isNow && !r.canProject && r.spent > 0) {
      html += '<div class="accNote">' + guardText(r) + '</div>';
    }
    const pend = pendingTotal(r);
    if (pend.owed > 0) html += '<div class="accNote">' + t('plOwed') + ' ' + money(pend.owed) + ' (' + pend.n + ') · ' + t('plOwedNote') + '</div>';
    if (r.refundsUnmatched && r.refundsUnmatched.length) html += '<div class="accNote">' + t('plRefundUnmatched') + ' ' + money(r.refundsUnmatchedSum) + ' (' + r.refundsUnmatched.length + ') · ' + t('plRefundUnmatchedNote') + '</div>';
    if (r.incomeSrc === 'none') html += '<div class="accNote">' + t('plIncomeNone') +
      (r.nearIncome ? ' ' + t('plIncomeNearest').replace('{x}', money(r.nearIncome.amount)).replace('{d}', r.nearIncome.date) : '') + '</div>';
    html += '<div class="accNote">' + t('plLdNote') + '</div></div>';
    return html;
  }

  /* ---------- his salary, typed in the currency he is paid in ---------- */
  const FX_URL = 'https://open.er-api.com/v6/latest/USD';
  const FX_SRC = 'open.er-api.com';
  let fx = { rate: 0, at: '', src: '', err: '', busy: false, amt: 0, ccy: 'USD' };

  async function fetchRate() {
    fx.busy = true;
    try {
      const r = await fetch(FX_URL, { cache: 'no-store' });
      if (!r.ok) throw new Error('http ' + r.status);
      const j = await r.json();
      const rate = j && j.rates ? Number(j.rates.EGP) : 0;
      if (!rate || !isFinite(rate)) throw new Error('no EGP rate in the answer');
      fx = { rate, at: (j.time_last_update_utc || '').slice(0, 16), src: FX_SRC, err: '', busy: false };
    } catch (e) {
      // never invent a rate and never fall back to a remembered one
      fx = { rate: 0, at: '', src: '', err: (e && e.message) || 'unreachable', busy: false };
    }
    return fx;
  }

  function incomeCard(r) {
    const amt = Number(fx.amt || 0);
    const ccy = fx.ccy || 'USD';
    const draftRate = Number(fx.rate || 0);
    let html = '<div class="card"><h3>' + t('plIncomeTitle') + '</h3>' +
      '<div class="progress" style="text-align:start">' + t('plIncomeHint') + '</div>' +
      '<div class="planAdd"><input id="plIncAmt" class="inp" inputmode="decimal" value="' + (amt || '') + '" placeholder="' + t('plRespAmount') + '">' +
      '<select id="plIncCcy" class="inp" style="max-width:110px"><option value="USD"' + (ccy === 'USD' ? ' selected' : '') + '>USD</option>' +
      '<option value="EGP"' + (ccy === 'EGP' ? ' selected' : '') + '>EGP</option></select></div>' +
      '<label class="f">' + t('plRateLabel') + '</label>' +
      '<input id="plIncRate" class="inp" inputmode="decimal" value="' + (draftRate ? draftRate : '') + '" placeholder="' + t('plRateTypeIt') + '">';

    if (fx.busy) html += '<div class="accNote">' + t('plRateFetching') + '</div>';
    else if (fx.err) html += '<div class="accNote up">' + t('plRateFailed') + '</div>';
    else if (fx.rate) html += '<div class="accNote">' + t('plRateFrom') + ' ' + FX_SRC + (fx.at ? ' · ' + fx.at : '') + '</div>';
    if (!fx.busy) html += '<button class="linkbtn" id="plRateRetry" style="font-size:12.5px">' + t('plRateRetry') + '</button>';

    html += '<div class="planConvert" id="plConvert">' + convertLine(amt, ccy, draftRate) + '</div>';

    /* the figure he recorded is the one the projection uses; this line only shows the difference */
    if (r.incomeSrc === 'recorded') {
      html += '<div class="planStored">' + t('plEntryIsTruth') + ' <b>' + money(r.income) + '</b>' +
        '<div id="plDiff">' + diffLine(amt, ccy, draftRate, r.income) + '</div></div>';
      html += '<button class="btn ghost sm" id="plAddSalary" style="margin-top:8px">' + t('plAddIncome') + '</button>';
    } else if (r.incomeSrc === 'set') {
      html += '<div class="planStored">' + t('plNoIncomeEntry') + ' ' + money(r.income) + '</div>';
    } else {
      html += '<div class="planStored">' + t('plIncomeNone') + '</div>';
    }
    html += '</div>';
    return html;
  }

  /* a quiet line beside the figure he recorded: what the conversion comes to. His entry is the one used. */
  function diffLine(amt, ccy, rate, recorded) {
    if (!(amt > 0) || ccy !== 'USD' || !(rate > 0)) return '';
    const conv = Math.round(amt * rate * 100) / 100;
    const diff = Math.round((conv - recorded) * 100) / 100;
    return t('plConvertDiff') + ' ' + money(conv) + (diff === 0 ? '' : ' (' + (diff > 0 ? '+' : '') + money(diff) + ')') + ' · ' + t('plEntryWins');
  }

  function fmtNum(n) {
    const v = Number(n) || 0;
    return Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function convertLine(amt, ccy, rate) {
    if (!amt) return '<span class="budEmpty">' + t('plConvertEmpty') + '</span>';
    if (ccy === 'EGP') return '<b>' + money(amt) + '</b> <span class="budOf">' + t('plAlreadyEgp') + '</span>';
    if (!rate) return '<span class="up">' + t('plRateNeeded') + '</span>';
    return '<b>' + fmtNum(amt) + ' USD</b> = <b>' + money(amt * rate) + '</b> <span class="budOf">@ ' + fmtNum(rate) + ' EGP/USD</span>';
  }

  /* ---------- the salary he received, month by month ---------- */
  /* the salary entry he already recorded in a month: the truth the record is checked against */
  function salaryEntry(expenses, mk) {
    const inM = expenses.filter(e => isIn(e) && (e.date || '').slice(0, 7) === mk);
    const sal = inM.filter(e => (e.cat || '') === 'salary');
    const pool = sal.length ? sal : inM;
    if (!pool.length) return null;
    return pool.slice().sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0];
  }

  function salaryCard(r) {
    const st = window.UI.state;
    const rec = st.plan.salary || {};
    const mkNow = todayStr().slice(0, 7);
    const months = Object.keys(rec).sort().reverse();
    const draftMk = st.salDraftMk || (r.start || '').slice(0, 7) || mkNow;
    const entry = salaryEntry(st.expenses, draftMk);
    const saved = rec[draftMk];

    let html = '<div class="card"><h3>' + t('plSalTitle') + '</h3>' +
      '<div class="progress" style="text-align:start">' + t('plSalHint') + '</div>' +
      '<label class="f">' + t('plSalMonth') + '</label>' +
      '<input id="plSalMk" class="inp" type="month" value="' + draftMk + '">' +
      '<label class="f">' + t('plSalAmount') + '</label>' +
      '<input id="plSalAmt" class="inp" inputmode="decimal" value="' + ((saved && saved.amount) || (entry ? entry.amount : '') || '') + '" placeholder="' + t('plRespAmount') + '">' +
      '<label class="f">' + t('plSalDate') + '</label>' +
      '<input id="plSalDate" class="inp" type="date" value="' + ((saved && saved.date) || (entry ? entry.date : '') || '') + '">' +
      '<div id="plSalMatch">' + matchLine(draftMk, entry, saved) + '</div>' +
      '<button class="btn sm" id="plSalSave" style="margin-top:10px">' + t('plSalSave') + '</button>';

    if (months.length) {
      html += '<div class="planStored">' + t('plSalLogged') + '</div>';
      for (const m of months.slice(0, 6)) {
        const x = rec[m];
        /* the effective figure is his entry when there is one; what he stated is shown beside it */
        const eff = (x.entryAmount != null && x.entryAmount > 0) ? x.entryAmount : x.amount;
        html += '<div class="planSalRow"><span>' + m + '</span><b>' + money(eff) + '</b>' +
          '<small>' + (x.date || '') + (x.matched === false ? ' · ' + t('plSalEntryUsed') + ' (' + money(x.amount) + ')' : '') + '</small></div>';
      }
      /* a month he has not recorded is shown as expected - never as received */
      const next = window.DB.shiftMonth(months[0], 1);
      if (!rec[next]) {
        const last = rec[months[0]];
        const effLast = (last.entryAmount != null && last.entryAmount > 0) ? last.entryAmount : last.amount;
        html += '<div class="planSalRow planExpected"><span>' + next + '</span><b>' + money(effLast) + '</b>' +
          '<small>' + t('plSalExpected') + '</small></div>';
      }
    }
    html += '</div>';
    return html;
  }

  function matchLine(mk, entry, saved) {
    if (!entry) {
      return '<div class="accNote">' + (saved ? t('plSalSavedNoEntry') : t('plSalNoEntry')) + '</div>';
    }
    if (!saved) {
      return '<div class="accNote">' + t('plSalFound') + ' ' + money(entry.amount) + ' · ' + entry.date + '</div>';
    }
    const same = Math.abs(Number(saved.amount) - Number(entry.amount)) < 0.005;
    return '<div class="accNote ' + (same ? '' : 'up') + '">' +
      (same ? t('plSalMatches') : t('plSalDiffers') + ' ' + money(entry.amount)) + '</div>';
  }

  /* ---------- the planner screen ---------- */
  function open() {
    window.UI.state.tab = 'plan';
    window.UI.routeInAddress('plan');        // the planner has its own address: a reload comes back here
    window.UI.navPush({ type: 'plan' });
    render();
    window.scrollTo(0, 0);
  }

  function budgetCard(r) {
    return '<div class="card"><h3>' + t('plBudgetTitle') + '</h3>' +
      '<label class="f">' + t('plBudgetSet') + '</label>' +
      '<input id="plBudget" class="inp" inputmode="decimal" value="' + (r.budget || '') + '" placeholder="' + t('plBudgetHint') + '">' +
      '<label class="f">' + t('plIncomeSetLabel') + '</label>' +
      '<input id="plIncome" class="inp" inputmode="decimal" value="' + ((window.UI.state.plan.income) || '') + '" placeholder="0">' +
      '<button class="btn sm" id="plSaveSet" style="margin-top:10px">' + t('save') + '</button>' +
      (r.budget > 0 ? '<div class="accNote">' + t('plBudgetPerDay') + ' ' + money(r.budget / r.days) + ' ' + t('plADay') + '</div>' : '') +
      '</div>';
  }

  function progressCard(r) {
    if (!r.budget && !r.spent) return '';
    let html = '<div class="card"><h3>' + t('plMonthTitle') + '</h3>';
    if (r.budget > 0) {
      const left = r.budget - r.spent;
      const pct = Math.min(100, Math.round((r.spent / r.budget) * 100));
      const pillCls = left < 0 ? 'over' : (pct >= 85 ? 'close' : 'within');
      const pillTxt = left < 0 ? t('plPaceOver') : (pct >= 85 ? t('plClose') : t('plOnPace'));
      html += '<div class="planBig"><b>' + money(r.spent) + '</b><span>' + t('plSpentOf') + ' ' + money(r.budget) +
        ' <span class="budPill ' + pillCls + '">' + pillTxt + '</span></span></div>' +
        '<div class="track planTrack"><div class="fill" style="width:' + Math.max(2, pct) + '%;background:' +
        (left < 0 ? 'var(--danger)' : 'var(--accent)') + '"></div></div>' +
        '<div class="budRow"><span>' + (left >= 0 ? t('plLeftToSpend') : t('plOverBy')) + '</span><b class="' +
        (left >= 0 ? '' : 'up') + '">' + money(Math.abs(left)) + '</b></div>';
      if (r.isNow && r.daysLeft > 0) {
        html += '<div class="budRow"><span>' + t('plRestDays') + '</span><b>' + r.daysLeft + ' ' + t('plDaysWord') + '</b></div>';
        if (left > 0) html += '<div class="budRow"><span>' + t('plSafePerDay') + '</span><b>' + money(left / r.daysLeft) + '</b></div>';
      }
    } else {
      html += '<div class="budRow"><span>' + t('plSpentSoFar') + '</span><b>' + money(r.spent) + '</b></div>' +
        '<div class="accNote">' + t('plNoBudget') + '</div>';
    }
    html += '<div class="budRow"><span>' + t('plEntriesCount') + '</span><b>' + r.count + '</b></div></div>';
    return html;
  }

  function savingCard(r) {
    let html = '<div class="card"><h3>' + t('plSavingTitle') + '</h3>';
    if (r.incomeSrc === 'recorded') html += '<div class="planStep">' + t('plIncomeRecorded') + ': <b>' + money(r.income) + '</b></div>';
    else if (r.incomeSrc === 'carry') html += '<div class="planStep">' + t('plIncomeCarry') + ' ' + r.incomeFrom + ': <b>' + money(r.income) + '</b></div>';
    else if (r.incomeSrc === 'set') html += '<div class="planStep">' + t('plIncomeSet') + ': <b>' + money(r.income) + '</b></div>';
    else html += '<div class="planStep">' + t('plIncomeNone') + '</div>';

    if (!r.spent) {
      html += '<div class="planStep">' + t('plNothingYet') + '</div></div>';
      return html;
    }
    html += '<div class="planStep">' + t('plRatePre') + ' <b>' + money(r.varSpent) + '</b> ' + t('plInWord') + ' <b>' +
      r.elapsed + ' ' + t('plDaysWord') + '</b> → <b>' + money(r.rateVar) + '</b> ' + t('plPerDayIs') +
      (r.onceSpent > 0 ? ' + <b>' + money(r.onceShare) + '</b> ' + t('plPerDayOfOnce') + ' = <b>' + money(r.rate) + '</b> ' + t('plPerDayIs') : '') +
      (r.matchedCount ? ' · ' + t('plRateExcl') : '') + '</div>';
    if (r.isNow && r.daysLeft > 0) {
      html += '<div class="planStep">' + r.daysLeft + ' ' + t('plDaysWord') + ' ' + t('plRestLine') + ' × ' + money(r.rate) +
        ' = <b>' + money(r.rate * r.daysLeft) + '</b></div>';
    }
    html += '<div class="planStep">' + t('plProjected') + ' <b>' + money(r.projected) + '</b></div>';
    if (r.onceSpent > 0) html += '<div class="accNote">' + t(r.onceCount === 1 ? 'plOnceOffOne' : 'plOnceOff').replace('{x}', money(r.onceSpent)).replace('{n}', r.onceCount) + '</div>';

    if (r.savings === null && r.isNow) {
      html += '<div class="planThin">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    } else if (!r.enough) {
      html += '<div class="planThin">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    } else if (r.savingNet !== null) {
      html += '<div class="planResult"><span>' + t('plSaved') + '</span><b class="' + (r.savingNet >= 0 ? 'down' : 'up') + '">' +
        money(r.savingNet) + '</b><small>' + t('plSavedPct') + ' ' + money(r.income) + '</small></div>';
      if (youngCaveat(r)) html += '<div class="accNote">' + youngCaveat(r) + '</div>';
      html += '<div class="accNote">' + caveatText(r) + '</div>';
      if (noLumpLine(r)) html += '<div class="accNote">' + noLumpLine(r) + '</div>';
    }
    if (r.unpaidFixed > 0 && r.savings !== null) {
      html += '<div class="planStep">' + t('plBeforeUnpaid') + ': <b>' + money(r.savings) + '</b> · ' + t('plMinusUnpaid') + ' ' + money(r.unpaidFixed) + '</div>';
    }
    /* the "if you stay inside your budget" figure is gone: it answers a question he did not ask, and a third
       saving number on one screen is worse than none. The budget card already says whether he is inside it. */
    if (r.isPast) html += '<div class="accNote">' + t('plPastMonth') + '</div>';
    html += '</div>';
    return html;
  }

  function changesCard(r) {
    if (!r.spent) return '';
    const rows = [];
    if (r.top) {
      const share = Math.round((r.top.total / r.spent) * 100);
      rows.push(t('plLeverTop') + ' <b>' + esc(catName(r.top.cat)) + '</b> (' + money(r.top.total) + ' · ' + share + '%). ' +
        t('plLeverCut') + ' <b>' + money(r.top.total * 0.2) + '</b>.');
    }
    if (r.budget > 0 && r.isNow && r.daysLeft > 0) {
      const diff = r.projected - r.budget;
      rows.push(diff > 0
        ? t('plLeverOver') + ' <b>' + money(diff) + '</b> ' + t('plLeverOver2')
        : t('plLeverUnder') + ' <b>' + money(-diff) + '</b> ' + t('plLeverUnder2'));
    }
    if (r.daysLeft > 0 && r.isNow) {
      rows.push(t('plLeverEach') + ' <b>' + money(r.rate) + '</b> ' + t('plLeverEach2') + ' <b>' + money(r.rate * r.daysLeft) + '</b>.');
    }
    if (!rows.length) return '';
    let html = '<div class="card"><h3>' + t('plChanges') + '</h3>';
    for (const x of rows) html += '<p class="note">• ' + x + '</p>';
    html += '</div>';
    return html;
  }

  /* ---------- the daily rhythm card ----------
     Every category he has spent in this period or the last three months, what it holds, and one sentence
     saying what the switch does to his numbers. The footer gives the consequence in money, and never a daily
     figure the numbers behind it cannot support. */
  function rhythmCard(r) {
    const st = window.UI.state;
    const d90 = dadd(todayStr(), -90);
    const rowsBy = new Map();
    for (const e of netExpenses(st.expenses || [])) {
      if (!isOut(e)) continue;
      const d = e.date || '';
      const inPeriod = d >= r.start && d <= r.end;
      if (!inPeriod && d < d90) continue;
      const id = e.cat || 'other';
      const row = rowsBy.get(id) || { id: id, period: 0, n: 0 };
      if (inPeriod) row.period += Number(e.amount) || 0;
      row.n++;
      rowsBy.set(id, row);
    }
    const all = [...rowsBy.values()];
    const state = x => inRhythm({ cat: x.id });
    const inRows = all.filter(state).sort((a, b) => b.period - a.period);
    const outRows = all.filter(x => !state(x)).sort((a, b) => b.period - a.period);

    const rowHtml = x => {
      const c = window.DB.catById(st.cats, x.id);
      const on = state(x);
      const why = rhythmWhy(x.id);
      const source = why === 'commitment' ? t('plRWhyCommit') : (why === 'you' ? t('plRWhyYou') : t('plRWhyDef'));
      return '<div class="planRRow">' +
        '<div class="planRTop"><span class="planRName">' + (c.e ? c.e + ' ' : '') + esc(catName(c)) + '</span>' +
        '<b class="planRAmt">' + (x.period > 0 ? money(x.period) : t('plRNoneThis')) + '</b></div>' +
        '<label class="planSwitch"><input type="checkbox" data-rhythm="' + esc(x.id) + '"' + (on ? ' checked' : '') + '><span>' + t('plRhythm') + '</span></label>' +
        '<div class="accNote planRWhy">' + source + ' ' + (on ? t('plRIn') : t('plROut')) + '</div></div>';
    };

    let html = '<div class="card planRCard"><h3>' + t('plRTitle') + '</h3>' +
      '<div class="progress" style="text-align:start">' + t('plRIntro') + '</div>';
    if (!all.length) return html + '<div class="accNote">' + t('plRNone') + '</div></div>';
    if (inRows.length) html += '<div class="planRHead">' + t('plRGroupIn') + '</div>' + inRows.map(rowHtml).join('');
    if (outRows.length) html += '<div class="planRHead">' + t('plRGroupOut') + '</div>' + outRows.map(rowHtml).join('');

    /* the footer: the money that is out, then the daily figure - and only when that figure is honest */
    const outSum = outRows.reduce((a, x) => a + x.period, 0);
    const base = (outRows.length === 1 ? t('plRFootOutOne') : t('plRFootOut'))
      .replace('{x}', money(outSum)).replace('{n}', String(outRows.length));
    /* the counterfactual is "every category in": every period entry that is not already a matched commitment */
    const cand = (r.outsAll || []).filter(e => !r.matchedIds.has(e.id) && (e.date || '') <= todayStr());
    const candSum = cand.reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const candMax = cand.reduce((a, e) => Math.max(a, Number(e.amount) || 0), 0);
    const candShare = candSum > 0 ? candMax / candSum : 0;
    let foot;
    if (outSum > 0) {
      if (!(r.elapsed > 0) || !(candSum > 0)) foot = base + ' ' + t('plRFootNoRate');
      else if (candShare >= 0.3) foot = base + ' ' + t('plRFootLumpy').replace('{y}', money(r.rate)).replace('{p}', Math.round(candShare * 100) + '%');
      else {
        const z = candSum / r.elapsed;
        /* the same figure twice would read as a bug: say why it does not move */
        foot = Math.abs(z - r.rate) < 0.01 ? base + ' ' + t('plRFootSame')
          : base + ' ' + t('plRFoot').replace('{y}', money(r.rate)).replace('{z}', money(z));
      }
    } else {
      foot = t('plRFootAllIn') + (r.elapsed > 0 && candSum > 0 ? ' ' + t('plRFootRate').replace('{y}', money(r.rate)) : '');
    }
    return html + '<div class="planRFoot">' + foot + '</div></div>';
  }

  function capsCard(r) {
    if (!r.cats.length) return '';
    let html = '<div class="card"><h3>' + t('plCatsTitle') + '</h3><div class="progress" style="text-align:start">' + t('plCatsHint') + '</div>';
    for (const c of r.cats.slice(0, 10)) {
      const cap = Number(window.UI.state.plan.cats[c.id] || 0);
      const sug = suggestion(window.UI.state.expenses, c.id, r);
      const over = cap > 0 && c.total > cap;
      html += '<div class="planCat"><div class="planCatTop"><span>' + c.cat.e + ' ' + esc(catName(c.cat)) + '</span>' +
        '<b class="' + (over ? 'up' : '') + '">' + money(c.total) + (cap > 0 ? ' / ' + money(cap) : '') + '</b></div>' +
        '<input class="inp planCapInp" data-cap="' + c.id + '" inputmode="decimal" value="' + (cap || '') +
        '" placeholder="' + (sug ? t('plSuggested') + ' ' + sug : t('plNoHistory')) + '">' +
        (cap > 0 ? '<div class="track planTrack"><div class="fill" style="width:' + Math.min(100, Math.round((c.total / cap) * 100)) +
          '%;background:' + (over ? 'var(--danger)' : 'var(--accent)') + '"></div></div>' +
          '<div class="accNote">' + (over ? t('plCatOver') + ' ' + money(c.total - cap) : t('plCatLeft') + ' ' + money(cap - c.total)) + '</div>' : '') +
        '</div>';
    }
    html += '<button class="btn sm" id="plSaveCaps" style="margin-top:10px">' + t('plSaveCaps') + '</button></div>';
    return html;
  }

  async function render() {
    const st = window.UI.state;
    if (!st.plan) st.plan = await settings();
    const r = compute(st.expenses, st.cats, periodOf(), st.plan);

    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
    const bfmt = ds => { try { return dparse(ds).toLocaleDateString(window.I18N.getLang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ds; } };
    $('#monthLabel').textContent = bfmt(r.start) + ' → ' + bfmt(r.end);
    $('#monthTotal').textContent = money(r.spent);
    $('#fab').style.display = 'none';
    const pm = $('#prevM'), nm = $('#nextM');
    if (pm) pm.style.visibility = 'hidden';
    if (nm) nm.style.visibility = 'hidden';

    let html = '<div class="planTop"><button class="linkbtn planBack" id="plBack"><span class="arw">←</span> ' + t('plBack') + '</button></div>' +
      ledgerCard(r) + salaryCard(r) + respCard(r) + incomeCard(r) + budgetCard(r) + progressCard(r) + savingCard(r) + rhythmCard(r) + changesCard(r) + capsCard(r);
    html += '<div class="card"><div class="accNote">' + t('plReadOnly') + '</div></div>';
    $('#view').innerHTML = html;

    const sb = $('#plSaveSet');
    if (sb) sb.addEventListener('click', async () => {
      const m = parseFloat(String($('#plBudget').value || '0').replace(/[^\d.-]/g, '')) || 0;
      const i = parseFloat(String($('#plIncome').value || '0').replace(/[^\d.-]/g, '')) || 0;
      await saveSettings({ monthly: m, income: i });
      window.UI.state.plan = await settings();
      window.UI.toast(t('saved'));
      await window.UI.refresh();
    });
    const back = $('#plBack');
    if (back) back.addEventListener('click', () => {
      // back to where he came from; if he landed here directly, Home
      if (window.UI.stack && window.UI.stack.length) window.UI.navBack();
      else window.UI.setTab('home');
    });

    const salSave = $('#plSalSave');
    if (salSave) {
      const mkIn = $('#plSalMk'), amtIn = $('#plSalAmt'), dateIn = $('#plSalDate');
      const redrawMatch = () => {
        const mk = mkIn.value || todayStr().slice(0, 7);
        const e = salaryEntry(window.UI.state.expenses, mk);
        const box = $('#plSalMatch');
        if (box) box.innerHTML = matchLine(mk, e, null);
      };
      mkIn.addEventListener('change', () => { window.UI.state.salDraftMk = mkIn.value; redrawMatch(); });
      salSave.addEventListener('click', async () => {
        const mk = mkIn.value || todayStr().slice(0, 7);
        const amt = parseFloat(String(amtIn.value || '0').replace(/[^\d.-]/g, '')) || 0;
        const dt = dateIn.value || '';
        if (amt <= 0) { window.UI.toast(t('plSalNeedAmount')); return; }
        const e = salaryEntry(window.UI.state.expenses, mk);
        const salary = Object.assign({}, window.UI.state.plan.salary || {});
        salary[mk] = { amount: amt, date: dt, at: todayStr(), entryId: e ? e.id : null, entryAmount: e ? Number(e.amount) : null,
          matched: e ? Math.abs(amt - Number(e.amount)) < 0.005 : false };
        await saveSettings({ salary });
        window.UI.state.plan = await settings();
        window.UI.state.salDraftMk = mk;
        window.UI.toast(t('plSalSaved'));
        await window.UI.refresh();
      });
    }
    const incRate = $('#plIncRate'), incAmt = $('#plIncAmt'), incCcy = $('#plIncCcy');
    const refreshConvert = () => {
      const box = $('#plConvert');
      if (!box) return;
      fx.amt = parseFloat(String(incAmt.value || '0').replace(/[^\d.-]/g, '')) || 0;
      fx.ccy = incCcy.value || 'USD';
      const rt = parseFloat(String(incRate.value || '0').replace(/[^\d.-]/g, '')) || 0;
      box.innerHTML = convertLine(fx.amt, fx.ccy, rt);
      const dl = $('#plDiff');
      if (dl) dl.innerHTML = diffLine(fx.amt, fx.ccy, rt, Number((window.UI.state.plan || {}).income || 0) || 0);
    };
    if (incRate && incAmt) { incRate.addEventListener('input', refreshConvert); incAmt.addEventListener('input', refreshConvert); incCcy.addEventListener('change', refreshConvert); }
    if (incRate && !incRate.value && !fx.rate && !fx.busy && !fx.err) {
      fetchRate().then(() => render());       // fetch once, then show what came back
    }
    const addSalary = $('#plAddSalary');
    if (addSalary) addSalary.addEventListener('click', () => window.UI.openSheet(null, 'in'));
    const retry = $('#plRateRetry');
    if (retry) retry.addEventListener('click', async () => {
      fx = { rate: 0, at: '', src: '', err: '', busy: false, amt: fx.amt, ccy: fx.ccy };
      await fetchRate();
      render();
    });

    const addF = $('#plFAdd');
    if (addF) addF.addEventListener('click', async () => {
      const name = ($('#plFName').value || '').trim();
      const amt = parseFloat(String($('#plFAmt').value || '0').replace(/[^\d.-]/g, '')) || 0;
      if (!name || amt <= 0) { window.UI.toast(t('plRespNeedBoth')); return; }
      const fixed = (window.UI.state.plan.fixed || []).slice();
      fixed.push({ id: 'f' + Date.now().toString(36), name, amount: amt, monthly: !!$('#plFMonthly').checked, mk: r.start.slice(0, 7) });
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      window.UI.toast(t('saved'));
      await window.UI.refresh();
    });
    document.querySelectorAll('[data-fmonthly]').forEach(b => b.addEventListener('click', async () => {
      const fixed = (window.UI.state.plan.fixed || []).map(f => f.id === b.dataset.fmonthly ? Object.assign({}, f, { monthly: !f.monthly }) : f);
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      await window.UI.refresh();
    }));
    document.querySelectorAll('[data-accept-for]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.acceptFor, entryId = btn.dataset.acceptEntry;
      const mk = r.start.slice(0, 7);
      const fixed = (window.UI.state.plan.fixed || []).map(f => {
        if (f.id !== id) return f;
        const picked = Object.assign({}, f.picked || {});
        const cur = Array.isArray(picked[mk]) ? picked[mk].slice() : (picked[mk] ? [picked[mk]] : []);
        if (cur.indexOf(entryId) < 0) cur.push(entryId);
        picked[mk] = cur;
        return Object.assign({}, f, { picked });
      });
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      window.UI.toast(t('plPickedSaved'));
      await window.UI.refresh();
    }));
    document.querySelectorAll('[data-once-entry]').forEach(chip => chip.addEventListener('click', async (ev) => {
      ev.stopPropagation();                       // marking it one-time must not also link or unlink it
      const id = chip.dataset.onceEntry;
      const row = (window.UI.state.expenses || []).find(e => e.id === id);
      if (!row) return;
      await window.DB.putExpense(Object.assign({}, row, { once: !row.once }));
      window.UI.toast(t('plRhythmSaved'));
      await window.UI.refresh();
    }));
    document.querySelectorAll('.planPickRow').forEach(sel => sel.addEventListener('click', async () => {
      const id = sel.dataset.pickFor, entryId = sel.dataset.pickEntry, isCat = sel.dataset.pickCat === '1';
      if (!entryId) return;
      const mk = r.start.slice(0, 7);
      openPicks.add(id);                                  // the list he opened stays open after the press
      const fixed = (window.UI.state.plan.fixed || []).map(f => {
        if (f.id !== id) return f;
        const picked = Object.assign({}, f.picked || {});
        const cur = Array.isArray(picked[mk]) ? picked[mk].slice() : (picked[mk] ? [picked[mk]] : []);
        const excluded = Object.assign({}, f.excluded || {});
        const ex = Array.isArray(excluded[mk]) ? excluded[mk].slice() : (excluded[mk] ? [excluded[mk]] : []);
        if (isCat) {
          /* it is in the commitment's category, so it is counted already: a press takes it back out, another puts it back */
          const at = ex.indexOf(entryId);
          if (at < 0) ex.push(entryId); else ex.splice(at, 1);
          excluded[mk] = ex;
        } else {
          const at = cur.indexOf(entryId);
          if (at < 0) cur.push(entryId); else cur.splice(at, 1);
          picked[mk] = cur;
        }
        return Object.assign({}, f, { picked, excluded });
      });
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      window.UI.toast(t('plPickedSaved'));
      await window.UI.refresh();
    }));
    document.querySelectorAll('[data-fdel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(t('plRespRemoveConfirm'))) return;
      const fixed = (window.UI.state.plan.fixed || []).filter(f => f.id !== b.dataset.fdel);
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      window.UI.refresh();
    }));

    document.querySelectorAll('[data-rhythm]').forEach(box => box.addEventListener('change', async () => {
      const id = box.dataset.rhythm;
      const rhythm = Object.assign({}, (window.UI.state.plan && window.UI.state.plan.rhythm) || {});
      rhythm[id] = box.checked;
      await saveSettings({ rhythm });
      window.UI.state.plan = await settings();
      window.UI.toast(t('plRhythmSaved'));
      await window.UI.refresh();
    }));
    const cb = $('#plSaveCaps');
    if (cb) cb.addEventListener('click', async () => {
      const caps = {};
      document.querySelectorAll('[data-cap]').forEach(inp => {
        const v = parseFloat(String(inp.value || '0').replace(/[^\d.-]/g, '')) || 0;
        if (v > 0) caps[inp.dataset.cap] = v;
      });
      await saveSettings({ cats: caps });
      window.UI.state.plan = await settings();
      window.UI.toast(t('saved'));
      await window.UI.refresh();
    });
  }

  /* what the daily budget card needs: variable spending only, and whether a rate can be trusted */
  function varSpentFor(start, end, upto) {
    const st = window.UI.state;
    const netted = netExpenses(st.expenses);
    const plan = st.plan || { monthly: 0, income: 0, cats: {}, fixed: [] };
    const fixed = Array.isArray(plan.fixed) ? plan.fixed : [];
    const inP = (e, a, b) => (e.date || '') >= a && (e.date || '') <= b;
    const outsAll = netted.filter(e => isOut(e) && inP(e, start, end));
    const pool = netted.filter(e => !isIn(e) && inP(e, start, end));
    const matched = new Set();
    for (const f of fixed) {
      if (!(f && (f.monthly || f.mk === start.slice(0, 7)))) continue;
      const stt = paidState(f, { outsAll: pool, start, fixed });
      (stt.linked || (stt.entry ? [stt.entry] : [])).forEach(e => matched.add(e.id));
    }
    const outs = outsAll.filter(e => (e.date || '') <= upto);
    const rhythmOut = outs.filter(e => !inRhythm(e));
    const variable = outs.filter(e => !matched.has(e.id) && inRhythm(e));
    const varSpent = variable.reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const rhythmSpent = rhythmOut.reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const biggest = variable.slice().sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0] || null;
    const onceSpent = outs.filter(e => e.once && !matched.has(e.id)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const days = Math.max(1, Math.round((new Date(end + 'T00:00:00') - new Date(start + 'T00:00:00')) / 86400000) + 1);
    return { varSpent, rhythmSpent, rhythmIds: rhythmOut.map(e => e.id), matchedIds: [...matched], matchedCount: matched.size, biggest, lumpShare: varSpent > 0 && biggest ? (Number(biggest.amount) || 0) / varSpent : 0, spentAll: outs.reduce((a, e) => a + (Number(e.amount) || 0), 0), onceSpent, onceShare: onceSpent / days, days };
  }

  window.Planner = { settings, saveSettings, compute, homeCard, dailySavingHtml, varSpentFor, inRhythm, rhythmWhy, isRefund, refundSums, netExpenses, open, render, suggestion , debug: () => { const st = window.UI.state; const r = compute(st.expenses, st.cats, periodOf(), st.plan); return { spent: r.spent, varSpent: r.varSpent, matched: [...r.matchedIds], rate: r.rate, fixed: (st.plan.fixed || []).map(f => f.name + ':' + f.monthly), cats: (window.UI.state.cats || []).length }; }};
})();

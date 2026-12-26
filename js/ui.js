/* Masareef — core UI: shell, home, add/edit sheet, receipt, toast */
(function () {
  const t = k => window.I18N.t(k);
  const L = () => window.I18N.getLang();
  const $ = s => document.querySelector(s);
  const state = { mk: null, tab: 'home', expenses: [], cats: [], accounts: [], currency: 'EGP' };
  /* which disclosures on the daily card he has opened; a re-render keeps them as he left them */
  const foldState = {};
  document.addEventListener('toggle', ev => {
    const d = ev.target;
    if (d && d.dataset && d.dataset.fold) foldState[d.dataset.fold] = d.open;
  }, true);

  /* ---------- theme: Dark / Light / Follow the phone ----------
     A device preference, not his data: it lives in localStorage and is never synced. "Follow the phone" keeps no
     attribute on <html>, so the stylesheet's prefers-color-scheme rules follow the phone live, with no reload. */
  const THEME_KEY = 'm_theme';
  const PALETTE_KEY = 'm_palette';
  /* the five palettes. Teal is today's colours and the default. The swatch colours are only for the picker: the
     screen itself always reads its colours from css/app.css, so a palette cannot drift from its swatch. */
  const PALETTES = [
    { id: 'teal', light: ['#0f766e', '#e6f4f1', '#f6f7f9'], dark: ['#2dd4bf', '#10312e', '#161b22'] },
    { id: 'blue', light: ['#1d4ed8', '#e7edfd', '#f5f7fb'], dark: ['#60a5fa', '#12233c', '#131c2b'] },
    { id: 'violet', light: ['#6d28d9', '#f0e9fd', '#f8f6fc'], dark: ['#a78bfa', '#241a3a', '#191325'] },
    { id: 'sand', light: ['#8a5520', '#f6ecdc', '#faf7f1'], dark: ['#d9a86c', '#2a2015', '#1e1a14'] },
    { id: 'graphite', light: ['#3f4650', '#eceef1', '#f4f5f6'], dark: ['#c9d1d9', '#23282d', '#181b1e'] }
  ];
  function paletteChoice() {
    try { const v = localStorage.getItem(PALETTE_KEY); return PALETTES.some(p => p.id === v) ? v : 'teal'; }
    catch (e) { return 'teal'; }
  }
  function paletteLabel(id) { return t('palette' + id.charAt(0).toUpperCase() + id.slice(1)); }
  function setPalette(id) {
    const v = PALETTES.some(p => p.id === id) ? id : 'teal';
    try { localStorage.setItem(PALETTE_KEY, v); } catch (e) {}
    applyTheme();
  }
  function themeChoice() {
    try { const v = localStorage.getItem(THEME_KEY); return (v === 'dark' || v === 'light') ? v : 'auto'; }
    catch (e) { return 'auto'; }
  }
  function themeEffective() {
    const c = themeChoice();
    if (c !== 'auto') return c;
    try { return (window.matchMedia && window.matchMedia('(prefers-color-scheme:dark)').matches) ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }
  function themeLabel(c) { return t('theme' + (c === 'dark' ? 'Dark' : c === 'light' ? 'Light' : 'Auto')); }
  function applyTheme() {
    const c = themeChoice(), root = document.documentElement;
    if (c === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', c);
    root.setAttribute('data-palette', paletteChoice());
    const btn = document.getElementById('themeBtn');
    if (btn) {
      btn.dataset.choice = c;
      const lbl = t('theme') + ': ' + paletteLabel(paletteChoice()) + ' · ' + themeLabel(c);
      btn.setAttribute('aria-label', lbl);
      btn.setAttribute('title', lbl);
    }
  }
  function setTheme(c) {
    const v = (c === 'dark' || c === 'light') ? c : 'auto';
    try { localStorage.setItem(THEME_KEY, v); } catch (e) {}
    applyTheme();
  }
  /* the Settings row: pick any of the three directly, and the sentence under it says which one is on */
  document.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-theme-choice]') : null;
    if (b) {
      setTheme(b.dataset.themeChoice);
      document.querySelectorAll('[data-theme-choice]').forEach(x => x.classList.toggle('on', x.dataset.themeChoice === themeChoice()));
      themeNowLine();
      return;
    }
    const o = ev.target && ev.target.closest ? ev.target.closest('[data-open-theme]') : null;
    if (o) { openThemeSheet(); }
  });
  function themeNowLine() {
    const line = document.getElementById('themeNowLine');
    if (line) line.textContent = t('themeNow').replace('{x}', paletteLabel(paletteChoice()) + ' · ' + themeLabel(themeChoice()));
  }

  /* ---------- the theme picker: mode on top, then the palettes, each shown as its own colours ---------- */
  function themeSheetBody() {
    const mode = themeChoice(), pal = paletteChoice(), eff = themeEffective();
    const modes = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']];
    const sw = p => (eff === 'dark' ? p.dark : p.light).map(c => '<i style="background:' + c + '"></i>').join('');
    return '<div class="grab"></div>' +
      '<div class="sheetHead"><h3 class="sheetTitle">' + t('theme') +
      '<button class="sheetX" data-theme-close aria-label="' + t('close') + '">✕</button></h3></div>' +
      '<div class="thCap">' + t('themeMode') + '</div>' +
      '<div class="chips thMode">' + modes.map(m => '<button class="chip' + (mode === m[0] ? ' on' : '') +
        '" data-theme-choice="' + m[0] + '">' + t(m[1]) + '</button>').join('') + '</div>' +
      '<div class="thCap">' + t('palette') + '</div>' +
      '<div class="thList">' + PALETTES.map(p =>
        '<button class="thItem' + (pal === p.id ? ' on' : '') + '" data-palette-pick="' + p.id + '">' +
        '<span class="thSw">' + sw(p) + '</span>' +
        '<span class="thName">' + paletteLabel(p.id) + '</span>' +
        '<span class="thTick">✓</span></button>').join('') +
      '</div>';
  }
  function paintThemeSheet(el) { el.innerHTML = '<div class="sheetInner">' + themeSheetBody() + '</div>'; }
  function openThemeSheet() {
    closeThemeSheet();
    const el = document.createElement('div');
    el.className = 'sheet';
    el.id = 'themeSheet';
    el.addEventListener('click', ev => {
      const hit = ev.target && ev.target.closest ? ev.target : null;
      if (!hit) return;
      if (ev.target === el || hit.closest('[data-theme-close]')) { closeThemeSheet(); return; }
      const pick = hit.closest('[data-palette-pick]');
      if (pick) { setPalette(pick.dataset.palettePick); paintThemeSheet(el); return; }
      const m = hit.closest('[data-theme-choice]');
      if (m) { setTheme(m.dataset.themeChoice); paintThemeSheet(el); }
    });
    paintThemeSheet(el);
    document.body.appendChild(el);
  }
  function closeThemeSheet() {
    const el = document.getElementById('themeSheet');
    if (el) el.remove();
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function money(n) {
    const v = Number(n) || 0;
    return (v < 0 ? '-' : '') + state.currency + ' ' + window.Insights.fmt(Math.abs(v));
  }
  const catOf = id => window.DB.catById(state.cats, id);
  /* A transfer between his own pots is not spending. It counts as one when it was saved as a move,
     and also when an imported or older entry carries the transfer category without the move flag -
     otherwise the daily budget quietly eats money that never left him. */
  const isMove = e => (e.dir || 'out') === 'move' || (e.cat || '') === 'transfer';
  const isIn = e => (e.dir || 'out') === 'in';
  const isOut = e => !isMove(e) && !isIn(e);
  const activeAccounts = () => state.accounts.filter(a => !a.archived);

  function accountsTotal() {
    const b = balances();
    let sum = 0;
    for (const a of activeAccounts()) {
      const v = b.get(a.id);
      // every active account counts: opening (zero when unset) plus what the entries say
      sum += v ? (Number(a.opening == null ? 0 : a.opening) + (Number(v.delta) || 0)) : 0;
    }
    return { sum, archived: state.accounts.filter(a => a.archived).length };
  }
  function accountsTotalInner() {
    const tt = accountsTotal();
    return '<div class="accTotal"><div class="accTotalLbl">' + t('totalAcross') + '</div>' +
      '<div class="accTotalVal">' + money(tt.sum) + '</div>' +
      (tt.archived ? '<div class="accNote">' + t('archivedNotCounted') + '</div>' : '') + '</div>';
  }
  function accountsTotalCard() {
    return '<div class="card">' + accountsTotalInner() + '</div>';
  }

  function balances(expenses) {
    const m = new Map(), n = new Map();
    for (const a of state.accounts) { m.set(a.id, 0); n.set(a.id, 0); }
    for (const e of expenses || state.expenses) {
      const amt = Number(e.amount) || 0;
      if (isMove(e)) {
        if (m.has(e.account)) { m.set(e.account, m.get(e.account) - amt); n.set(e.account, n.get(e.account) + 1); }
        if (m.has(e.toAccount)) { m.set(e.toAccount, m.get(e.toAccount) + amt); n.set(e.toAccount, n.get(e.toAccount) + 1); }
      } else if (m.has(e.account)) {
        m.set(e.account, m.get(e.account) + (isIn(e) ? amt : -amt));
        n.set(e.account, n.get(e.account) + 1);
      }
    }
    const out = new Map();
    for (const a of state.accounts) {
      const delta = m.get(a.id) || 0;
      out.set(a.id, {
        delta,
        count: n.get(a.id) || 0,
        hasOpening: a.opening != null,
        opening: Number(a.opening == null ? 0 : a.opening),
        value: Number(a.opening == null ? 0 : a.opening) + delta
      });
    }
    return out;
  }

  function accLabel(a) {
    if (!a) return t('unassigned');
    return (L() === 'ar' && a.nameAr) ? a.nameAr : a.name;
  }

  function accountName(id) {
    return accLabel(state.accounts.find(x => x.id === id));
  }
  const catName = c => (L() === 'ar' ? c.ar : c.en);

  function toast(msg, action) {
    const el = $('#toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? ' <button class="toastBtn">' + esc(action.label) + '</button>' : '');
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    if (action) el.querySelector('.toastBtn').addEventListener('click', () => {
      el.classList.add('hidden');
      action.run();
    });
    toast._t = setTimeout(() => el.classList.add('hidden'), action ? 6000 : 1900);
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
    /* the one snapshot every card reads. It is marked ready only once the whole read has landed, and the
       budget card refuses to print figures until it is - a card built from a half-read store is how three
       different numbers ended up on one screen. */
    state.expensesReady = Array.isArray(state.expenses);
    state.cats = await window.DB.categories();
    state.accounts = await window.DB.accounts();
    state.currency = (await window.DB.get('currency', 'EGP')) || 'EGP';
    state.budget = Number(await window.DB.get('budget', 0)) || 0;
    state.dailyBudget = Number(await window.DB.get('dailyBudget', 0)) || 0;
    state.budgetStart = await window.DB.get('budgetStart', '');
    state.budgetEnd = await window.DB.get('budgetEnd', '');
    state.plan = window.Planner ? await window.Planner.settings() : null;
  }

  /* ---------- daily budget over a period: he sets the amount and the dates, everything else is worked out ---------- */
  function daysInMonth(mk) {
    const [y, m] = mk.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }
  function dparse(ds) { const [y, m, d] = (ds || '').split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
  function dfmt(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dadd(ds, n) { const d = dparse(ds); d.setDate(d.getDate() + n); return dfmt(d); }
  function ddiff(a, b) { return Math.round((dparse(b) - dparse(a)) / 86400000); }
  function bfmt(ds) {
    const d = dparse(ds);
    try { return d.toLocaleDateString(window.I18N.getLang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ds; }
  }

  function budgetSpan() {
    const daily = Number(state.dailyBudget || 0);
    const start = state.budgetStart || window.DB.todayStr();
    const end = state.budgetEnd || dadd(start, 29);
    const days = ddiff(start, end) + 1;
    return { daily, start, end, days: Math.max(1, days) };
  }

  function budgetBlock() {
    const sp = budgetSpan();
    if (!(sp.daily > 0)) return '';
    const today = window.DB.todayStr();
    const netted = window.Planner && window.Planner.netExpenses ? window.Planner.netExpenses(state.expenses) : state.expenses;
    const outs = netted.filter(isOut);
    /* a payment already counted as one of his commitments must not be counted again as day-to-day spending:
       the same rule the planner applies, so the card and the planner can never tell him two different stories */
    const vs = window.Planner ? window.Planner.varSpentFor(sp.start, sp.end, today) : null;
    const mid = new Set(vs ? vs.matchedIds : []);
    const rhythmOk = window.Planner && window.Planner.inRhythm ? window.Planner.inRhythm : () => true;
    /* SPENDING on this card is every entry of his except a commitment payment that is already counted once
       as a commitment: one-time payments and categories outside the daily rhythm are money out of his pocket
       and must reduce what is left before the daily figure is worked out - the daily RATE is what leaves the
       rhythm categories out, not the spending total (his words, 26 Dec: the 1,000 is divided over the period
       and the daily charge comes from what is left after that division). */
    const inPeriod = outs.filter(e => e.date >= sp.start && e.date <= sp.end && e.date <= today && !mid.has(e.id));
    const spentAll = outs.filter(e => e.date >= sp.start && e.date <= sp.end && e.date <= today).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const total = sp.daily * sp.days;
    const elapsed = Math.min(sp.days, Math.max(0, ddiff(sp.start, today) + 1));
    const notStarted = today < sp.start;
    const ended = today > sp.end;
    const daysLeft = Math.max(0, sp.days - elapsed);
    /* ONE denominator for a one-time payment: the period he set. The amount is divided over the period's days
       (1,000 over 39 days = 25.64 a day), the elapsed share of that is the spending so far, and the share still
       to come comes off what is left before the daily figure is divided by the days remaining - so the daily
       figure falls by exactly that one per-day number, and no other. */
    const onceAll = outs.filter(e => e.once && !mid.has(e.id) && e.date >= sp.start && e.date <= sp.end && e.date <= today);
    const onceSpent = onceAll.reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const dailySpread = sp.days > 0 ? onceSpent / sp.days : 0;
    const onceElapsed = dailySpread * Math.max(0, elapsed);
    const onceToCome = Math.max(0, onceSpent - onceElapsed);
    const plainSum = (a, b) => outs.filter(e => !e.once && !mid.has(e.id) && e.date >= a && e.date <= b)
      .reduce((x, e) => x + (Number(e.amount) || 0), 0);
    /* ONE derived value per render for each thing the card names: every line below reads these, so two lines
       can never print two different shares of the same money */
    const matchedOnce = outs.filter(e => e.once && mid.has(e.id) && e.date >= sp.start && e.date <= sp.end && e.date <= today);
    const matchedOnceSpent = matchedOnce.reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const rhythmOuts = outs.filter(e => !e.once && !mid.has(e.id) && !rhythmOk(e) && e.date >= sp.start && e.date <= sp.end && e.date <= today);
    const rhythmOnlySpent = rhythmOuts.reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const matchedSpent = outs.filter(e => mid.has(e.id) && e.date >= sp.start && e.date <= sp.end && e.date <= today)
      .reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const rateOuts = outs.filter(e => !e.once && !mid.has(e.id) && rhythmOk(e) && e.date >= sp.start && e.date <= sp.end && e.date <= today);
    const rateBiggest = rateOuts.slice().sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0] || null;
    const rateSpent = rateOuts.reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const rateLump = (rateBiggest && rateSpent > 0) ? (Number(rateBiggest.amount) || 0) / rateSpent : 0;
    const spent = plainSum(sp.start, today) + onceElapsed;
    /* what is left is simply the period total minus the spending on the row above, so the two always subtract;
       the part of a one-time payment that has not been reached yet is named on its own line and taken off
       BEFORE the daily figure is divided - never folded silently into the left figure. */
    const left = total - spent;
    /* no holdback: the unelapsed share of a one-time payment is NOT taken off what is left, because those days
       are still to come and their share accrues as they arrive. Taking it off now and letting it accrue again
       would count the same money twice - it is what collapsed his daily figure to 36. */
    const plainSpent = plainSum(sp.start, today);
    /* the card's own identities, checked on every render; a failure prints a dash, never a wrong figure */
    const okA = Math.abs((spent + onceToCome) - (plainSpent + onceSpent)) < 0.011;  // spent + to-come = ordinary + the payment
    const okB = sp.days <= 0 || Math.abs(dailySpread * sp.days - onceSpent) < 0.011; // share x days = the one-time total
    const identitiesOk = okA && okB;

    /* what a payment is called when he wrote no comment: its category, never an empty gap */
    function entryLabel(e) {
      if (!e) return '';
      const note = String(e.note || '').trim();
      if (note) return note;
      const c = window.DB.catById(state.cats || [], e.cat);
      return c ? window.UI.catName(c) : '';
    }
    const pill = (txt, cls) => '<span class="budPill ' + cls + '">' + txt + '</span>';
    let status = '', pace = '', paceCls = 'ok';

    if (notStarted) {
      pace = t('notStarted') + ' ' + bfmt(sp.start) + '.';
    } else if (ended) {
      pace = t('endedPeriod') + ' ' + bfmt(sp.end) + ' · ' +
        (left >= 0 ? money(left) + ' ' + t('leftWord') : t('overToday') + ' ' + money(-left));
      status = pill(left >= 0 ? t('onTrack') : t('behindPlan'), left >= 0 ? 'within' : 'over');
    } else if (spent === 0) {
      pace = t('noSpendPeriod');
      status = pill(t('onTrack'), 'within');
    } else {
      const expected = sp.daily * elapsed;         // only elapsed days count towards the pace
      const diff = spent - expected;
      status = pill(diff > 0 ? t('behindPlan') : t('aheadPlan'), diff > 0 ? (spent > total ? 'over' : 'close') : 'within');
      /* the pace is day-to-day spending only: a payment linked to a fixed commitment is a monthly cost
         and must not be spread across the days and projected forward. And no rate at all from a period
         too young, or from one payment that dominates it. */
      const varSpent = spent;
      /* his own rate carries the one-time payment's daily share, so the figure he reads is what a day costs him */
      /* the card's own figures, not the planner's: the same one-time share and the same spending the rows above
         print, so this sentence can never name a second version of either */
      const onceShare = dailySpread;
      const rateBase = Math.max(0, plainSum(sp.start, today) - rhythmOnlySpent);
      const rateFromSpending = elapsed > 0 ? rateBase / elapsed : 0;
      const pacePerDay = rateFromSpending + onceShare;
      const rateParts = money(rateFromSpending) + ' ' + t('plPerDayIs') + ' (' + money(rateBase) + ' ' + t('plInWord') + ' ' + elapsed + ' ' + t('plDaysWord') + ')' +
        (onceShare > 0 ? ' + ' + money(onceShare) + ' ' + t('plPerDayOfOnce') + ' = ' + money(pacePerDay) + ' ' + t('plPerDayIs') : '');
      const tooYoung = elapsed < 7;
      const tooLumpy = rateLump >= 0.3;
      if (tooYoung && !tooLumpy) {
        /* a young period is a caveat: give the rate and say how few days it rests on, because the saving
           figure below is worked out from exactly this rate and must not contradict it */
        paceCls = 'ok';
        /* named as his own spending rate, so it can never be read as the daily budget printed above it */
        pace = t('plPaceRateLead') + ' ' + rateParts + ' · ' + t('plYoungCaveat').replace('{d}', elapsed).replace('{n}', sp.days) +
          (vs && vs.matchedCount ? ' · ' + t('plRateExcl') : '');
      } else if (tooLumpy) {
        /* same sentence as the caveat under the saving figure: the rate is given, and the warning with it */
        paceCls = 'ok';
        pace = t('plPaceRateLead') + ' ' + rateParts + ' · ' +
          (rateBiggest ? t('plCaveatLump').replace('{x}', money(rateBiggest.amount)).replace('{p}', Math.round(rateLump * 100)) : '') +
          (tooYoung ? ' · ' + t('plYoungCaveat').replace('{d}', elapsed).replace('{n}', sp.days) : '') +
          (vs && vs.matchedCount ? ' · ' + t('plRateExcl') : '');
      } else if (rateFromSpending > 0 && total / rateFromSpending <= sp.days) {
        /* the run-out projection uses the spending rate WITHOUT the one-time share: that money is already
           spent, so charging it again into the days ahead would invent a run-out that cannot happen */
        const runDay = Math.ceil(total / rateFromSpending);      // day number it runs out
        const runDate = dadd(sp.start, runDay - 1);
        const early = sp.days - runDay;
        paceCls = 'bad';
        pace = t('runOutOn') + ' <b>' + bfmt(runDate) + '</b>' +
          (early > 0 ? ', <b>' + early + ' ' + t('daysEarly') + '</b>' : '') + '.';
      } else if (daysLeft > 0) {
        paceCls = 'ok';
        pace = t('canSpend') + ' <b>' + money(Math.max(0, left) / daysLeft) + '</b> ' + t('perDayRest') + ' <b>' + daysLeft + ' ' + t('daysRest') + '</b>.' +
          (vs && vs.matchedCount ? ' ' + t('plRateExcl') + '.' : '');
      }
    }

    const todayBar = () => {
      if (!todayCounted) return '';
      const pct = availableToday > 0 ? Math.min(100, Math.round((tSpentToday / availableToday) * 100)) : 100;
      const over = tSpentToday > availableToday;
      let note = '';
      if (overPlan > 0) {
        note = (daysLeft > 0 ? t('plOverPlan').replace('{x}', money(overPlan)).replace('{d}', daysLeft).replace('{y}', money(perDayToRecover))
                             : t('plOverPlanNoDays').replace('{x}', money(overPlan)));
      } else if (carry > 0.5) note = t('inclCarry') + ' ' + money(carry) + ' ' + t('carriedOver') + '.';
      return '<div class="budBar">' +
        '<div class="track"><div class="fill" style="width:' + pct + '%;background:' + (over ? 'var(--danger)' : 'var(--accent)') + '"></div></div>' +
        (note ? '<div class="accNote">' + note + '</div>' : '') +
        '</div>';
    };

    function matchedSum() {
      return outs.filter(e => e.date >= sp.start && e.date <= sp.end && e.date <= today && mid.has(e.id)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    }
    /* what exactly is outside the daily figure, by name, so the number is never mysterious */
    function rhythmNames() {
      const names = [];
      const seen = new Set();
      /* one-time payments have their own line and their own amount: naming them here would make it look as
         though they were part of the number this note prints */
      rhythmOuts.forEach(e => {
        const label = window.UI.catName(window.DB.catById(state.cats, e.cat));
        if (!seen.has(label)) { seen.add(label); names.push(label); }
      });
      return names.join(' · ');
    }
    const row = (label, value) => '<div class="budRow"><div class="budLabel">' + label + '</div><div class="budVal">' + value + '</div></div>';
    const nw = v => '<span class="nw">' + v + '</span>';
    /* the same basis as the spent row: a window carries its own days' share of a one-time payment, so the
       today and week rows cannot disagree with it and the day of purchase is not charged with the whole amount */
    const daysIn = (a, b) => Math.max(0, ddiff(a, b) + 1);
    const sumIn = (from, to) => plainSum(from, to) + dailySpread * daysIn(from, to);

    // today, clipped to the budget window
    const todayCounted = today >= sp.start && today <= sp.end;
    /* "Today" is what he actually recorded today and nothing else. A one-time payment's daily share is not
       money he spent today - it has its own line under this row, so the figure he reads and acts on is his. */
    const tSpentToday = todayCounted ? plainSum(today, today) : 0;

    // today's bar: the daily amount plus whatever earlier days left unspent, less any overspend
    const daysBefore = todayCounted ? Math.max(0, ddiff(sp.start, today)) : 0;
    const spentBefore = daysBefore > 0 ? sumIn(sp.start, dadd(today, -1)) : 0;
    /* ONE daily figure, and it is the one he can actually spend: what is left of the period divided by the
       days left in it. The plan's own rate (sp.daily) stays where it belongs - in the pill that says whether he
       is ahead of or behind the plan - so the big number and the pace line can never disagree again. */
    const dayAllow = (!ended && daysLeft > 0) ? Math.round((Math.max(0, left) / daysLeft) * 100) / 100 : sp.daily;
    /* the figure must multiply back to what is left, or it is not printed */
    const okC = daysLeft <= 0 || Math.abs(dayAllow * daysLeft - Math.max(0, left)) <= 0.005 * daysLeft + 0.011;
    /* and the rate's own parts must add to it: no line may print a second version of the one-time share */
    const okD = elapsed <= 0 || Math.abs((rateSpent / elapsed + dailySpread) * elapsed - (rateSpent + dailySpread * elapsed)) < 0.011;
    /* NO carry-over. The daily figure is what is left over the days left, so every unspent or overspent pound is
       already inside it; banking the elapsed days on top of it counted history twice and collapsed today's
       allowance to a few pounds while the card said 597.24 a day. */
    const carry = 0;
    /* when he is already over the period's plan, a per-day allowance of zero with a huge deduction under it
       is not something a person can act on. Say the fact instead: how far over, and what a day costs from here. */
    /* "over the plan" is measured against the plan's own rate, which is what the pill compares */
    const overPlan = Math.max(0, spent - sp.daily * Math.max(1, elapsed));
    const perDayToRecover = daysLeft > 0 ? Math.max(0, (total - spent) / daysLeft) : 0;
    const availableToday = Math.max(0, Math.min(dayAllow + carry, Math.max(0, left)));

    /* the week he is in, counted from the period's own start rather than the calendar: his period begins on a
       date he picks, so a Saturday-to-Friday window split it into a half week and made a week with 3,047 of
       spending in it read "EGP 0". The week is now a slice of his period, and it carries its dates. */
    const wIndex = Math.max(0, Math.floor(ddiff(sp.start, today) / 7));
    const wFrom = dadd(sp.start, wIndex * 7);
    const wTo0 = dadd(wFrom, 6);
    const wTo = wTo0 < sp.end ? wTo0 : sp.end;
    const weekInWindow = !notStarted && !ended && wFrom <= wTo;
    const wDays = weekInWindow ? ddiff(wFrom, wTo) + 1 : 0;
    /* dayAllow x the week's own days, never more than the period has left - so the row can never promise
       money the period does not have, and the daily figure above it always explains it */
    const wPlan = dayAllow * wDays;
    const wAllow = Math.min(wPlan, Math.max(0, left));
    const wCapped = wPlan - wAllow > 0.5;
    const wEndDay = today < wTo ? today : wTo;
    /* exactly the basis the "Spent in the period" row above uses (sumIn: commitment payments and categories
       outside the rhythm are already counted elsewhere), so the two rows can never disagree */
    const wSpent = weekInWindow ? sumIn(wFrom, wEndDay) : 0;
    /* a period of a week or less has no week inside it: the row would only repeat the spent row above */
    const weekIsWhole = weekInWindow && wDays >= sp.days;
    const weekLabel = t('thisWeek') + ' (' + bfmt(wFrom) + ' → ' + bfmt(wTo) + ')';

    /* nothing on this card may render from a partial set of his entries: if the snapshot is not in hand, the
       card says it is loading instead of printing figures */
    if (!Array.isArray(state.expenses) || state.expensesReady !== true) {
      return '<div class="card budCard"><h3>' + t('budgetTitle') + '</h3><div class="budWhat">' + t('budLoading') + '</div></div>';
    }
    /* the card breathes: what he acts on stays visible, everything that explains a figure folds away closed */
    const fold = (id, label, inner) => inner
      ? '<details class="budFold" data-fold="' + id + '"' + (foldState[id] ? ' open' : '') + '><summary>' + label + '</summary><div class="budFoldBody">' + inner + '</div></details>'
      : '';
    const onceBlock = (onceSpent > 0
      ? '<details class="budOnce" data-fold="once"' + (foldState.once ? ' open' : '') + '><summary>' + t(onceAll.length === 1 ? 'plOnceLineOne' : 'plOnceLine').replace('{n}', onceAll.length).replace('{x}', money(onceSpent)) + '</summary>' +
        '<div class="budOnceBody"><div class="accNote">' + t('plOnceToCome').replace('{y}', money(onceSpent)).replace('{d}', sp.days).replace('{s}', money(dailySpread)).replace('{z}', money(onceElapsed)) + '</div>' +
        onceAll.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map(e => '<div class="budOnceRow"><b>' + money(e.amount) + '</b><span>' + esc(e.date || '') + '</span><span>' + esc(window.UI.catName(window.DB.catById(state.cats || [], e.cat))) + '</span></div>').join('') +
        '</div></details>'
      : '<div class="accNote">' + (matchedOnceSpent > 0
        ? t('plOnceAllMatched').replace('{x}', money(matchedOnceSpent)).replace('{n}', matchedOnce.length)
        : t('plOnceNone')) + '</div>');
    const whatIsIn = '<div class="accNote">' + t('plSpentCount').replace('{n}', inPeriod.length) + '</div>' +
      (matchedSpent > 0 ? '<div class="accNote">' + t('plCardExcl').replace('{x}', money(matchedSpent)) + '</div>' : '') +
      onceBlock +
      (rhythmOnlySpent > 0 ? '<div class="accNote">' + t('plRhythmNote').replace('{c}', rhythmNames()).replace('{x}', money(rhythmOnlySpent)) + ' · ' + t('plRhythmCount').replace('{n}', rhythmOuts.length) + '</div>' : '') +
      (todayCounted && dailySpread > 0 ? '<div class="accNote">' + t('plTodayOnceShare').replace('{x}', money(dailySpread)) + '</div>' : '') +
      ((!identitiesOk || !okC || !okD) ? '<div class="accNote up">' + t('budBadSum') + '</div>' : '');
    const weekBlock = (weekIsWhole ? '' :
      row(weekLabel, !weekInWindow
        ? '<span class="budEmpty">' + t('nothingCounted') + '</span>'
        : nw(money(wSpent)) + ' <span class="budOf">' + t('ofWord') + ' ' + money(wAllow) + '</span> · ' +
          nw(wAllow - wSpent >= 0 ? money(wAllow - wSpent) + ' ' + t('leftWord') : t('overToday') + ' ' + money(wSpent - wAllow))) +
      (weekIsWhole || !weekInWindow ? '' : (wCapped
        ? '<div class="accNote">' + t('plWeekCap').replace('{x}', money(wAllow)) + '</div>'
        : (carry > 0.5 && !overPlan ? '<div class="accNote">' + t('plWeekCarryOnly') + '</div>' : ''))));

    /* built line by line so the card reads in the same order it is written */
    const todayText = !todayCounted
      ? '<span class="budEmpty">' + (today < sp.start ? t('nothingCounted') : t('nothingToday')) + '</span>'
      : (tSpentToday === 0
        ? '<span class="budEmpty">' + t('nothingToday') + '</span>'
        : (overPlan > 0
          ? nw(money(tSpentToday))
          : nw(money(tSpentToday)) + ' <span class="budOf">' + t('ofWord') + ' ' + money(availableToday) + '</span> · ' +
            nw(tSpentToday > availableToday ? t('overToday') + ' ' + money(tSpentToday - availableToday) : money(availableToday - tSpentToday) + ' ' + t('leftWord'))));

    let out = '<div class="card budCard">';
    out += '<h3>' + t('budgetTitle') + ' · ' + ((identitiesOk && okC && okD) ? money(dayAllow) : '—') + '</h3>';
    out += '<div class="budWhat">' + t('plBudWhat') + '</div>';
    out += row(t('periodTotal'), money(total) + ' ' + status);
    out += row(t('spentSoFar'), nw(money(spent)) + ' · ' +
      nw(left >= 0 ? money(left) + ' ' + t('leftWord') : t('overToday') + ' ' + money(-left)) +
      (daysLeft > 0 && !ended ? ' · ' + nw(daysLeft + ' ' + t('daysLeftLabel')) : ''));
    out += (pace ? '<div class="budPace ' + paceCls + '">' + pace + '</div>' : '');
    out += row(t('todayBudget'), todayText);
    out += todayBar();
    out += fold('how', t('budFoldHow'), (dailySpread > 0
        ? '<div class="progress" style="text-align:start;margin:0 0 4px;font-size:12px">' +
          t('plSpreadNote').replace('{x}', money(onceSpent)).replace('{d}', sp.days).replace('{y}', money(dailySpread)) + '</div>'
        : '') +
      '<div class="progress" style="text-align:start;margin:0 0 4px;font-size:12px">' + t('derivedHint') + '</div>' +
      '<div class="progress" style="text-align:start;font-size:12.5px">' +
        t('countingFrom') + ' ' + bfmt(sp.start) + ' → ' + bfmt(sp.end) + ' · ' + sp.days + ' ' + t('daysWord') + '</div>');
    out += fold('what', t('budFoldWhat') + ' · ' + inPeriod.length, whatIsIn);
    out += fold('week', t('budFoldWeek'), weekBlock);
    out += fold('save', t('budFoldSave'), (window.Planner ? window.Planner.dailySavingHtml() : ''));
    out += '</div>';
    return out;
  }

  /* ---------- home ---------- */
  function renderHome() {
    const mk = state.mk;
    const list = state.expenses.filter(e => (e.date || '').slice(0, 7) === mk);
    const outList = list.filter(isOut);
    const inList = list.filter(isIn);
    const moveList = list.filter(isMove);
    const sumOf = a => a.reduce((x, e) => x + (Number(e.amount) || 0), 0);
    const total = sumOf(outList), inTotal = sumOf(inList);
    const hasIn = inList.length > 0;
    $('#monthLabel').textContent = monthLabel(mk);
    $('#monthTotal').textContent = money(total);

    const daily = Number(state.dailyBudget || 0);
    let html = '';

    html += budgetBlock();
    if (window.Planner) html += window.Planner.homeCard();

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

    const bal = balances();
    const accs = activeAccounts();
    if (accs.length) {
      let allKnown = true;
      let sumAll = 0;
      let rows = '';
      for (const a of accs) {
        const b = bal.get(a.id);
        if (b.value == null) allKnown = false; else sumAll += b.value;
        let right;
        if (b.hasOpening) {
          right = '<b>' + money(b.value) + '</b>';
        } else if (b.count > 0) {
          // real entries but no opening balance: show what the entries say, never a fake zero
          right = '<b>' + money(b.delta) + ' <button class="linkbtn" data-setbal="' + a.id +
            '" style="font-size:11.5px">' + t('fromEntries') + '</button></b>';
        } else {
          right = '<b><button class="linkbtn" data-setbal="' + a.id + '" style="font-size:13px">' + t('setBalance') + '</button></b>';
        }
        rows += '<div class="stat"><span>' + esc(accLabel(a)) + '</span>' + right + '</div>';
      }
      const un = state.expenses.filter(e => !e.account && !isMove(e)).length +
        state.expenses.filter(e => isMove(e) && (!e.account || !e.toAccount)).length;
      if (un) rows += '<div class="stat"><span>' + t('unassigned') + ' · ' + un + '</span>' +
        '<b><button class="linkbtn" data-assign="1" style="font-size:13px">' + t('assignAll') + ' ' + un + ' ›</button></b></div>';
      html += '<div class="card"><h3>' + t('accounts') + '</h3>' + accountsTotalInner() + rows + '</div>';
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
      const dayOut = items.filter(isOut).reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const dayIn = items.filter(isIn).reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const dayTxt = dayOut > 0 ? money(dayOut) : (dayIn > 0 ? '+' + money(dayIn) : '');
      html += '<div class="dayHead"><span>' + dayLabel(d) + '</span><span' +
        (dayOut > 0 ? '' : ' class="down"') + '>' + dayTxt + '</span></div>';
      for (const e of items) {
        const c = catOf(e.cat);
        if (isMove(e)) {
          html += '<div class="row" data-edit="' + e.id + '">' +
            '<div class="ic" style="background:var(--tile-bg)">⇄</div>' +
            '<div class="rowMain"><div class="rowTitle">' + esc(accountName(e.account)) + ' → ' + esc(accountName(e.toAccount)) + '</div>' +
            '<div class="rowSub">' + esc(e.note || t('transfer')) + '</div></div>' +
            '<div class="rowAmt">' + money(e.amount) + '</div></div>';
          continue;
        }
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
    $('#view').querySelectorAll('[data-setbal]').forEach(b => b.addEventListener('click', async ev => {
      ev.stopPropagation();
      const a = state.accounts.find(x => x.id === b.dataset.setbal);
      const current = (() => { const bb = balances().get(a.id); return bb && bb.value != null ? bb.value : null; })();
      const v = prompt(t('setBalanceNow') + ' — ' + accLabel(a), current == null ? '' : current);
      if (v === null) return;
      const num = parseFloat(String(v).replace(/[^\d.-]/g, ''));
      if (isNaN(num)) return;
      // what he types becomes the balance he has right now: keep the entries, store the difference as the opening offset
      const bb = balances().get(a.id);
      const delta = bb ? Number(bb.delta) || 0 : 0;
      a.opening = num - delta;
      a.adjust = { at: window.DB.todayStr(), balance: num };
      await window.DB.putAccount(a);
      await refresh();
      toast(t('balanceSet') + ' ' + money(num));
    }));
    const asg = $('#view').querySelector('[data-assign]');
    if (asg) asg.addEventListener('click', ev => { ev.stopPropagation(); pickAccount(t('assign'), async id => {
      const rows = state.expenses.filter(e => !e.account || (isMove(e) && !e.toAccount));
      for (const e of rows) {
        const upd = Object.assign({}, e, { account: e.account || id });
        if (isMove(e) && !e.toAccount) upd.toAccount = id === e.account ? (activeAccounts().find(a => a.id !== id) || {}).id : id;
        await window.DB.putExpense(upd);
      }
      await refresh();
      toast(rows.length + ' ' + t('movedEntries'));
    }); });

    const pl = $('#view').querySelector('[data-plan]');
    if (pl) pl.addEventListener('click', ev => { ev.stopPropagation(); window.Planner.open(); });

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
  /* the refund target chosen in the sheet. save() is a separate function, so the choice cannot live inside
     openSheet - it did, and reading it from save() threw after the button was set to "Saving...", which is why
     the save never came back. */
  let refundChoice = null;

  const catKind = c => c.kind || 'out';
  function chipsHtml(dir, selected) {
    return state.cats.filter(c => catKind(c) === dir).map(c =>
      '<button class="chip' + (c.id === selected ? ' on' : '') + '" data-cat="' + c.id + '">' + c.e + ' ' + esc(catName(c)) + '</button>').join('');
  }

  /* ---------- navigation stack ---------- */
  const stack = [];

  function navPush(entry) {
    stack.push(entry);
    try { history.pushState({ depth: stack.length }, ''); } catch (e) {}
  }
  let backPending = false;
  function navBack() {
    // only walk history when the entry on top is exactly the one we pushed; never leave the app by accident
    if (backPending) return;            // one back at a time: a double tap must not walk past the app
    const top = history.state && history.state.depth;
    if (stack.length && top === stack.length) { backPending = true; history.back(); return; }
    stack.length = 0;
  }
  /* every page has its own address, so a reload - his phone's, or the app's own build-update reload -
     lands him back where he was instead of dumping him on Home */
  const ROUTES = ['home', 'insights', 'plan', 'import', 'settings'];
  function routeInAddress(name) {
    try {
      const base = location.pathname + location.search;
      history.replaceState(history.state, '', name === 'home' ? base : base + '#' + name);
    } catch (e) {}
  }
  function routeFromAddress() {
    const h = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return ROUTES.indexOf(h) > -1 ? h : 'home';
  }
  function setTab(name) {
    state.tab = name;
    render();
    routeInAddress(name);
    window.scrollTo(0, 0);
  }
  function goTab(name) {
    if (name === state.tab && stack.length === 0) return;
    const n = stack.length;
    if (n > 0) {
      // leaving a deeper level through the tab bar: drop every level we pushed, then land on the tab
      stack.length = 0;
      try { history.go(-n); } catch (e) {}
      setTimeout(() => {
        setTab(name);
        if (name !== 'home') navPush({ type: 'tab', from: 'home' });
      }, 60);
      return;
    }
    setTab(name);
    if (name !== 'home') navPush({ type: 'tab', from: 'home' });
  }

  function hideModals() {
    document.body.style.overflow = '';
    const sh = $('#sheet');
    if (sh) { sh.classList.add('hidden'); sh.innerHTML = ''; }
    const v = $('#viewer');
    if (v) { v.classList.add('hidden'); v.innerHTML = ''; }
    pendingReceipt = null;
    editing = null;
  }
  function openModal() {
    if (document.body.style.overflow === 'hidden') return;  // already a modal level
    document.body.style.overflow = 'hidden';
    navPush({ type: 'modal' });
  }
  // closing by X, backdrop or after saving gives the history entry back
  function closeSheet() {
    if (document.body.style.overflow !== 'hidden') return;   // already closed: a second call must not walk history again
    hideModals();
    navBack();
  }

  window.addEventListener('popstate', () => {
    backPending = false;
    const e = stack.pop();
    if (!e) return;                       // nothing of ours left: the app may leave
    if (e.type === 'modal') { hideModals(); return; }
    if (e.type === 'tab') { setTab(e.from || 'home'); return; }
    if (e.type === 'review') { if (window.Pages && window.Pages.cancelReview) window.Pages.cancelReview(); return; }
    if (e.type === 'statement') { setTab('import'); return; }
    if (e.type === 'plan') { setTab('home'); return; }
  });

  function openSheet(exp, startDir) {
    editing = exp || null;
    pendingReceipt = null;
    const s = $('#sheet');
    const amount = exp ? exp.amount : '';
    const date = exp ? exp.date : window.DB.todayStr();
    let dir0 = exp ? (exp.dir || 'out') : (startDir || 'out');
    const accs = activeAccounts();
    let acc = exp ? (exp.account || (accs[0] && accs[0].id)) : (window.UI.state.lastAccount || (accs[0] && accs[0].id));
    let toAcc = exp && exp.toAccount ? exp.toAccount : (accs.find(a => a.id !== acc) || {}).id;
    const cat = exp ? exp.cat : (dir0 === 'in' ? 'salary' : 'food');

    const accChips = (sel) => accs.map(a =>
      '<button class="chip' + (a.id === sel ? ' on' : '') + '" data-acc="' + a.id + '">' + esc(accLabel(a)) + '</button>').join('');

    s.innerHTML = '<div class="sheetInner"><div class="grab"></div>' +
      '<div class="sheetHead"><div class="sheetTitle"><span id="sheetTitle">' + (exp ? t('editEntry') : (dir0 === 'in' ? t('addIncome') : dir0 === 'move' ? t('transfer') : t('addExpense'))) + '</span>' +
      '<button class="sheetX" data-close aria-label="close">✕</button></div></div>' +
      '<div class="seg" id="seg">' +
      '<button data-dir="out" class="' + (dir0 === 'out' ? 'on' : '') + '">' + t('spent') + '</button>' +
      '<button data-dir="in" class="' + (dir0 === 'in' ? 'on' : '') + '">' + t('received') + '</button>' +
      '<button data-dir="move" class="' + (dir0 === 'move' ? 'on' : '') + '">' + t('transfer') + '</button></div>' +
      '<input id="amt" class="amountInput" inputmode="decimal" placeholder="0" value="' + (amount || '') + '">' +
      '<div class="cur">' + state.currency + '</div>' +
      '<div id="accBlock"><label class="f">' + (dir0 === 'move' ? t('from') : t('account')) + '</label>' +
      '<div class="chips" id="accChips">' + accChips(acc) + '</div></div>' +
      '<div id="toBlock" style="' + (dir0 === 'move' ? '' : 'display:none') + '"><label class="f">' + t('to') + '</label>' +
      '<div class="chips" id="toChips">' + accChips(toAcc) + '</div></div>' +
      '<div id="catBlock" style="' + (dir0 === 'move' ? 'display:none' : '') + '"><label class="f">' + t('category') + '</label>' +
      '<div class="chips" id="chips">' + chipsHtml(dir0, cat) + '</div></div>' +
      '<div id="moveHint" class="progress" style="' + (dir0 === 'move' ? '' : 'display:none') + '">' + t('transferHint') + '</div>' +
      '<div id="refundBlock" style="display:none">' +
        '<label class="f">' + t('refundOf') + '</label>' +
        '<input id="refundFilter" class="inp" placeholder="' + t('refundFilterHint') + '">' +
        '<div class="planPickList" id="refundList"></div>' +
        '<label class="f">' + t('refundAmountLabel') + '</label>' +
        '<input id="refundAmt" class="inp" inputmode="decimal" placeholder="' + t('refundAmountHint') + '">' +
        '<div class="progress" id="refundChosen" style="text-align:start;margin:4px 0 0;font-size:11.5px"></div>' +
      '</div>' +
      '<label class="f">' + t('date') + '</label>' +
      '<input id="date" class="inp" type="date" value="' + date + '">' +
      '<label class="f">' + t('note') + '</label>' +
      '<input id="note" class="inp" placeholder="' + t('note') + '" value="' + esc(exp ? exp.note : '') + '">' +
      '<label class="planCheck" id="onceBlock" style="margin:8px 0 2px' + (dir0 === 'move' ? ';display:none' : '') + '">' +
        '<input type="checkbox" id="onceChk"' + (exp && exp.once ? ' checked' : '') + '> ' + t('plOnce') + '</label>' +
      '<div class="progress" id="onceHint" style="text-align:start;margin:0 0 6px;font-size:11.5px' + (exp && exp.once ? '' : ';display:none') + '">' + t('plOnceHint') + '</div>' +
      '<label class="planCheck" id="commitBlock" style="margin:0 0 2px' + (dir0 === 'move' ? ';display:none' : '') + '">' +
        '<input type="checkbox" id="commitChk"' + (exp && (window.UI.state.plan ? ((window.UI.state.plan.fixed || []).some(f => f && f.fromEntry === exp.id)) : false) ? ' checked' : '') + '> ' + t('plIsCommitment') + '</label>' +
      '<div class="progress" style="text-align:start;margin:0 0 6px;font-size:11.5px">' + t('plIsCommitmentHint') + '</div>' +
      '<div id="recBlock" style="' + (dir0 === 'move' ? 'display:none' : '') + '">' +
      '<label class="f">' + t('receipt') + '</label>' +
      '<div class="recWrap"><div class="recBox" id="recBox">' + t('addPhoto') + '</div>' +
      '<img class="recPrev hidden" id="recPrev" alt=""></div>' +
      '<input id="recFile" type="file" accept="image/*" capture="environment" style="display:none"></div>' +
      '<button class="btn" id="saveBtn">' + t('save') + '</button>' +
      (exp ? '<div class="btnRow"><button class="btn ghost" data-close>' + t('cancel') + '</button>' +
        '<button class="btn danger" id="delBtn">' + t('delete') + '</button></div>' : '') +
      '</div>';

    s.classList.remove('hidden');
    openModal();
    setTimeout(() => { const a = $('#amt'); if (a) a.focus(); }, 120);

    s.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
    if (!s.dataset.backdropBound) {
      s.dataset.backdropBound = '1';
      s.addEventListener('click', ev => { if (ev.target === s) closeSheet(); });
    }

    const wireChips = (sel, onPick) => {
      s.querySelectorAll(sel + ' [data-cat]').forEach(b => b.addEventListener('click', () => {
        s.querySelectorAll(sel + ' [data-cat]').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        if (onPick) onPick(b.dataset.cat);
      }));
    };
    wireChips('#chips');

    /* ---------- refunds: which expense is this money coming back from ---------- */
    refundChoice = exp && exp.refundOf ? exp.refundOf : null;
    if (exp && exp.refundAmount != null && $('#refundAmt')) $('#refundAmt').value = String(exp.refundAmount);
    const refundOf = () => refundChoice;
    const refundListEl = $('#refundList');
    const refundAmtEl = $('#refundAmt');
    const refundChosenEl = $('#refundChosen');
    const isRefundCat = () => dir0 === 'in' && (($('#chips .chip.on') || {}).dataset || {}).cat === 'refund';
    const refundSumsMap = window.Planner && window.Planner.refundSums ? window.Planner.refundSums(state.expenses) : {};
    const refunded = id => Number(refundSumsMap[id] || 0);
    function refundTargets() {
      const q = String(($('#refundFilter') || {}).value || '').trim().toLowerCase();
      /* the original amounts, not the netted ones: he is choosing what he paid, and a fully refunded expense
         should still read as what it cost, with a tag saying how much of it already came back */
      const rows = state.expenses.filter(isOut).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
      if (!q) return rows.slice(0, 60);
      return rows.filter(e => {
        const label = (window.UI.catName(window.DB.catById(state.cats, e.cat)) || '').toLowerCase();
        return String(e.amount).indexOf(q) > -1 || label.indexOf(q) > -1 || String(e.date).indexOf(q) > -1 || String(e.note || '').toLowerCase().indexOf(q) > -1;
      }).slice(0, 60);
    }
    function paintChosen() {
      if (!refundChosenEl) return;
      const target = state.expenses.find(x => x.id === refundOf());
      refundChosenEl.textContent = target
        ? t('refundChosen').replace('{x}', money(target.amount)).replace('{c}', window.UI.catName(window.DB.catById(state.cats, target.cat))).replace('{d}', target.date)
        : '';
    }
    function paintRefundList() {
      if (!refundListEl) return;
      const rows = refundTargets();
      refundListEl.innerHTML = rows.map(e =>
        '<button class="planPickRow' + (e.id === refundOf() ? ' on' : '') + '" data-refund="' + esc(e.id) + '">' +
          '<b class="nw">' + (e.id === refundOf() ? '<span class="pk">✓</span>' : '') + money(e.amount) + '</b>' +
          '<span class="pd">' + esc(e.date) + '</span>' +
          '<span class="pm"><span class="pc">' + esc(window.UI.catName(window.DB.catById(state.cats, e.cat))) + '</span>' +
          (String(e.note || '').trim() ? '<span class="pn">' + esc(String(e.note).trim()) + '</span>' : '') +
          (refunded(e.id) > 0 ? '<span class="po on">' + t('refundAlready') + ' ' + money(refunded(e.id)) + '</span>' : '') +
          '</span></button>').join('') || '<div class="progress" style="text-align:start;padding:8px 10px">' + t('refundNone') + '</div>';
      refundListEl.querySelectorAll('[data-refund]').forEach(b => b.addEventListener('click', () => {
        refundChoice = b.dataset.refund;
        const target = state.expenses.find(x => x.id === refundChoice);
        if (refundAmtEl && !String(refundAmtEl.value || '').trim() && target) {
          const left = Math.max(0, (Number(target.amount) || 0) - refunded(target.id));
          const amt = parseAmount($('#amt').value) || 0;
          refundAmtEl.value = String(amt ? Math.min(amt, left) : left);
        }
        paintRefundList();
      }));
      paintChosen();
    }
    function showRefundBlock() {
      const blk = $('#refundBlock');
      if (!blk) return;
      const on = isRefundCat();
      blk.style.display = on ? '' : 'none';
      if (on) paintRefundList();
    }
    wireChips('#chips', () => showRefundBlock());
    if ($('#refundFilter')) $('#refundFilter').addEventListener('input', paintRefundList);
    showRefundBlock();

    s.querySelectorAll('#accChips [data-acc]').forEach(b => b.addEventListener('click', () => {
      s.querySelectorAll('#accChips [data-acc]').forEach(x => x.classList.remove('on'));
      b.classList.add('on'); acc = b.dataset.acc;
      if (acc === toAcc) { const other = accs.find(a => a.id !== acc); if (other) toAcc = other.id; renderTo(); }
    }));
    const renderTo = () => {
      const box = $('#toChips');
      if (!box) return;
      box.innerHTML = accs.map(a => '<button class="chip' + (a.id === toAcc ? ' on' : '') + '" data-to="' + a.id + '">' + esc(accLabel(a)) + '</button>').join('');
      box.querySelectorAll('[data-to]').forEach(b => b.addEventListener('click', () => {
        box.querySelectorAll('[data-to]').forEach(x => x.classList.remove('on'));
        b.classList.add('on'); toAcc = b.dataset.to;
      }));
    };
    renderTo();

    s.querySelectorAll('#seg button').forEach(b => b.addEventListener('click', () => {
      s.querySelectorAll('#seg button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      const d = b.dataset.dir;
      dir0 = d;
      const st0 = $('#sheetTitle');
      if (st0 && !exp) st0.textContent = d === 'in' ? t('addIncome') : d === 'move' ? t('transfer') : t('addExpense');
      $('#catBlock').style.display = d === 'move' ? 'none' : '';
      $('#toBlock').style.display = d === 'move' ? '' : 'none';
      $('#moveHint').style.display = d === 'move' ? '' : 'none';
      $('#recBlock').style.display = d === 'move' ? 'none' : '';
      $('#accBlock').querySelector('label').textContent = d === 'move' ? t('from') : t('account');
      if (d !== 'move') {
        const first = state.cats.filter(c => catKind(c) === d)[0];
        $('#chips').innerHTML = chipsHtml(d, first ? first.id : null);
        wireChips('#chips', () => showRefundBlock());
        showRefundBlock();
      }
    }));

    const box = $('#recBox'), prev = $('#recPrev'), file = $('#recFile');
    if (box) {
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
    }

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

    $('#saveBtn').addEventListener('click', () => save(dir0, acc, toAcc));
    if (exp) $('#delBtn').addEventListener('click', async () => {
      if (!confirm(t('confirmDelete'))) return;
      const keep = Object.assign({}, exp);
      const rec = exp.receiptId ? await window.DB.getReceipt(exp.receiptId) : null;
      await window.DB.delExpense(exp.id);
      closeSheet();
      await refresh();
      toast(t('deletedOne'), {
        label: t('undo'),
        run: async () => {
          await window.DB.putExpense(keep);
          if (rec && rec.blob) await window.DB.putReceipt(keep.id, rec.blob);
          await refresh();
        }
      });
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

  function parseAmount(v) {
    let s = String(v || '').trim().replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    const lastC = s.lastIndexOf(','), lastD = s.lastIndexOf('.');
    if (lastC > -1 && lastD > -1) s = lastC > lastD ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lastC > -1) s = (s.length - lastC - 1 === 3 && s.length > 4) ? s.replace(/,/g, '') : s.replace(',', '.');
    return parseFloat(s);
  }

  function fieldError(id, msg) {
    const el = $('#' + id);
    if (!el) return;
    el.style.outline = '2px solid var(--danger)';
    let hint = $('#err-' + id);
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'err-' + id;
      hint.style.cssText = 'color:var(--danger);font-size:13px;margin:-6px 0 10px 2px';
      el.parentNode.insertBefore(hint, el.nextSibling);
    }
    hint.textContent = msg;
    el.focus();
  }
  function clearError(id) {
    const el = $('#' + id), hint = $('#err-' + id);
    if (el) el.style.outline = '';
    if (hint) hint.remove();
  }

  async function save(dir, account, toAccount) {
    try { return await saveInner(dir, account, toAccount); }
    finally {
      save._busy = false;
      const b = $('#saveBtn');                    // a throw must never leave the button stuck on "Saving..."
      if (b) { b.disabled = false; b.textContent = t('save'); }
    }
  }
  async function saveInner(dir, account, toAccount) {
    if (save._busy) return;                       // no double submit
    const btn = $('#saveBtn');
    const amt = parseAmount($('#amt').value);
    if (!amt || amt <= 0) { fieldError('amt', t('errAmount')); return; }
    if (dir === 'move' && (!account || !toAccount || account === toAccount)) { toast(t('errSameAccount')); return; }
    const dateVal = $('#date').value;
    if (!dateVal) { fieldError('date', t('errDate')); return; }
    save._busy = true;
    if (btn) { btn.disabled = true; btn.textContent = t('saving'); }
    const catEl = $('#chips .chip.on');
    const row = {
      amount: amt,
      dir: dir || 'out',
      account: account || (activeAccounts()[0] && activeAccounts()[0].id) || null,
      toAccount: dir === 'move' ? (toAccount || null) : null,
      cat: dir === 'move' ? 'transfer' : (catEl ? catEl.dataset.cat : 'other'),
      note: ($('#note').value || '').trim(),
      date: dateVal,
      once: dir === 'out' && !!(document.querySelector('#onceChk') || {}).checked
    };
    if (dir === 'in' && (catEl ? catEl.dataset.cat : '') === 'refund') {
      const refAmt = parseAmount(($('#refundAmt') || {}).value) || amt;
      const target = refundChoice ? state.expenses.find(x => x.id === refundChoice) : null;
      row.refundOf = refundChoice || null;
      /* never more than came back, and never more than the expense cost */
      row.refundAmount = refundChoice ? Math.min(refAmt, amt, (target && target.amount) || refAmt) : null;
    }
    let saved;
    if (editing) {
      saved = await window.DB.putExpense(Object.assign({}, editing, row));
    } else {
      saved = await window.DB.addExpense(Object.assign({ source: 'manual' }, row, { ts: Date.now() }));
    }
    /* a monthly commitment can be born from the entry itself: no second form, no number typed twice */
    try {
      const chk = document.querySelector('#commitChk');
      const want = row.dir === 'out' && !!(chk && chk.checked);
      const fixed = (await window.DB.get('planFixed', [])) || [];
      const existing = fixed.find(f => f && f.fromEntry === saved.id);
      const mk = (saved.date || '').slice(0, 7);
      const name = (row.note || window.UI.catName(window.DB.catById(state.cats, row.cat)) || '').trim();
      if (want) {
        if (existing) { existing.name = name; existing.amount = saved.amount; }
        else {
          const picked = {};
          picked[mk] = [saved.id];
          fixed.push({ id: 'fe-' + saved.id, name, amount: saved.amount, monthly: true, mk, fromEntry: saved.id, picked });
        }
        await window.DB.set('planFixed', fixed);
      } else if (existing) {
        /* his payment stays exactly as it is - only the commitment stops existing, and he is told first */
        if (confirm(t('plCommitRemoveConfirm').replace('{n}', existing.name))) {
          await window.DB.set('planFixed', fixed.filter(f => f !== existing));
        }
      }
    } catch (e) {}
    if (pendingReceipt) {
      await window.DB.putReceipt(saved.id, pendingReceipt);
      await window.DB.putExpense(Object.assign({}, saved, { receiptId: saved.id }));
    }
    save._busy = false;
    if (row.account) { window.UI.state.lastAccount = row.account; window.DB.set('lastAccount', row.account).catch(() => {}); }
    closeSheet();
    state.mk = (saved.date || '').slice(0, 7);
    await refresh();
    toast(editing ? t('updated') : t('saved'));
  }

  function pickAccount(title, cb) {
    const s = $('#sheet');
    s.innerHTML = '<div class="sheetInner"><div class="grab"></div>' +
      '<div class="sheetHead"><div class="sheetTitle"><span>' + esc(title) + '</span><button class="sheetX" data-close aria-label="close">✕</button></div></div>' +
      '<div class="chips" id="pickChips">' + activeAccounts().map(a =>
        '<button class="chip" data-pick="' + a.id + '">' + esc(accLabel(a)) + '</button>').join('') + '</div></div>';
    s.classList.remove('hidden');
    openModal();
    s.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
    s.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      closeSheet();
      cb(b.dataset.pick);
    }));
  }

  function viewReceipt(id) {
    window.DB.getReceipt(id).then(r => {
      if (!r || !r.blob) return;
      const v = $('#viewer');
      v.innerHTML = '<button class="close">✕</button><img alt="receipt">';
      v.querySelector('img').src = URL.createObjectURL(r.blob);
      v.classList.remove('hidden');
      openModal();
      v.querySelector('.close').addEventListener('click', closeSheet);
      v.addEventListener('click', ev => { if (ev.target === v) closeSheet(); }, { once: true });
    });
  }

  let routedOnce = false;
  async function refresh() {
    await load();
    render();
  }

  function render() {
    if (!routedOnce) { routedOnce = true; state.tab = routeFromAddress(); }   // a reload lands where he was
    applyTheme();                                                             // its label follows the language
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === state.tab));
    const monthTabs = state.tab === 'home' || state.tab === 'insights';
    const pm = $('#prevM'), nm = $('#nextM');
    if (pm) pm.style.visibility = monthTabs ? 'visible' : 'hidden';
    if (nm) nm.style.visibility = monthTabs ? 'visible' : 'hidden';
    $('#fab').style.display = state.tab === 'settings' ? 'none' : 'grid';
    if (state.tab === 'home') renderHome();
    else if (state.tab === 'insights') window.Pages.renderInsights();
    else if (state.tab === 'plan') window.Planner.render();
    else if (state.tab === 'import') window.Pages.renderImport();
    else window.Pages.renderSettings();
  }

  window.UI = { state, load, render, refresh, toast, openSheet, viewReceipt, money, esc, catOf, catName, monthLabel, dayLabel, closeSheet, pickAccount, balances, accountsTotal, accountsTotalCard, activeAccounts, accountName, accLabel, isIn, isOut, isMove, goTab, setTab, routeInAddress, navPush, navBack, stack, budgetBlock, themeChoice, themeEffective, themeLabel, applyTheme, setTheme, paletteChoice, paletteLabel, setPalette, openThemeSheet, closeThemeSheet, PALETTES };
})();

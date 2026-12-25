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
  const thisMonth = () => todayStr().slice(0, 7);
  function daysInMonth(mk) { const p = mk.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }

  /* ---------- settings (his to set; nothing here touches an entry) ---------- */
  async function settings() {
    return {
      monthly: Number(await window.DB.get('planMonthly', 0)) || 0,
      income: Number(await window.DB.get('planIncome', 0)) || 0,
      cats: (await window.DB.get('planCats', {})) || {},
      fixed: (await window.DB.get('planFixed', [])) || []
    };
  }
  async function saveSettings(s) {
    if (s.monthly !== undefined) await window.DB.set('planMonthly', Number(s.monthly) || 0);
    if (s.income !== undefined) await window.DB.set('planIncome', Number(s.income) || 0);
    if (s.cats !== undefined) await window.DB.set('planCats', s.cats || {});
    if (s.fixed !== undefined) await window.DB.set('planFixed', s.fixed || []);
  }

  /* Same classification the rest of the app uses: a transfer between his own pots is not spending. */
  function isOut(e) { const d = e.dir || 'out'; return d !== 'in' && d !== 'move' && (e.cat || '') !== 'transfer'; }
  function isIn(e) { return (e.dir || 'out') === 'in'; }
  const sum = a => a.reduce((x, e) => x + (Number(e.amount) || 0), 0);

  function monthSplit(expenses, mk) {
    const outs = [], ins = [];
    for (const e of expenses) {
      if ((e.date || '').slice(0, 7) !== mk) continue;
      if (isOut(e)) outs.push(e); else if (isIn(e)) ins.push(e);
    }
    return { outs, ins };
  }
  function byCat(outs, cats) {
    const m = new Map();
    for (const e of outs) m.set(e.cat || 'other', (m.get(e.cat || 'other') || 0) + (Number(e.amount) || 0));
    return [...m.entries()].map(([id, total]) => ({ id, total, cat: window.DB.catById(cats, id) })).sort((a, b) => b.total - a.total);
  }
  /* a cap suggestion taken from his own spending in the same category, not from a rule of thumb */
  function suggestion(expenses, catId, mk) {
    const seen = [];
    for (let i = 1; i <= 3; i++) {
      const k = window.DB.shiftMonth(mk, -i);
      const s = sum(monthSplit(expenses, k).outs.filter(e => (e.cat || 'other') === catId));
      if (s > 0) seen.push(s);
    }
    if (!seen.length) return null;
    return Math.round(seen.reduce((a, b) => a + b, 0) / seen.length);
  }

  /* ---------- the arithmetic ---------- */
  function compute(expenses, cats, mk, plan) {
    const td = todayStr(), nowMk = td.slice(0, 7);
    const dim = daysInMonth(mk);
    const isNow = mk === nowMk;
    const isPast = mk < nowMk;
    const elapsed = isNow ? Number(td.slice(8, 10)) : (isPast ? dim : 0);
    const sp = monthSplit(expenses, mk);
    const spent = sum(sp.outs), incomeIn = sum(sp.ins);
    const daysLeft = Math.max(0, dim - elapsed);
    const rate = elapsed > 0 ? spent / elapsed : 0;
    const projected = isNow ? spent + rate * daysLeft : spent;
    const income = sp.ins.length ? incomeIn : (plan.income || 0);
    const incomeSrc = sp.ins.length ? 'recorded' : (plan.income > 0 ? 'set' : 'none');
    const budget = plan.monthly || 0;
    const savings = income > 0 ? income - projected : null;
    const savingsAtBudget = (income > 0 && budget > 0) ? income - budget : null;
    const enough = spent > 0 && sp.outs.length >= 5 && elapsed >= 5;
    const catRows = byCat(sp.outs, cats);
    const fixed = Array.isArray(plan.fixed) ? plan.fixed : [];
    const fixedMonthly = fixed.filter(f => f && f.monthly).reduce((a, f) => a + (Number(f.amount) || 0), 0);
    const fixedThisMonth = fixed.filter(f => f && (f.monthly || f.mk === mk)).reduce((a, f) => a + (Number(f.amount) || 0), 0);
    const last = monthSplit(expenses, window.DB.shiftMonth(mk, -1));
    const lastSpent = sum(last.outs);
    return {
      mk, dim, isNow, isPast, elapsed, daysLeft, spent, incomeIn, income, incomeSrc, budget,
      rate, projected, savings, savingsAtBudget, enough, cats: catRows, top: catRows[0] || null, count: sp.outs.length,
      fixed, fixedMonthly, fixedThisMonth, lastSpent,
      canSpend: income > 0 ? income - fixedThisMonth : null,
      savingAtLast: (income > 0 && lastSpent > 0) ? income - lastSpent : null,
      savingNet: (income > 0 ? income - projected - fixedThisMonth : null)
    };
  }

  /* ---------- the card on Home ---------- */
  function homeCard() {
    const st = window.UI.state;
    if (!st.plan) return '';
    const r = compute(st.expenses, st.cats, st.mk, st.plan);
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
        body += '<div class="planSave">💰 ' + t('plSaved') + ' <b>' + money(r.savingNet) + '</b> ' + t('plSavedPct') + ' ' + money(r.income) +
          (r.fixedThisMonth > 0 ? ' · ' + t('plMinusFixed') + ' ' + money(r.fixedThisMonth) : '') + '</div>';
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
    const mk = st.mk || thisMonth();
    const r = compute(st.expenses, st.cats, mk, st.plan);
    const row = (label, value) => '<div class="budRow"><div class="budLabel">' + label + '</div><div class="budVal">' + value + '</div></div>';

    if (!r.isNow && !r.isPast) return '';
    if (!r.spent) return '<div class="accNote">' + t('plNothingYet') + '</div>';

    if (r.incomeSrc === 'none') {
      return row(t('plSaveNow'), '<span class="budEmpty">' + t('plNoIncomeShort') + '</span>') +
        '<div class="accNote">' + t('plIncomeNone') + '</div>';
    }
    if (!r.enough) {
      return row(t('plSaveNow'), '<span class="budEmpty">' + t('plTooLittleShort') + '</span>') +
        '<div class="accNote">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    }
    const save = r.isPast ? (r.income - r.spent - r.fixedThisMonth) : r.savingNet;
    const sign = save >= 0 ? '' : '-';
    return row(t('plSaveNow'),
        '<b class="nw ' + (save >= 0 ? 'down' : 'up') + '">' + sign + money(Math.abs(save)) + '</b>' +
        ' <span class="budOf">' + t('plSavedPct') + ' ' + money(r.income) + '</span>') +
      '<div class="accNote">' + t('plRatePre') + ' ' + money(r.spent) + ' ' + t('plInWord') + ' ' + r.elapsed + ' ' +
        t('plDaysWord') + ' = ' + money(r.rate) + ' ' + t('plPerDayIs') +
        (r.isNow && r.daysLeft > 0 ? ' · ' + r.daysLeft + ' ' + t('plDaysWord') + ' ' + t('plRestLine') + ' → ' + t('plProjected') + ' ' + money(r.projected) : '') +
        (r.fixedThisMonth > 0 ? ' · ' + t('plMinusFixed') + ' ' + money(r.fixedThisMonth) : '') +
        (r.isPast ? ' · ' + t('plPastShort') : '') + '</div>';
  }

  /* ---------- the responsibilities he types in, and the subtraction ---------- */
  function tag(txt, kind) { return '<span class="planTag ' + kind + '">' + txt + '</span>'; }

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
        '<button class="linkbtn planDel" data-fdel="' + esc(f.id) + '" aria-label="' + t('plRespRemove') + '">✕</button></div>';
    }
    html += '<div class="planAdd"><input id="plFName" class="inp" placeholder="' + t('plRespName') + '">' +
      '<input id="plFAmt" class="inp" inputmode="decimal" placeholder="' + t('plRespAmount') + '">' +
      '<button class="btn sm" id="plFAdd">' + t('plRespAdd') + '</button></div>' +
      '<label class="planCheck"><input type="checkbox" id="plFMonthly" checked> ' + t('plRespMonthly') + '</label>' +
      '</div>';
    return html;
  }

  function ledgerCard(r) {
    const money2 = n => (n == null ? '—' : money(n));
    let html = '<div class="card"><h3>' + t('plLedgerTitle') + '</h3>';
    const line = (label, value, tagHtml, cls) => '<div class="planStep planLedger"><span>' + label + ' ' + (tagHtml || '') + '</span>' +
      '<b class="' + (cls || '') + '">' + value + '</b></div>';

    html += line(t('plLdIncome'), r.income > 0 ? money(r.income) : '—',
      tag(r.incomeSrc === 'recorded' ? t('plTagRecords') : (r.incomeSrc === 'set' ? t('plTagTyped') : ''), r.incomeSrc === 'recorded' ? 'rec' : 'typed'));
    html += line(t('plLdFixed'), money(r.fixedThisMonth), r.fixedThisMonth ? tag(t('plTagTyped'), 'typed') : '', '');
    html += line(t('plLdCanSpend'), money2(r.canSpend), '', 'down');
    if (r.lastSpent > 0) {
      html += line(t('plLdLast'), money(r.lastSpent), tag(t('plTagRecords'), 'rec'), '');
      html += line(t('plLdSaving'), money2(r.savingAtLast), '', r.savingAtLast != null && r.savingAtLast < 0 ? 'up' : 'down');
    } else {
      html += '<div class="accNote">' + t('plLdNoLast') + '</div>';
    }
    if (r.savings !== null && r.enough && r.isNow) {
      html += line(t('plLdPace'), money(r.savings - r.fixedThisMonth), '', (r.savings - r.fixedThisMonth) < 0 ? 'up' : 'down');
    }
    if (r.incomeSrc === 'none') html += '<div class="accNote up">' + t('plIncomeNone') + '</div>';
    html += '<div class="accNote">' + t('plLdNote') + '</div></div>';
    return html;
  }

  /* ---------- the planner screen ---------- */
  function open() {
    window.UI.state.tab = 'plan';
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
      (r.budget > 0 ? '<div class="accNote">' + t('plBudgetPerDay') + ' ' + money(r.budget / r.dim) + ' ' + t('plADay') + '</div>' : '') +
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
    else if (r.incomeSrc === 'set') html += '<div class="planStep">' + t('plIncomeSet') + ': <b>' + money(r.income) + '</b></div>';
    else html += '<div class="planStep up">' + t('plIncomeNone') + '</div>';

    if (!r.spent) {
      html += '<div class="planStep">' + t('plNothingYet') + '</div></div>';
      return html;
    }
    html += '<div class="planStep">' + t('plRatePre') + ' <b>' + money(r.spent) + '</b> ' + t('plInWord') + ' <b>' +
      r.elapsed + ' ' + t('plDaysWord') + '</b> → <b>' + money(r.rate) + '</b> ' + t('plPerDayIs') + '</div>';
    if (r.isNow && r.daysLeft > 0) {
      html += '<div class="planStep">' + r.daysLeft + ' ' + t('plDaysWord') + ' ' + t('plRestLine') + ' × ' + money(r.rate) +
        ' = <b>' + money(r.rate * r.daysLeft) + '</b></div>';
    }
    html += '<div class="planStep">' + t('plProjected') + ' <b>' + money(r.projected) + '</b></div>';

    if (!r.enough) {
      html += '<div class="planThin">' + t('plThinLong').replace('{n}', r.count).replace('{d}', r.elapsed) + '</div>';
    } else if (r.savings !== null) {
      const pct = r.income > 0 ? Math.round((r.savings / r.income) * 100) : 0;
      html += '<div class="planResult"><span>' + t('plSaved') + '</span><b class="' + (r.savings >= 0 ? 'down' : 'up') + '">' +
        money(r.savings) + '</b><small>' + pct + '% ' + t('plOfIncome') + ' ' + money(r.income) + '</small></div>';
    }
    if (r.fixedThisMonth > 0 && r.savings !== null) {
      html += '<div class="planStep">' + t('plSaveNet') + ': <b>' + money(r.savingNet) + '</b> (' + t('plMinusFixed') + ' ' + money(r.fixedThisMonth) + ')</div>';
    }
    if (r.savingsAtBudget !== null) {
      html += '<div class="planStep">' + t('plAtBudget') + ' ' + money(r.budget) + ' ' + t('plBudgetWord') + ': ' +
        t('plWouldSave') + ' <b>' + money(r.savingsAtBudget) + '</b></div>';
    }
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

  function capsCard(r) {
    if (!r.cats.length) return '';
    let html = '<div class="card"><h3>' + t('plCatsTitle') + '</h3><div class="progress" style="text-align:start">' + t('plCatsHint') + '</div>';
    for (const c of r.cats.slice(0, 10)) {
      const cap = Number(window.UI.state.plan.cats[c.id] || 0);
      const sug = suggestion(window.UI.state.expenses, c.id, r.mk);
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
    const r = compute(st.expenses, st.cats, st.mk, st.plan);

    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
    $('#monthLabel').textContent = window.UI.monthLabel(st.mk);
    $('#monthTotal').textContent = money(r.spent);
    $('#fab').style.display = 'none';
    const pm = $('#prevM'), nm = $('#nextM');
    if (pm) pm.style.visibility = 'visible';
    if (nm) nm.style.visibility = 'visible';

    let html = ledgerCard(r) + respCard(r) + budgetCard(r) + progressCard(r) + savingCard(r) + changesCard(r) + capsCard(r);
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
    const addF = $('#plFAdd');
    if (addF) addF.addEventListener('click', async () => {
      const name = ($('#plFName').value || '').trim();
      const amt = parseFloat(String($('#plFAmt').value || '0').replace(/[^\d.-]/g, '')) || 0;
      if (!name || amt <= 0) { window.UI.toast(t('plRespNeedBoth')); return; }
      const fixed = (window.UI.state.plan.fixed || []).slice();
      fixed.push({ id: 'f' + Date.now().toString(36), name, amount: amt, monthly: !!$('#plFMonthly').checked, mk: r.mk });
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
    document.querySelectorAll('[data-fdel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(t('plRespRemoveConfirm'))) return;
      const fixed = (window.UI.state.plan.fixed || []).filter(f => f.id !== b.dataset.fdel);
      await saveSettings({ fixed });
      window.UI.state.plan = await settings();
      window.UI.refresh();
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

  window.Planner = { settings, saveSettings, compute, homeCard, dailySavingHtml, open, render, suggestion };
})();

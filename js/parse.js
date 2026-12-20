/* Masareef — statement text parser (bank PDF text, OCR text, CSV, pasted text) */
(function () {
  const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

  function normDigits(s) {
    return String(s || '').replace(/[٠-٩۰-۹]/g, d => AR_DIGITS[d] || d)
      .replace(/\u066B/g, '.').replace(/\u066C/g, ',');
  }

  function toNum(tok) {
    if (!tok) return null;
    let s = String(tok).replace(/[^\d.,\-]/g, '');
    if (!s) return null;
    let neg = /^-/.test(s) || /-$/.test(s);
    s = s.replace(/-/g, '');
    const lastC = s.lastIndexOf(','), lastD = s.lastIndexOf('.');
    let out;
    if (lastC > -1 && lastD > -1) {
      out = lastC > lastD ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (lastC > -1) {
      const after = s.length - lastC - 1;
      out = (after === 3 && s.length > 4) ? s.replace(/,/g, '') : s.replace(',', '.');
    } else {
      out = s;
    }
    const n = parseFloat(out);
    if (isNaN(n)) return null;
    return neg ? -n : n;
  }

  const MONEY_RE = /-?(?:\d{1,3}(?:[,\s]\d{3})+|\d+)(?:[.,]\d{1,2})?-?/g;

  const MONTHS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
    jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };

  function pad(n) { return String(n).padStart(2, '0'); }
  function mk(y, m, d) {
    if (!y || !m || !d) return null;
    y = Number(y); m = Number(m); d = Number(d);
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  // Find a leading (or near-leading) date in a line.
  function findDate(line) {
    const s = normDigits(line);
    let m;
    // 2026-03-12 / 2026/03/12
    m = s.match(/\b(20\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/);
    if (m) return { date: mk(m[1], m[2], m[3]), index: m.index, len: m[0].length };
    // 12/03/2026, 12-03-26, 12.03.2026  (day first, Egyptian convention)
    m = s.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/);
    if (m) return { date: mk(m[3], m[2], m[1]), index: m.index, len: m[0].length };
    // 12 Mar 2026 / 12 March 26 / 12-Mar-2026
    m = s.match(/\b(\d{1,2})[\s\-\/\.]*([A-Za-z]{3,9})[\s\-\/\.]*,?[\s]*(\d{2,4})\b/);
    if (m && MONTHS[m[2].toLowerCase()]) return { date: mk(m[3], MONTHS[m[2].toLowerCase()], m[1]), index: m.index, len: m[0].length };
    // Mar 12, 2026
    m = s.match(/\b([A-Za-z]{3,9})[\s\-\/\.]+(\d{1,2}),?[\s]+(\d{2,4})\b/);
    if (m && MONTHS[m[1].toLowerCase()]) return { date: mk(m[3], MONTHS[m[1].toLowerCase()], m[2]), index: m.index, len: m[0].length };
    // 12 Mar  (no year -> current year)
    m = s.match(/\b(\d{1,2})[\s\-\/\.]+([A-Za-z]{3,9})\b/);
    if (m && MONTHS[m[2].toLowerCase()]) return { date: mk(new Date().getFullYear(), MONTHS[m[2].toLowerCase()], m[1]), index: m.index, len: m[0].length };
    // 12/03 (no year)
    m = s.match(/\b(\d{1,2})[\/.](\d{1,2})\b/);
    if (m) return { date: mk(new Date().getFullYear(), m[2], m[1]), index: m.index, len: m[0].length };
    return null;
  }

  const SKIP = /(balance|رصيد|opening|closing|brought forward|carried forward|b\/f|c\/f|total|الإجمالي|اجمالي|statement|كشف|page|صفحة|iban|account no|account number|رقم الحساب)/i;
  const IN_WORDS = /(credit|deposit|received|refund|reversal|salary|\bcr\b|إيداع|وارد|استرداد|مرتجع|دائن|ايداع|راتب)/i;
  const OUT_WORDS = /(debit|withdraw|purchase|payment|paid|pos|atm|transfer|fee|charge|خصم|مدين|سحب|دفع|شراء|تحويل|مصروف|رسوم)/i;

  const CAT_RULES = [
    [/careem|uber|ola|swvl|did[ie]|taxi|مترو|metro|بنزين|petrol|fuel|shell|mobil|total ?energ|chillout|wataniya|مواصلات|تاكسي/i, 'transport'],
    [/talabat|elmenus|otlob|mcdonald|kfc|pizza|burger|hardee|buffalo|abou ?tarek|كشري|مطعم|فول|طعمية|restaurant|cafe|coffee|starbucks|costa|cilantro|قهوة|كافيه/i, 'food'],
    [/carrefour|metro ?market|spinney|seoudi|othaim|hyper|market|grocery|سوبر|بقالة|خضار|جمعية/i, 'grocery'],
    [/vodafone|orange|etisalat|we ?school|we |telecom|internet|adsl|فاتورة|كهربا|electric|gas|water|مياه|انترنت|موبايل/i, 'bills'],
    [/pharmacy|صيدلية|hospital|clinic|مستشفى|عيادة|lab|معمل|doctor|دكتور|صحة/i, 'health'],
    [/amazon|noon|jumia|shein|aliexpress|zara|h&m|debenham|تسوق|shop/i, 'shopping'],
    [/rent|إيجار|ايجار|landlord/i, 'rent'],
    [/cinema|netflix|spotify|shahid|playstation|game|ترفيه|سينما/i, 'fun']
  ];

  function guessCat(desc) {
    for (const [re, cat] of CAT_RULES) if (re.test(desc)) return cat;
    return 'other';
  }

  function parseText(text) {
    const raw = normDigits(text).split(/\r?\n/);
    const items = [];
    let pending = null;

    for (let i = 0; i < raw.length; i++) {
      const line = raw[i].replace(/\s+/g, ' ').trim();
      if (!line || line.length < 3) continue;
      const d = findDate(line);
      // never read the date's digits as money
      const scan = d ? (line.slice(0, d.index) + ' ' + line.slice(d.index + d.len)) : line;
      const nums = (scan.match(MONEY_RE) || []).map(toNum).filter(n => n != null && Math.abs(n) > 0);

      if (!nums.length) {
        if (d) pending = { date: d.date, desc: line.slice(0, 120), i };
        continue;
      }
      // line has numbers: amount = first money figure (debit column first in most Egyptian statements)
      let amount = nums[0];
      let desc = scan.trim();
      desc = desc.replace(MONEY_RE, ' ').replace(/\b(EGP|LE|ج\.م|جنيه)\b/gi, ' ')
        .replace(/\s+/g, ' ').replace(/^[|\-–—:.\s]+|[|\-–—:.\s]+$/g, '').trim();

      if (!d && pending) { desc = (pending.desc + ' ' + desc).trim(); }
      const date = d ? d.date : (pending ? pending.date : null);

      // skip pure balance / header lines
      if (SKIP.test(desc) && nums.length <= 2) { pending = null; continue; }
      if (!desc || desc.length < 2) { pending = null; continue; }
      if (!date) { pending = null; continue; }

      const dir = (IN_WORDS.test(line) && !/(payment|purchase|debit|withdraw|pos |atm |cash)/i.test(line)) ? 'in' : 'out';
      const cents = Math.round(Math.abs(amount) * 100);
      if (cents === 0 || cents > 100000000) { pending = null; continue; } // 0 or over 1,000,000 EGP

      items.push({
        date, desc: desc.slice(0, 90), amount: Math.abs(amount), dir,
        cat: guessCat(desc), line: line.slice(0, 160)
      });
      pending = null;
    }
    return dedupe(items);
  }

  function dedupe(items) {
    const seen = new Set(), out = [];
    for (const it of items) {
      const k = it.date + '|' + it.amount.toFixed(2) + '|' + it.desc.slice(0, 24);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(it);
    }
    return out;
  }

  function splitCsvLine(line) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if ((ch === ',' || ch === ';' || ch === '\t') && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(s => s.trim());
  }

  function parseCsv(text) {
    const lines = normDigits(text).split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return [];
    const head = splitCsvLine(lines[0]).map(h => h.toLowerCase());
    const find = re => head.findIndex(h => re.test(h));
    let dateCol = find(/date|تاريخ|التاريخ/);
    let amtCol = find(/amount|debit|مدين|المبلغ|مبلغ|value/);
    let descCol = find(/desc|narrat|details|بيان|البيان|statement|merchant/);
    if (amtCol === -1) amtCol = find(/credit|دائن/);
    if (dateCol === -1 || amtCol === -1) return parseText(text);

    const items = [];
    for (let i = 1; i < lines.length; i++) {
      const c = splitCsvLine(lines[i]);
      if (c.length <= Math.max(dateCol, amtCol)) continue;
      const dd = findDate(c[dateCol]);
      const amt = toNum(c[amtCol]);
      if (!dd || amt == null || !amt) continue;
      const desc = (descCol > -1 ? c[descCol] : c.join(' ')).replace(/\s+/g, ' ').trim();
      if (SKIP.test(desc) && !desc) continue;
      items.push({
        date: dd.date, desc: desc.slice(0, 90) || '—', amount: Math.abs(amt),
        dir: amt < 0 ? 'out' : 'out', cat: guessCat(desc), line: lines[i].slice(0, 160)
      });
    }
    return dedupe(items);
  }

  window.Parse = { parseText, parseCsv, toNum, findDate, guessCat, normDigits };
})();

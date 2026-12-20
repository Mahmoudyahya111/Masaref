/* Masareef — storage layer (IndexedDB, on-device) */
(function () {
  const NAME = 'masareef', VER = 1;
  let _p = null;

  function open() {
    if (_p) return _p;
    _p = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('expenses')) {
          const s = db.createObjectStore('expenses', { keyPath: 'id' });
          s.createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('receipts')) db.createObjectStore('receipts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('statements')) db.createObjectStore('statements', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return _p;
  }

  function run(store, mode, fn) {
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(store, mode), s = t.objectStore(store);
      let out;
      const rq = fn(s);
      if (rq) rq.onsuccess = () => { out = rq.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }

  const DEFAULT_CATS = [
    { id: 'food', en: 'Food & drink', ar: 'أكل وشرب', e: '🍽️', c: '#ef4444' },
    { id: 'coffee', en: 'Coffee', ar: 'قهوة', e: '☕', c: '#b45309' },
    { id: 'grocery', en: 'Groceries', ar: 'سوبرماركت', e: '🛒', c: '#16a34a' },
    { id: 'transport', en: 'Transport', ar: 'مواصلات', e: '🚗', c: '#2563eb' },
    { id: 'bills', en: 'Bills & phone', ar: 'فواتير وموبايل', e: '📱', c: '#7c3aed' },
    { id: 'rent', en: 'Rent', ar: 'إيجار', e: '🏠', c: '#0f766e' },
    { id: 'health', en: 'Health', ar: 'صحة', e: '💊', c: '#dc2626' },
    { id: 'shopping', en: 'Shopping', ar: 'تسوق', e: '🛍️', c: '#db2777' },
    { id: 'family', en: 'Family & friends', ar: 'أهل وأصحاب', e: '🤝', c: '#0891b2' },
    { id: 'fun', en: 'Fun', ar: 'ترفيه', e: '🎬', c: '#f59e0b' },
    { id: 'other', en: 'Other', ar: 'أخرى', e: '📦', c: '#64748b' }
  ];

  const cache = {};

  async function get(k, dflt) {
    if (k in cache) return cache[k];
    const row = await run('settings', 'readonly', s => s.get(k));
    const v = row ? row.v : dflt;
    cache[k] = v;
    return v;
  }
  async function set(k, v) { cache[k] = v; await run('settings', 'readwrite', s => s.put({ k, v })); }

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now() + Math.random().toString(16).slice(2));

  async function addExpense(x) {
    const row = Object.assign({
      id: uid(), amount: 0, cat: 'other', note: '', date: todayStr(),
      ts: Date.now(), source: 'manual', receiptId: null
    }, x);
    row.amount = Math.round(Number(row.amount) * 100) / 100;
    await run('expenses', 'readwrite', s => s.put(row));
    return row;
  }
  async function putExpense(row) {
    row.amount = Math.round(Number(row.amount) * 100) / 100;
    await run('expenses', 'readwrite', s => s.put(row));
    return row;
  }
  const allExpenses = () => run('expenses', 'readonly', s => s.getAll()).then(r => r || []);
  const delExpense = async id => {
    await run('expenses', 'readwrite', s => s.delete(id));
    await run('receipts', 'readwrite', s => s.delete(id));
  };

  const putReceipt = (id, blob) => run('receipts', 'readwrite', s => s.put({ id, blob, at: Date.now() }));
  const getReceipt = id => run('receipts', 'readonly', s => s.get(id));
  const delReceipt = id => run('receipts', 'readwrite', s => s.delete(id));

  const addStatement = rec => run('statements', 'readwrite', s => s.put(rec));
  const getStatement = id => run('statements', 'readonly', s => s.get(id));
  const allStatements = () => run('statements', 'readonly', s => s.getAll()).then(r => (r || []).sort((a, b) => b.at - a.at));

  async function categories() {
    let c = await get('cats', null);
    if (!Array.isArray(c) || !c.length) { c = DEFAULT_CATS.slice(); await set('cats', c); }
    return c;
  }
  const catById = (cats, id) => cats.find(c => c.id === id) || { id: id || 'other', en: 'Other', ar: 'أخرى', e: '📦', c: '#64748b' };

  function todayStr(d) {
    const x = d ? new Date(d) : new Date();
    const p = n => String(n).padStart(2, '0');
    return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
  }
  const monthKey = ds => (ds || todayStr()).slice(0, 7);
  const nowMonth = () => todayStr().slice(0, 7);
  function shiftMonth(mk, delta) {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  async function exportAll() {
    const expenses = await allExpenses();
    const receipts = [];
    for (const e of expenses) {
      if (!e.receiptId) continue;
      const r = await getReceipt(e.receiptId);
      if (r && r.blob) receipts.push({ id: e.receiptId, dataUrl: await blobToDataUrl(r.blob) });
    }
    return {
      app: 'masareef', version: 1, exportedAt: new Date().toISOString(),
      settings: { lang: await get('lang', 'en'), budget: await get('budget', 0), currency: await get('currency', 'EGP'), cats: await categories() },
      expenses, receipts
    };
  }

  async function importAll(data) {
    if (!data || data.app !== 'masareef' || !Array.isArray(data.expenses)) throw new Error('bad');
    for (const e of data.expenses) await run('expenses', 'readwrite', s => s.put(e));
    for (const r of (data.receipts || [])) {
      const blob = await (await fetch(r.dataUrl)).blob();
      await putReceipt(r.id, blob);
    }
    if (data.settings) {
      for (const k of ['lang', 'budget', 'currency', 'cats']) if (data.settings[k] != null) await set(k, data.settings[k]);
    }
    return data.expenses.length;
  }

  function blobToDataUrl(b) {
    return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); });
  }

  async function clearAll() {
    await run('expenses', 'readwrite', s => s.clear());
    await run('receipts', 'readwrite', s => s.clear());
    await run('statements', 'readwrite', s => s.clear());
  }

  window.DB = {
    DEFAULT_CATS, categories, catById, addExpense, putExpense, allExpenses, delExpense,
    putReceipt, getReceipt, delReceipt, addStatement, allStatements, getStatement,
    get, set, todayStr, monthKey, nowMonth, shiftMonth, exportAll, importAll, clearAll, blobToDataUrl
  };
})();

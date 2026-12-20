/* Masareef — optional sync layer.
   Inert unless window.FIREBASE_CONFIG is present. The phone is always the source of
   truth for the screen: every write lands in IndexedDB first, then an outbox row is
   pushed in the background. Nothing here can block logging or lose an entry. */
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  const st = { ready: false, signedIn: false, uid: null, email: null, status: 'off', lastSync: 0, error: null, unsubs: [], pending: 0 };
  let fb = null;           // { app, auth, db, mods }
  let busy = false;

  const cfg = () => window.FIREBASE_CONFIG || null;

  async function loadMods() {
    const [appM, authM, fsM] = await Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js'),
      import(SDK + 'firebase-firestore.js')
    ]);
    return { appM, authM, fsM };
  }

  async function init() {
    if (!cfg()) { st.status = 'off'; return st; }
    try {
      const m = await loadMods();
      const app = m.appM.initializeApp(cfg());
      const auth = m.authM.getAuth(app);
      const db = m.fsM.initializeFirestore(app, { ignoreUndefinedProperties: true });
      fb = { app, auth, db, mods: m };
      m.authM.onAuthStateChanged(auth, u => {
        st.signedIn = !!u;
        st.uid = u ? u.uid : null;
        st.email = u ? (u.email || null) : null;
        st.status = u ? 'signed-in' : 'signed-out';
        if (u) { startPull(); pushOutbox(); }
        else stopPull();
        document.dispatchEvent(new Event('sync-status'));
      });
      // retry quietly: rules may not be published yet, the network may be gone
      setInterval(() => {
        if (st.signedIn) window.DB.outboxCount().then(n => {
          st.pending = n;
          if (n > 0 && !busy) pushOutbox();
          document.dispatchEvent(new Event('sync-status'));
        }).catch(() => {});
      }, 60000);
      st.ready = true;
      st.status = 'ready';
    } catch (e) {
      st.status = 'error';
      st.error = e.message;
    }
    return st;
  }

  async function signIn() {
    if (!fb) await init();
    if (!fb) throw new Error('sync not configured');
    const provider = new fb.mods.authM.GoogleAuthProvider();
    try {
      await fb.mods.authM.signInWithPopup(fb.auth, provider);
    } catch (e) {
      if (/popup|blocked|cancelled/i.test(e.code || e.message || '')) {
        await fb.mods.authM.signInWithRedirect(fb.auth, provider);
      } else throw e;
    }
  }

  async function signOut() {
    if (fb) await fb.mods.authM.signOut(fb.auth);
  }

  /* ---------- outbox ---------- */
  async function queue(kind, id, op, payload) {
    if (!cfg()) return;
    await window.DB.putOutbox({ id: kind + ':' + id, kind, docId: id, op, payload, at: Date.now() });
    if (st.signedIn) setTimeout(pushOutbox, 400);
  }

  async function pushOutbox() {
    if (!st.signedIn || busy) return;
    busy = true;
    try {
      const rows = await window.DB.allOutbox();
      st.pending = rows.length;
      for (const row of rows) {
        const col = { entry: 'entries', receipt: 'receipts', statement: 'statements', account: 'accounts' }[row.kind];
        if (!col) { await window.DB.delOutbox(row.id); continue; }
        const ref = fb.mods.fsM.doc(fb.db, 'u', st.uid, col, row.docId);
        if (row.op === 'del') await fb.mods.fsM.deleteDoc(ref);
        else await fb.mods.fsM.setDoc(ref, row.payload, { merge: true });
        await window.DB.delOutbox(row.id);
      }
      st.status = 'synced';
      st.error = null;
      st.pending = 0;
      st.lastSync = Date.now();
      document.dispatchEvent(new Event('sync-status'));
    } catch (e) {
      // permission-denied until the rules are published, or no network: keep the queue, say nothing loud
      st.status = 'pending';
      st.error = (e && e.code) ? e.code : 'offline';
      document.dispatchEvent(new Event('sync-status'));
    } finally { busy = false; }
  }

  /* ---------- pull ---------- */
  function stopPull() { st.unsubs.forEach(u => { try { u(); } catch (e) {} }); st.unsubs = []; }
  function startPull() {
    stopPull();
    const F = fb.mods.fsM;
    const watch = (col, apply) => {
      const q = F.collection(fb.db, 'u', st.uid, col);
      st.unsubs.push(F.onSnapshot(q, snap => {
        snap.docChanges().forEach(ch => apply(ch.doc.id, ch.doc.data()));
      }, err => { st.status = 'pending'; st.error = err.message; }));
    };
    watch('entries', (id, d) => applyEntry(id, d));
    watch('accounts', (id, d) => applyAccount(id, d));
    watch('receipts', (id, d) => applyReceipt(id, d));
    watch('statements', (id, d) => applyStatement(id, d));
  }

  async function applyEntry(id, d) {
    const local = (await window.DB.allExpenses()).find(e => e.id === id);
    if (d.deleted) { if (local) await window.DB.delExpense(id, { silent: true }); return; }
    // the phone is at least as new as the cloud copy: keep what is here
    if (local && (local.updatedAt || 0) >= (d.updatedAt || 0)) return;
    // merge field by field: a field the cloud copy does not carry must never blank a local one
    const pick = (remote, mine, dflt) => (remote === undefined ? (mine === undefined ? dflt : mine) : remote);
    const row = Object.assign({}, local || {}, {
      id,
      amount: pick(d.amount, local && local.amount, 0),
      cat: pick(d.categoryId, local && local.cat, 'other'),
      note: pick(d.note, local && local.note, ''),
      date: pick(d.spentOn, local && local.date, window.DB.todayStr()),
      source: pick(d.source, local && local.source, 'manual'),
      receiptId: pick(d.receiptId, local && local.receiptId, null),
      dir: pick(d.dir, local && local.dir, 'out'),
      account: pick(d.account, local && local.account, null),
      toAccount: pick(d.toAccount, local && local.toAccount, null),
      updatedAt: d.updatedAt || 0
    });
    await window.DB.putExpense(row, { silent: true });
    if (window.UI && window.UI.refresh) window.UI.refresh();
  }

  async function applyAccount(id, d) {
    if (!d || d.deleted) return;
    const list = await window.DB.accounts();
    const have = list.find(a => a.id === id);
    const row = {
      id, name: d.name, type: d.type || 'other', opening: (d.opening === null || d.opening === undefined) ? null : Number(d.opening),
      currency: d.currency || 'EGP', archived: !!d.archived, order: d.order || 99
    };
    if (have && JSON.stringify(have) === JSON.stringify(row)) return;
    await window.DB.putAccount(row);
    if (window.UI && window.UI.refresh) window.UI.refresh();
  }

  async function applyReceipt(id, d) {
    if (!d || d.deleted || !d.data) return;
    const have = await window.DB.getReceipt(id);
    if (have && have.blob) return;
    const blob = await (await fetch(d.data)).blob();
    await window.DB.putReceipt(id, blob);
  }

  async function applyStatement(id, d) {
    if (!d || d.deleted) return;
    const have = await window.DB.getStatement(id);
    if (have) return;
    await window.DB.addStatement({
      id, name: d.name, title: d.title, at: d.createdAt || Date.now(), count: (d.items || []).length,
      kind: 'sync', items: d.items || [], hasFile: false
    });
  }

  async function pushAccount(a) {
    if (!cfg()) return;
    await window.DB.putOutbox({
      id: 'account:' + a.id, kind: 'account', docId: a.id, op: 'put', at: Date.now(),
      payload: { name: a.name, type: a.type, opening: a.opening == null ? null : Number(a.opening), currency: a.currency || 'EGP', archived: !!a.archived, order: a.order || 99, updatedAt: Date.now() }
    });
    if (st.signedIn) setTimeout(pushOutbox, 400);
  }

  window.Sync = { init, signIn, signOut, queue, pushOutbox, pushAccount, status: st, enabled: () => !!cfg() };
})();

// Nachbau von supabase-js für Oberflächentests (ohne Netz, ohne echte Daten).
// Testdaten und Login kommen aus window.FAKE = { person, rolle, docs: {coll: {id: data}}, fail: {coll: true} }.
(() => {
  const F = window.FAKE || {}; const docs = F.docs || {}; const subs = [];
  let realtimeOk = true;
  window.FAKE_CTL = { setRealtime(v) { realtimeOk = v; }, docs, writes: [] };
  const emit = (ev, row, old) => subs.forEach(cb => cb({ eventType: ev, new: row, old: old || row }));
  function q(table) {
    const st = { table, filters: [], op: 'select', row: null };
    const api = {
      select() { return api; }, order() { return api; }, limit() { return api; },
      eq(k, v) { st.filters.push(r => r[k] === v); return api; },
      in(k, a) { st.filters.push(r => a.includes(r[k])); return api; },
      maybeSingle() { st.single = true; return api; },
      upsert(row) { st.op = 'upsert'; st.row = row; return api; },
      insert(row) { st.op = 'insert'; st.row = row; return api; },
      delete() { st.op = 'delete'; return api; },
      then(ok, no) { return Promise.resolve(run()).then(ok, no); }
    };
    function rows() {
      if (table === 'docs') return Object.entries(docs).flatMap(([coll, m]) => Object.entries(m).map(([id, data]) => ({ coll, id, data })));
      if (table === 'mitglieder') return [{ user_id: 'u1', person: F.person, rolle: F.rolle }];
      if (table === 'kalender_quellen') return [];
      return null;
    }
    function run() {
      if (table === 'docs_verlauf') return { data: null, error: { message: 'relation "docs_verlauf" does not exist', code: '42P01' } };
      if (st.op === 'upsert' || st.op === 'insert') {
        if (table !== 'docs') return { error: null };
        const { coll, id, data } = st.row;
        if ((F.fail || {})[coll]) return { error: { message: 'new row violates row-level security policy for table "docs"', code: '42501' } };
        const neu = !(docs[coll] || {})[id]; (docs[coll] = docs[coll] || {})[id] = data; window.FAKE_CTL.writes.push([coll, id, data]);
        setTimeout(() => emit(neu ? 'INSERT' : 'UPDATE', { coll, id, data }), 10); return { error: null };
      }
      let r = rows(); if (!r) return { data: [], error: null };
      r = r.filter(x => st.filters.every(f => f(x)));
      if (st.op === 'delete') { r.forEach(x => { delete docs[x.coll][x.id]; setTimeout(() => emit('DELETE', null, { coll: x.coll, id: x.id }), 10); }); return { error: null }; }
      return st.single ? { data: r[0] || null, error: null } : { data: r, error: null };
    }
    return api;
  }
  window.supabase = {
    createClient() {
      return {
        auth: {
          async getUser() { return { data: { user: F.person ? { id: 'u1', email: F.person + '@beispiel.de' } : null } }; },
          async signInWithPassword() { return { error: { message: 'Invalid login' } }; },
          async signOut() {}, onAuthStateChange() {}, async resetPasswordForEmail() { return {}; }, async updateUser() { return {}; }
        },
        from: q,
        async rpc(name, a) {
          if (name === 'doc_update') { const m = docs[a.p_coll] || {}; if (m[a.p_id]) { m[a.p_id] = { ...m[a.p_id], ...a.p_patch }; setTimeout(() => emit('UPDATE', { coll: a.p_coll, id: a.p_id, data: m[a.p_id] }), 10); } return { error: null }; }
          return { error: { message: 'unbekannt' } };
        },
        channel() { const ch = { on(_e, _f, cb) { subs.push(cb); return ch; }, subscribe(cb) { setTimeout(() => cb('SUBSCRIBED'), 30); return ch; } }; return ch; },
        async removeChannel() {},
        realtime: { isConnected: () => realtimeOk && navigator.onLine },
        functions: { async invoke() { return { data: { bloecke: [] }, error: null }; } },
        storage: { from: () => ({ async upload() { return {}; }, async remove() {}, async createSignedUrl() { return { data: { signedUrl: '#' } }; }, async download() { return { data: new Blob() }; } }) }
      };
    }
  };
})();

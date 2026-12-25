// Nachbau von supabase-js für Oberflächentests (ohne Netz, ohne echte Daten).
// Testdaten und Login kommen aus window.FAKE = { person, rolle, docs: {coll: {id: data}}, fail: {coll: true} }.
(() => {
  const F = window.FAKE || {}; const docs = F.docs || {}; const subs = [];
  let realtimeOk = true;
  const ver = {}; const V = (c, id) => (ver[c + '/' + id] = ver[c + '/' + id] || 1);
  window.FAKE_CTL = { setRealtime(v) { realtimeOk = v; }, docs, writes: [], uploads: [], ki: [], ver, quellen: [], pruefung: null, pruefungen: [], untis: null, untisAufrufe: [],
    // simuliert eine Änderung durch jemand anderen (neue Version, ohne Realtime-Ereignis)
    fremd(c, id, patch) { docs[c][id] = { ...docs[c][id], ...patch }; ver[c + '/' + id] = V(c, id) + 1; } };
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
      if (table === 'docs') return Object.entries(docs).flatMap(([coll, m]) => Object.entries(m).map(([id, data]) => ({ coll, id, data, version: V(coll, id) })));
      if (table === 'mitglieder') return [{ user_id: 'u1', person: F.person, rolle: F.rolle }];
      if (table === 'kalender_quellen') return window.FAKE_CTL.quellen;
      return null;
    }
    function run() {
      if (table === 'docs_verlauf') return { data: null, error: { message: 'relation "docs_verlauf" does not exist', code: '42P01' } };
      if (st.op === 'upsert' || st.op === 'insert') {
        if (table === 'kalender_quellen') { window.FAKE_CTL.quellen.push({ id: 'q' + window.FAKE_CTL.quellen.length, ...st.row }); return { error: null }; }
        if (table !== 'docs') return { error: null };
        const zeilen = Array.isArray(st.row) ? st.row : [st.row];
        if (zeilen.some(z => (F.fail || {})[z.coll])) return { error: { message: 'new row violates row-level security policy for table "docs"', code: '42501' } };
        for (const { coll, id, data } of zeilen) { const neu = !(docs[coll] || {})[id]; (docs[coll] = docs[coll] || {})[id] = data; window.FAKE_CTL.writes.push([coll, id, data]); ver[coll + '/' + id] = neu ? 1 : V(coll, id) + 1;
        setTimeout(() => emit(neu ? 'INSERT' : 'UPDATE', { coll, id, data, version: V(coll, id) }), 10); }
        return { error: null };
      }
      let r = rows(); if (!r) return { data: [], error: null };
      r = r.filter(x => st.filters.every(f => f(x)));
      if (st.op === 'delete') { if (r.some(x => (F.fail || {})[x.coll])) return { error: { message: 'permission denied', code: '42501' } }; r.forEach(x => { delete docs[x.coll][x.id]; delete ver[x.coll + '/' + x.id]; window.FAKE_CTL.writes.push([x.coll, x.id, null]); setTimeout(() => emit('DELETE', null, { coll: x.coll, id: x.id }), 10); }); return { error: null }; }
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
          if (name === 'doc_update_v') {
            const m = docs[a.p_coll] || {}; if (!m[a.p_id]) return { data: null, error: { message: 'nicht gefunden', code: 'P0002' } };
            if ((F.fail || {})[a.p_coll]) return { data: null, error: { message: 'permission denied', code: '42501' } };
            if (a.p_version != null && a.p_version !== V(a.p_coll, a.p_id)) return { data: null, error: { message: 'Versionskonflikt', code: '40001' } };
            m[a.p_id] = { ...m[a.p_id], ...a.p_patch }; const v = ver[a.p_coll + '/' + a.p_id] = V(a.p_coll, a.p_id) + 1; window.FAKE_CTL.writes.push([a.p_coll, a.p_id, m[a.p_id]]);
            setTimeout(() => emit('UPDATE', { coll: a.p_coll, id: a.p_id, data: m[a.p_id], version: v }), 10); return { data: v, error: null };
          }
          const T = window.FAKE_CTL;
          if (name === 'tv_status') return T.tv ? { data: { ...T.tv }, error: null } : { data: null, error: { message: 'Could not find the function', code: 'PGRST202' } };
          if (name === 'tv_koppeln_start') { T.tvCodes = (T.tvCodes || 0) + 1; return { data: '0123456789', error: null }; }
          return { error: { message: 'unbekannt' } };
        },
        channel() { const ch = { on(_e, _f, cb) { subs.push(cb); return ch; }, subscribe(cb) { setTimeout(() => cb('SUBSCRIBED'), 30); return ch; } }; return ch; },
        async removeChannel() {},
        realtime: { isConnected: () => realtimeOk && navigator.onLine },
        functions: { async invoke(name, o) { if (name === 'untis') { const U = window.FAKE_CTL.untis || {}; window.FAKE_CTL.untisAufrufe.push(o.body); return { data: o.body.suche != null ? U.suche : U.plan, error: null }; } if (name === 'ki') { window.FAKE_CTL.ki.push(o.body); return { data: { json: F.ki || null }, error: null }; } if (o.body && o.body.pruefen) { window.FAKE_CTL.pruefungen.push(o.body); return { data: { pruefung: window.FAKE_CTL.pruefung }, error: null }; } return { data: { bloecke: [] }, error: null }; } },
        storage: { from: b => ({ async upload(id, blob, o) { window.FAKE_CTL.uploads.push([b, id, o && o.contentType]); return {}; }, async remove() {}, async createSignedUrl() { return { data: { signedUrl: '#' } }; }, async download() { return { data: new Blob() }; } }) }
      };
    }
  };
})();

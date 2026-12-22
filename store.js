// Familienzentrale: Anbindung an Supabase (Login, Daten live, Ablage, KI)
// Bietet dieselbe Schnittstelle wie die frühere Claude-Seite (db, assets, sample, downloads),
// damit alle Funktionen unverändert weiterlaufen.
(() => {
const cfg = window.FZ_CONFIG || {};
const sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '').slice(0, 20);
const fail = e => { const x = new Error(e?.message || String(e)); x.code = e?.code || 'fehler'; throw x; };

/* ---------- Daten (wie früher db.collection / db.doc) ---------- */
const cache = {};          // coll -> Map(id -> data)
const ver = {};            // coll -> Map(id -> version) für die Konfliktprüfung
const subs = {};           // coll -> [callback]
let channel = null, onStatus = () => {}, kanalOk = false, letzter = '', ausSeit = 0;
// Status nur "live", wenn der Echtzeit-Kanal bestätigt ist UND die Verbindung tatsächlich steht
const verbunden = () => { try { return typeof sb.realtime.isConnected !== 'function' || sb.realtime.isConnected(); } catch (e) { return false; } };
function melde() {
  const st = !navigator.onLine ? 'offline' : (kanalOk && verbunden() ? 'live' : 'verbinde');
  if (st !== 'live' && !ausSeit) ausSeit = Date.now(); if (st === 'live') ausSeit = 0;
  if (st !== letzter) { letzter = st; onStatus(st); }
}
const snap = c => ({ docs: [...(cache[c] || new Map()).entries()].map(([id, d]) => ({ id, data: () => d })) });
const emit = c => (subs[c] || []).forEach(f => { try { f(snap(c)) } catch (e) { console.error(e) } });
async function load(c) {
  let { data, error } = await sb.from('docs').select('id,data,version').eq('coll', c).limit(10000);
  if (error && /version/.test(error.message || '')) ({ data, error } = await sb.from('docs').select('id,data').eq('coll', c).limit(10000)); // vor Phase 1
  if (error) throw error;
  cache[c] = new Map(data.map(r => [r.id, r.data]));
  ver[c] = new Map(data.filter(r => r.version != null).map(r => [r.id, r.version]));
  emit(c);
}
const reloadAll = () => Promise.all(Object.keys(subs).map(c => load(c).catch(() => {})));
function live() {
  if (channel) return;
  channel = sb.channel('fz-docs')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
      const r = p.eventType === 'DELETE' ? p.old : p.new; const c = r?.coll; if (!c || !subs[c]) return;
      const m = cache[c] || (cache[c] = new Map());
      const v = ver[c] || (ver[c] = new Map());
      if (p.eventType === 'DELETE') { m.delete(r.id); v.delete(r.id); } else { m.set(r.id, r.data); if (r.version != null) v.set(r.id, r.version); }
      emit(c);
    })
    .subscribe(s => { kanalOk = s === 'SUBSCRIBED'; melde(); if (kanalOk) reloadAll(); });
}
// Hängt die Verbindung länger als 20 s (z. B. nach dem Standby), Kanal neu aufbauen
function neuVerbinden() { if (!channel) return; const alt = channel; channel = null; kanalOk = false; sb.removeChannel(alt).catch(() => {}); live(); }
setInterval(() => { melde(); if (channel && navigator.onLine && letzter !== 'live' && ausSeit && Date.now() - ausSeit > 20000) { ausSeit = Date.now(); neuVerbinden(); } }, 5000);
window.addEventListener('offline', melde);
// iPad aus dem Standby: sicherheitshalber neu laden
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reloadAll(); melde(); if (channel && !verbunden()) neuVerbinden(); } });
window.addEventListener('online', () => { melde(); reloadAll(); });

// lokale Änderung sofort anzeigen, Server bestätigt per Live-Abgleich
const local = (c, id, d) => { if (!subs[c]) return; const m = cache[c] || (cache[c] = new Map()); d === null ? m.delete(id) : m.set(id, d); emit(c); };
const docRef = path => {
  const i = path.indexOf('/'); const c = path.slice(0, i), id = path.slice(i + 1);
  return {
    id,
    async set(d) { const { error } = await sb.from('docs').upsert({ coll: c, id, data: d, updated_at: new Date().toISOString() }); if (error) fail(error); local(c, id, d); },
    // Teil-Update mit Konfliktprüfung: Hat jemand anderes inzwischen dieselben Felder geändert, wird nicht überschrieben.
    async update(p) {
      const alt = cache[c]?.get(id), v = ver[c]?.get(id);
      let { data: nv, error } = await sb.rpc('doc_update_v', { p_coll: c, p_id: id, p_patch: p, p_version: v ?? null });
      if (error && (error.code === 'PGRST202' || error.code === '42883')) ({ error } = await sb.rpc('doc_update', { p_coll: c, p_id: id, p_patch: p })); // vor Phase 2
      else if (error && error.code === '40001') {
        const { data: row } = await sb.from('docs').select('data,version').eq('coll', c).eq('id', id).maybeSingle();
        if (row && alt && Object.keys(p).every(k => JSON.stringify(row.data[k]) === JSON.stringify(alt[k]))) {
          ({ data: nv, error } = await sb.rpc('doc_update_v', { p_coll: c, p_id: id, p_patch: p, p_version: row.version })); // andere Felder geändert: zusammenführen
        } else {
          if (row) { (ver[c] || (ver[c] = new Map())).set(id, row.version); local(c, id, row.data); }
          const x = new Error('Inzwischen von jemand anderem geändert. Die aktuelle Fassung wird angezeigt, bitte noch einmal ändern.'); x.code = 'konflikt'; throw x;
        }
      }
      if (error) fail(error);
      if (typeof nv === 'number') (ver[c] || (ver[c] = new Map())).set(id, nv);
      if (alt) local(c, id, { ...alt, ...p });
    },
    async delete() { const { error } = await sb.from('docs').delete().eq('coll', c).eq('id', id); if (error) fail(error); local(c, id, null); }
  };
};
const db = {
  doc: docRef,
  // Mehrere Einträge in einem Schritt speichern: entweder alle oder keiner
  async setAlle(c, eintraege) {
    const { error } = await sb.from('docs').upsert(eintraege.map(([id, data]) => ({ coll: c, id, data, updated_at: new Date().toISOString() }))); if (error) fail(error);
    if (!subs[c]) return; const m = cache[c] || (cache[c] = new Map()); eintraege.forEach(([id, d]) => m.set(id, d)); emit(c);
  },
  collection: c => ({
    async add(d) { const ref = docRef(c + '/' + rid()); await ref.set(d); return ref; },
    onSnapshot(cb, err) { (subs[c] = subs[c] || []).push(cb); load(c).catch(e => err && err(e)); live(); return () => { subs[c] = subs[c].filter(f => f !== cb) }; }
  })
};

/* ---------- Ablage (Rechnungs-Originale, nur Eltern) ---------- */
// Dokumentablage für alle (Ordner je Person, "familie" oder "eltern"; Regeln in der Datenbank)
const ablage = {
  async upload(blob, { type, ordner }) { const id = (ordner || 'familie') + '/' + rid() + (type === 'application/pdf' ? '.pdf' : '.jpg'); const { error } = await sb.storage.from('dokumente').upload(id, blob, { contentType: type || blob.type }); if (error) fail(error); return { id }; },
  async delete(id) { const { error } = await sb.storage.from('dokumente').remove([id]); if (error) fail(error); },
  async url(id) { const { data, error } = await sb.storage.from('dokumente').createSignedUrl(id, 300); if (error) fail(error); return data.signedUrl; }
};
const assets = {
  async upload(blob, { type } = {}) { const id = rid() + (type === 'application/pdf' ? '.pdf' : '.jpg'); const { error } = await sb.storage.from('belege').upload(id, blob, { contentType: type || blob.type }); if (error) fail(error); return { id }; },
  async delete(id) { await sb.storage.from('belege').remove([id]); },
  async url(id) { const { data, error } = await sb.storage.from('belege').createSignedUrl(id, 300); if (error) fail(error); return data.signedUrl; },
  async bytes(id) { const { data, error } = await sb.storage.from('belege').download(id); if (error) fail(error); return await data.arrayBuffer(); }
};

/* ---------- KI über die Server-Funktion "ki" (Schlüssel liegt nur dort) ---------- */
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function callKi(body) {
  const { data, error } = await sb.functions.invoke('ki', { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); if (j?.error) m = j.error; if (j?.code) { const x = new Error(m); x.code = j.code; throw x; } } catch (e) { if (e.code) throw e; } fail({ message: m, code: 'ki' }); }
  return data;
}
const sample = {
  async limits() { return { webSearch: true }; },
  async json(prompt, opts = {}) {
    const images = await Promise.all((opts.images || []).slice(0, 6).map(b64));
    const r = await callKi({ task: 'prompt', prompt, images, webSearch: !!opts.webSearch });
    return r?.json ?? null;
  },
  // Lernkarten: Prompt wird auf dem Server gebaut (Kinderschutz)
  async lernkarten(p, imgs) {
    const images = await Promise.all((imgs || []).slice(0, 6).map(b64));
    const r = await callKi({ task: 'lernkarten', ...p, images });
    return r?.json ?? null;
  }
};

/* ---------- Downloads (PDFs) ---------- */
const downloads = {
  async save({ filename, data }) {
    const url = URL.createObjectURL(data); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
};

/* ---------- Login ---------- */
async function mitglied() {
  const { data: { user } } = await sb.auth.getUser(); if (!user) return null;
  const { data } = await sb.from('mitglieder').select('person,rolle').eq('user_id', user.id).maybeSingle();
  return data ? { ...data, email: user.email } : { person: null, rolle: null, email: user.email };
}
window.FZ = {
  sb, db, assets, ablage, sample, downloads, mitglied,
  async belegt() { const { data, error } = await sb.functions.invoke('belegt', { body: {} }); return error ? null : (data?.bloecke || []); },
  // Kalender-Link prüfen (null = Prüfung nicht möglich, z. B. alte Function-Version)
  async belegtPruefen(url, details) { const { data, error } = await sb.functions.invoke('belegt', { body: { pruefen: url, details: !!details } }); return error ? null : (data?.pruefung || null); },
  // Stundenplan aus dem freien WebUntis-Zugang der Schule ({server, schule, klasse})
  async untis(cfgU) {
    const { data, error } = await sb.functions.invoke('untis', { body: cfgU });
    if (!error) return data;
    let msg = '';
    try { msg = (await error.context.json()).error || ''; } catch (e) {}
    return { error: msg || (String(error.message || '').includes('404') || error.context?.status === 404 ? 'Die Funktion „untis“ ist noch nicht in Supabase eingespielt.' : 'Untis gerade nicht erreichbar.') };
  },
  onStatus(f) { onStatus = f; letzter = ''; melde(); },
  async login(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) fail(error); return mitglied(); },
  async logout() { await sb.auth.signOut(); try { localStorage.removeItem('fam_ich') } catch (e) {} location.reload(); },
  async reset(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (error) fail(error); },
  async newPassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); if (error) fail(error); },
  configured: !!(cfg.url && !cfg.url.includes('DEIN-PROJEKT') && cfg.anonKey && !cfg.anonKey.includes('DEIN-'))
};
})();

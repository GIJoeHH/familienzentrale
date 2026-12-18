// Supabase Edge Function "belegt": liest veröffentlichte Kalender (z. B. Outlook,
// Freigabe "Kann sehen, wann ich beschäftigt bin") und gibt NUR Zeitblöcke zurück:
// Datum, von, bis. Titel und Ort nur bei Quellen mit "details": true (z. B. SpielerPlus).
// Secret BELEGT_ICS = {"daniel":["https://outlook.office365.com/.../calendar.ics","webcal://pXX-caldav.icloud.com/published/2/..."]}
import { createClient } from "npm:@supabase/supabase-js@2";

const cors: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const TZ = "Europe/Berlin", TAGE = 60;

// Wandzeit in Berlin -> UTC-Millisekunden
function berlin(y: number, mo: number, d: number, h: number, mi: number) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asBerlin = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess - (asBerlin - guess);
}
function toBerlin(ms: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { datum: `${p.year}-${p.month}-${p.day}`, zeit: `${p.hour}:${p.minute}` };
}
function parseDt(v: string, params: string): { ms: number; allDay: boolean } | null {
  let m = v.match(/^(\d{4})(\d\d)(\d\d)$/);
  if (m || /VALUE=DATE(;|$)/.test(params) && (m = v.match(/^(\d{4})(\d\d)(\d\d)/))) return { ms: berlin(+m[1], +m[2], +m[3], 0, 0), allDay: true };
  m = v.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z?)$/);
  if (!m) return null;
  if (m[7]) return { ms: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]), allDay: false };
  return { ms: berlin(+m[1], +m[2], +m[3], +m[4], +m[5]), allDay: false }; // TZID: als Berliner Zeit
}
const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function events(ics: string, von: number, bis: number, mitFrei = false) {
  ics = ics.replace(/\r?\n[ \t]/g, "");
  const res: { s: number; e: number; allDay: boolean; t: string; o: string }[] = [];
  const un = (v?: string) => (v ?? "").replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
  const overrides = new Map<string, Set<number>>(); // UID -> RECURRENCE-ID
  const blocks = ics.split("BEGIN:VEVENT").slice(1).map((b) => b.split("END:VEVENT")[0]);
  const get = (b: string, k: string) => { const m = b.match(new RegExp("^" + k + "((?:;[^:\\n]*)?):(.*)$", "m")); return m ? { p: m[1] || "", v: m[2].trim() } : null; };
  for (const b of blocks) { const r = get(b, "RECURRENCE-ID"), u = get(b, "UID"); if (r && u) { const d = parseDt(r.v, r.p); if (d) (overrides.get(u.v) ?? overrides.set(u.v, new Set()).get(u.v)!).add(d.ms); } }
  for (const b of blocks) {
    // "frei" markierte Termine (iCloud: ganztägige standardmäßig) nur bei Kalendern mit Details zeigen
    if (/^STATUS:CANCELLED/m.test(b) || (!mitFrei && /^TRANSP:TRANSPARENT/m.test(b))) continue;
    const st = get(b, "DTSTART"); if (!st) continue;
    const s0 = parseDt(st.v, st.p); if (!s0) continue;
    const en = get(b, "DTEND"); const e0 = en ? parseDt(en.v, en.p) : null;
    const dur = e0 ? e0.ms - s0.ms : s0.allDay ? 864e5 : 36e5;
    const rr = get(b, "RRULE"), uid = get(b, "UID")?.v ?? "";
    const t = un(get(b, "SUMMARY")?.v).slice(0, 160), o = un(get(b, "LOCATION")?.v).slice(0, 160);
    const ex = new Set<number>([...b.matchAll(/^EXDATE([^:\n]*):(.*)$/gm)].flatMap((m) => m[2].split(",").map((v) => parseDt(v.trim(), m[1])?.ms ?? 0)));
    (overrides.get(uid) ?? []).forEach((x) => { if (!get(b, "RECURRENCE-ID")) ex.add(x); });
    const push = (s: number) => { if (!ex.has(s) && s < bis && s + dur > von) res.push({ s, e: s + dur, allDay: s0.allDay, t, o }); };
    if (!rr) { push(s0.ms); continue; }
    const R = Object.fromEntries(rr.v.split(";").map((x) => x.split("=")));
    const iv = +(R.INTERVAL || 1), count = R.COUNT ? +R.COUNT : Infinity;
    const until = R.UNTIL ? parseDt(R.UNTIL, "")?.ms ?? Infinity : Infinity;
    const local = toBerlin(s0.ms); const [hh, mm] = local.zeit.split(":").map(Number);
    const [Y, M, D] = local.datum.split("-").map(Number);
    const at = (y: number, mo: number, d: number) => s0.allDay ? berlin(y, mo, d, 0, 0) : berlin(y, mo, d, hh, mm);
    let n = 0;
    for (let i = 0; i < 2000 && n < count; i++) {
      let cands: number[] = [];
      if (R.FREQ === "DAILY") cands = [at(Y, M, D + i * iv)];
      else if (R.FREQ === "WEEKLY") {
        const base = new Date(Date.UTC(Y, M - 1, D + i * 7 * iv)); const mon = new Date(base); mon.setUTCDate(base.getUTCDate() - ((base.getUTCDay() + 6) % 7));
        const by = R.BYDAY ? R.BYDAY.split(",") : [DAYS[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()]];
        cands = by.map((d: string) => { const x = new Date(mon); x.setUTCDate(mon.getUTCDate() + ((DAYS.indexOf(d) + 6) % 7)); return at(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); }).sort((a: number, b: number) => a - b);
      } else if (R.FREQ === "MONTHLY" && !R.BYDAY) cands = [at(Y, M + i * iv, +(R.BYMONTHDAY || D))];
      else if (R.FREQ === "YEARLY") cands = [at(Y + i * iv, M, D)];
      else { push(s0.ms); break; } // seltene Regeln: nur erster Termin
      for (const c of cands) { if (c < s0.ms) continue; if (c > until || n >= count) { i = 1e9; break; } n++; push(c); }
      if (cands.length && cands[0] > bis) break;
    }
  }
  return res;
}

// webcal -> https; iCloud & Co. wollen einen normalen User-Agent und Accept-Header
const normUrl = (u: string) => String(u).trim().replace(/^webcals?:\/\//i, "https://");
const holen = (u: string) => fetch(normUrl(u), { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; Familienzentrale/1.0)", "Accept": "text/calendar, text/plain, */*" } });

// Einen Link vor dem Speichern prüfen: erreichbar? echter Kalender? wie viele Termine?
async function pruefe(url: string, details: boolean) {
  if (!/^https?:\/\//i.test(normUrl(url))) return { ok: false, grund: "kein_link" };
  try {
    const r = await holen(url);
    if (!r.ok) return { ok: false, grund: "http", status: r.status };
    const txt = await r.text();
    if (!/BEGIN:VCALENDAR/i.test(txt)) return { ok: false, grund: "kein_kalender", status: r.status };
    const von = Date.now() - 864e5, bis = Date.now() + TAGE * 864e5;
    const alle = events(txt, von, bis, true).length, sichtbar = events(txt, von, bis, details).length;
    return { ok: true, status: r.status, eintraege: (txt.match(/BEGIN:VEVENT/g) || []).length, termine: sichtbar, frei: alle - sichtbar };
  } catch (e) {
    return { ok: false, grund: "netz", fehler: (e as Error).message };
  }
}

Deno.serve(async (req) => {
  // Browser fragt vorab, welche Header erlaubt sind: alle angefragten zulassen
  cors["Access-Control-Allow-Headers"] = req.headers.get("access-control-request-headers") || cors["Access-Control-Allow-Headers"];
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    let key = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    try { key = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default || key; } catch { /* alte Schlüssel */ }
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return out({ error: "Nicht angemeldet" }, 401);
    const { data: m } = await sb.from("mitglieder").select("person").eq("user_id", user.id).maybeSingle();
    if (!m) return out({ error: "Kein Familienmitglied" }, 403);
    const body = await req.json().catch(() => ({}));
    if (body && typeof body.pruefen === "string") return out({ pruefung: await pruefe(body.pruefen.slice(0, 1000), !!body.details) });

    // pro Person ein Link oder eine Liste von Links (Outlook, iCloud, ...)
    // Eintrag: "link" (nur belegt) oder {"url":"link","details":true,"art":"Handball"}
    type Q = { url: string; details?: boolean; art?: string };
    const roh: Record<string, string | Q | (string | Q)[]> = JSON.parse(Deno.env.get("BELEGT_ICS") ?? "{}");
    const liste: [string, Q][] = Object.entries(roh).flatMap(([p, v]) => (Array.isArray(v) ? v : [v]).map((x) => [p, typeof x === "string" ? { url: x } : x] as [string, Q]));
    // In der App eingetragene Links (Tabelle kalender_quellen) mit Admin-Schlüssel lesen,
    // damit jeder die Zeiten aller sieht, die Links selbst aber geschützt bleiben.
    let admin = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    try { admin = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default || admin; } catch { /* alte Schlüssel */ }
    if (admin) {
      const sa = createClient(Deno.env.get("SUPABASE_URL")!, admin);
      const { data } = await sa.from("kalender_quellen").select("person,url,details");
      for (const r of data ?? []) liste.push([r.person, { url: r.url, details: r.details }]);
    }
    const quellen = liste.map(([p, q]) => [p, { ...q, url: normUrl(q.url) }] as [string, Q]);
    const von = Date.now() - 864e5, bis = Date.now() + TAGE * 864e5;
    const bloecke: { person: string; datum: string; von: string; bis: string; titel?: string; ort?: string; art?: string }[] = [];
    for (const [person, q] of quellen) {
      const url = q.url;
      try {
        const r = await holen(url);
        if (!r.ok) { console.error(person, "HTTP", r.status); continue; }
        for (const e of events(await r.text(), von, bis, !!q.details)) {
          // mehrtägige Blöcke je Tag aufteilen
          for (let s = e.s; s < e.e;) {
            const a = toBerlin(s); const [y, mo, d] = a.datum.split("-").map(Number);
            const tagEnde = berlin(y, mo, d + 1, 0, 0); const ende = Math.min(e.e, tagEnde);
            const ganz = e.allDay || (a.zeit === "00:00" && ende === tagEnde);
            bloecke.push({ person, datum: a.datum, von: ganz ? "" : a.zeit, bis: ganz ? "" : (ende === tagEnde ? "24:00" : toBerlin(ende).zeit),
              ...(q.details ? { titel: e.t, ort: e.o, art: q.art || "Sonstiges" } : {}) });
            s = ende;
          }
        }
      } catch (e) { console.error(person, e); }
    }
    return out({ bloecke });
  } catch (e) {
    console.error(e);
    return out({ error: (e as Error).message }, 500);
  }
});

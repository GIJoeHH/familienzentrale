// Supabase Edge Function "untis": liest den Stundenplan einer Klasse aus dem freien
// WebUntis-Zugang der Schule (ohne Login, nur was die Schule öffentlich zeigt).
// Keine Zugangsdaten, kein Secret. Nur angemeldete Familienmitglieder dürfen abrufen.
// Schulsuche: { suche: "Ossietzky Hamburg" } -> { schulen: [{name,adresse,server,schule}] }
// Body: { server: "hh5849.webuntis.com", schule: "hh5849", klasse: "8.1", extra?: ["8.5"], datum?: "2026-12-16" }
// Antwort: { klasse, raster: [{std,von,bis}], stunden: [{datum,von,bis,std,fach,fachLang,raum,status,text,klassen}] , wochen: [...] }
import { createClient } from "npm:@supabase/supabase-js@2";

const cors: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const hhmm = (n: number) => String(Math.floor(n / 100)).padStart(2, "0") + ":" + String(n % 100).padStart(2, "0");
const isoDatum = (n: number) => String(n).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3");
const plusTage = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function montag(d: string) { const t = new Date(d + "T12:00:00Z").getUTCDay(); return plusTage(d, t === 0 ? 1 : t === 6 ? 2 : 1 - t); }
const heuteBerlin = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());

export function status(cell: string, hatFach: boolean) {
  if (cell === "CANCEL" || cell === "FREE") return "entfall";
  if (cell === "SUBSTITUTION" || cell === "ROOMSUBSTITUTION" || cell === "SHIFT") return "vertretung";
  if (cell === "EXAM") return "pruefung";
  if (cell === "ADDITIONAL") return hatFach ? "zusatz" : "ereignis";
  return "normal";
}

async function untis(server: string, schule: string, pfad: string) {
  const r = await fetch(`https://${server}/WebUntis/api/public/${pfad}`, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "Mozilla/5.0 (Familienzentrale)",
      "Cookie": `schoolname="_${btoa(schule)}"`,
    },
    redirect: "follow",
  });
  if (!r.ok) throw new Error("Untis antwortet mit " + r.status);
  const j = await r.json().catch(() => null);
  if (!j) throw new Error("Untis liefert keine Daten");
  return j;
}

export function stundenAus(r: any, id: number, raster: { std: number; von: string; bis: string }[]) {
  const el = new Map<string, any>((r.elements || []).map((e: any) => [e.type + "_" + e.id, e]));
  const res: any[] = [];
  for (const p of r.elementPeriods?.[id] || []) {
    const names = (t: number, lang = false) => (p.elements || []).filter((e: any) => e.type === t).map((e: any) => { const x = el.get(t + "_" + e.id); return x ? (lang ? x.longName || x.name : x.name) : ""; }).filter(Boolean);
    const fach = names(3).join("/"), fachLang = names(3, true).join("/");
    const von = hhmm(p.startTime), bis = hhmm(p.endTime);
    const std = raster.find((x) => x.von === von)?.std ?? 0;
    res.push({
      datum: isoDatum(p.date), von, bis, std, fach, fachLang,
      raum: names(4).join(", "), klassen: names(1).length,
      status: status(p.cellState || "STANDARD", !!fach),
      text: String(p.lessonText || p.periodText || p.substText || "").slice(0, 160),
    });
  }
  return res.sort((a, b) => (a.datum + a.von).localeCompare(b.datum + b.von));
}

Deno.serve(async (req) => {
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

    const b = await req.json().catch(() => ({}));
    // Schulsuche über den offiziellen Untis-Schulfinder
    if (typeof b.suche === "string") {
      const q = b.suche.trim().slice(0, 80);
      if (q.length < 3) return out({ schulen: [] });
      const r = await fetch("https://mobile.webuntis.com/ms/schoolquery2", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "1", method: "searchSchool", params: [{ search: q }], jsonrpc: "2.0" }),
      });
      const j = await r.json().catch(() => null);
      if (j?.error) return out({ schulen: [], hinweis: "Zu viele Treffer, bitte genauer suchen (Name und Ort)." });
      return out({ schulen: (j?.result?.schools || []).slice(0, 20).map((s: any) => ({ name: s.displayName, adresse: s.address, server: s.server, schule: s.loginName })) });
    }
    const server = String(b.server || "").trim().toLowerCase();
    const schule = String(b.schule || "").trim();
    const klasse = String(b.klasse || "").trim();
    // Nur echte WebUntis-Server abfragen
    if (!/^[a-z0-9-]{2,40}\.webuntis\.com$/.test(server) || !/^[A-Za-z0-9 _.+-]{2,60}$/.test(schule)) return out({ error: "Schule oder Server ungültig" }, 400);
    if (!klasse || klasse.length > 20) return out({ error: "Bitte die Klasse angeben, z. B. 8.1" }, 400);

    const start = montag(/^\d{4}-\d\d-\d\d$/.test(b.datum || "") ? b.datum : heuteBerlin());
    const tg = await untis(server, schule, "timegrid").catch(() => null);
    const raster = (tg?.data?.rows || []).map((x: any) => ({ std: x.period, von: hhmm(x.startTime), bis: hhmm(x.endTime) }));

    const pc = await untis(server, schule, `timetable/weekly/pageconfig?type=1&date=${start}`);
    if (pc?.data?.error || !pc?.data?.elements) return out({ error: "Die Schule zeigt ihre Klassenpläne nicht ohne Login." }, 404);
    const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");
    const finde = (n: string) => pc.data.elements.find((e: any) => norm(e.name) === norm(n)) || pc.data.elements.find((e: any) => norm(e.longName || "") === norm(n));
    const k = finde(klasse);
    if (!k) return out({ error: `Klasse ${klasse} gibt es in Untis nicht.`, klassen: pc.data.elements.map((e: any) => e.name).slice(0, 80) }, 404);
    // Weitere Klassen, über die ein Kurs läuft (z. B. WP-Kurs über 8.5)
    const extra = (Array.isArray(b.extra) ? b.extra : []).slice(0, 3).map((x: unknown) => finde(String(x || "").slice(0, 20))).filter((x: any) => x && x.id !== k.id);

    const stunden: any[] = [], wochen: { start: string; ok: boolean }[] = [], gesehen = new Set<string>();
    for (const kl of [k, ...extra]) for (const w of [start, plusTage(start, 7)]) {
      const d = await untis(server, schule, `timetable/weekly/data?elementType=1&elementId=${kl.id}&date=${w}&formatId=1`).catch(() => null);
      const r = d?.data?.result?.data;
      if (kl === k) wochen.push({ start: w, ok: !!r });
      if (!r) continue;
      for (const x of stundenAus(r, kl.id, raster)) {
        const key = [x.datum, x.von, x.fach, x.raum, x.text].join("|");
        if (gesehen.has(key)) continue;
        gesehen.add(key);
        stunden.push(kl === k ? x : { ...x, ueber: kl.name });
      }
    }
    stunden.sort((a, b) => (a.datum + a.von).localeCompare(b.datum + b.von));
    return out({ klasse: k.name, raster, stunden, wochen, stand: new Date().toISOString() });
  } catch (e) {
    return out({ error: "Untis nicht erreichbar: " + String((e as Error).message || e).slice(0, 200) }, 502);
  }
});

// Gemeinsame Helfer der Oberflächentests: Beispieldaten, Testseite ohne Netz, Zählung der Fehler.
import { createRequire } from 'module';
export const { chromium, devices } = createRequire(import.meta.url)('playwright');
import { readFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const HERE = dirname(fileURLToPath(import.meta.url)); export const ROOT = join(HERE, '..', '..'); export const OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });
const TYP = { html: 'text/html', js: 'text/javascript', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json' };
export let fehler = 0; export const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEHLER ') + t); if (!b) fehler++; };

const daten = () => ({
  termine: {
    t1: { titel: 'Training', art: 'Handball', datum: '2026-12-18', von: '17:00', bis: '18:30', wer: ['finn'], ort: 'Sporthalle' },
    t2: { titel: 'Auswärtsspiel', art: 'Handball', datum: '2026-12-19', von: '10:00', wer: ['finn'] },
    t3: { titel: '', fach: 'Mathe', art: 'Klassenarbeit', datum: '2026-12-21', wer: ['kjell'] },
    t4: { titel: 'Elternabend', art: 'Schule', datum: '2026-12-17', von: '19:00', wer: ['daniel'] }
  },
  haushalt: {
    h1: { name: 'Tisch decken', rh: 't', wer: 'daniel', rot: '0', tag: '' },
    h2: { name: 'Müll rausbringen', rh: 'w', wer: 'daniel', rot: '0', tag: '4' },
    h3: { name: 'Bad putzen', rh: 'w', wer: 'daniel', rot: '0', tag: '0' },
    h4: { name: 'Wäsche', rh: 'w', wer: 'daniel', rot: '0', tag: '' },
    h5: { name: 'Staubsaugen', rh: 'w', wer: 'daniel', rot: '0', tag: '5' }
  },
  aufgaben: { a1: { titel: 'Blumen gießen', kategorie: 'haushalt', wer: 'daniel', wdh: { art: 'woechentlich', n: 1 }, start: '2026-12-11', prio: 'normal', teil: ['Küche', 'Wohnzimmer'] } },
  erledigt: { '2026-12-18_h1': { von: 'daniel' }, '2026-12-11_a1': { von: 'swantje', zeit: 1 } },
  geburtstage: { b1: { name: 'Finn', tag: '28.12.2012', gruppe: 'Familie', person: 'finn', punkte: ['Handball'] }, b2: { name: 'Oma Inge', tag: '02.01.1950', gruppe: 'Familie' } },
  geschenke: { g_b1: { geburtstag: 'b1', fuer: 'finn', ideen: [{ idee: 'Trikot', preis: '60 €' }], idee: 'Ball', status: 'planung' } },
  rechnungen: { r1: { absender: 'Praxis Dr. Beispiel', betrag: 84.5, faellig: '2026-12-10', rdatum: '2026-11-30', person: 'finn', art: 'arzt', bezahlt: false, diagnosen: [{ text: 'Bronchitis', region: 'brust' }] } },
  fixkosten: { fx1: { empfaenger: 'Stromanbieter Beispiel', betrag: 95, rhythmus: 1, kategorie: 'Energie', status: 'behalten', letzte: '2026-12-01' } },
  einkauf: { e1: { text: 'Milch', ok: false, von: 'daniel' } },
  fristen: { f1: { was: 'TÜV Camper', datum: '2027-01-05', wer: 'daniel' } },
  wuensche: {}, gerichte: { g1: { name: 'Lasagne', zutaten: 'Nudeln, Hack', mag: ['finn'] } }, plan: {}, lernsets: {}
});


// Beispiel-Wetter im Format von Open-Meteo (3 Tage stündlich ab 18.12.); f(tag, stunde) liefert Abweichungen
export const wetterDaten = (f = () => ({})) => {
  const tage = ['2026-12-18', '2026-12-19', '2026-12-20'], H = { time: [], temperature_2m: [], apparent_temperature: [], precipitation_probability: [], precipitation: [], snowfall: [], weather_code: [], wind_gusts_10m: [] };
  for (const d of tage) for (let h = 0; h < 24; h++) { const w = { t: 2, g: -1, pop: 10, pr: 0, sn: 0, c: 2, b: 20, ...f(d, h) };
    H.time.push(`${d}T${String(h).padStart(2, '0')}:00`); H.temperature_2m.push(w.t); H.apparent_temperature.push(w.g); H.precipitation_probability.push(w.pop); H.precipitation.push(w.pr); H.snowfall.push(w.sn); H.weather_code.push(w.c); H.wind_gusts_10m.push(w.b); }
  return { current: { temperature_2m: 3, apparent_temperature: 0, weather_code: 2 }, hourly: H,
    daily: { time: tage, weather_code: [2, 3, 61], temperature_2m_max: [5, 6, 9], temperature_2m_min: [0, 1, 4], precipitation_probability_max: [10, 20, 80] } };
};
export async function neueSeite(browser, { person = 'daniel', rolle = 'eltern', device = devices['iPhone 13'], tz = 'Europe/Berlin', zeit = '2026-12-18T09:00:00+01:00', fail = {}, ki = null, extra = {}, wetter = wetterDaten(), start = '' } = {}) {
  const ctx = await browser.newContext({ ...device, timezoneId: tz, locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.log('JS-Fehler:', e.message); fehler++; });
  await page.clock.install({ time: new Date(zeit) });
  await page.addInitScript(([d, p, r, f, k, t]) => { window.FAKE = { docs: d, person: p, rolle: r, fail: f, ki: k }; try { localStorage.clear(); if (t) localStorage.setItem('fam_tab', t); } catch (e) {} }, [(() => { const d = daten(); for (const [c, m] of Object.entries(extra)) d[c] = { ...(d[c] || {}), ...m }; return d; })(), person, rolle, fail, ki, start]);
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: TYP.js, body: readFileSync(join(HERE, 'fake-supabase.js')) });
    if (u.hostname === 'api.open-meteo.com') return wetter ? route.fulfill({ contentType: 'application/json', body: JSON.stringify(wetter) }) : route.abort();
    if (u.hostname === 'cdnjs.cloudflare.com') return route.fulfill({ contentType: TYP.js, body: '' });
    if (u.hostname === 'fz.test') { const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1); try { return route.fulfill({ contentType: TYP[f.split('.').pop()] || 'application/octet-stream', body: readFileSync(join(ROOT, f)) }); } catch { return route.fulfill({ status: 404, body: '' }); } }
    return route.abort();
  });
  await page.goto('https://fz.test/');
  await page.waitForFunction(() => document.getElementById('stat').textContent === 'live', null, { timeout: 5000 }).catch(() => {});
  return { ctx, page };
}
export const ueberlauf = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

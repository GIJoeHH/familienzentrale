// „Mehr“-Blatt: passt auf den Bildschirm, scrollt, Kacheln lassen sich per langem Drücken verschieben.
// Start: node tests/app/test-mehr.mjs   (Beispieldaten, kein Netz; echte Berührungen über das DevTools-Protokoll)
import { join } from 'path';
import { chromium, devices, OUT, fehler, ok, neueSeite } from './hilfe.mjs';
const browser = await chromium.launch();
const folge = page => page.$$eval('#more .tile', l => l.filter(k => k.offsetWidth).map(k => k.dataset.tab));
const mitte = (page, t) => page.$eval(`#more .tile[data-tab="${t}"]`, k => { const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const gespeichert = (page, p) => page.evaluate(p => window.FAKE.docs.einstellungen?.['cockpit_' + p], p);
const finger = async page => {
  const c = await page.context().newCDPSession(page), t = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  return { ab: p => t('touchStart', p), auf: () => t('touchEnd'), async weg(a, b, n = 12) { for (let i = 1; i <= n; i++) { await t('touchMove', { x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }); await page.waitForTimeout(16); } } };
};
const scroll = page => page.$eval('#more>div', d => d.scrollTop);
try {
  for (const [name, viewport] of [['iPhone 13 Safari', { width: 390, height: 664 }], ['iPhone 13 App', { width: 390, height: 797 }], ['iPhone SE', { width: 375, height: 553 }], ['Querformat', { width: 844, height: 340 }]]) {
    const { ctx, page } = await neueSeite(browser, { device: { ...devices['iPhone 13'], viewport } });
    await page.click('#moreBtn');
    const m = await page.$eval('#more>div', d => { const r = d.getBoundingClientRect(), h = d.querySelector('h2').getBoundingClientRect(); return { oben: r.top, titel: h.top, unten: r.bottom - innerHeight, rollt: getComputedStyle(d).overflowY }; });
    ok(m.oben >= 0 && m.titel >= 0 && m.unten <= 1 && m.rollt === 'auto', `${name}: oberer Rand und Titel sichtbar (${Math.round(m.oben)}px)`);
    await page.$eval('#more>div', d => { d.scrollTop = d.scrollHeight; });
    ok(await page.$eval('#more [data-logout]', b => b.getBoundingClientRect().bottom <= innerHeight) && await page.$eval('#moreX', b => b.getBoundingClientRect().top >= 0), `${name}: bis „Abmelden“ scrollbar, Schließen bleibt sichtbar`);
    await ctx.close();
  }
  const klein = { ...devices['iPhone 13'], viewport: { width: 390, height: 600 } };
  let { ctx, page } = await neueSeite(browser, { device: klein, extra: { einstellungen: { cockpit_daniel: { aus: ['wetter'], wochenbericht: false, _sicht: 'privat' } } } });
  let f = await finger(page);
  await page.click('#moreBtn');
  await page.screenshot({ path: join(OUT, 'iphone-mehr.png') });
  const start = await folge(page);
  // Wischen auf einer Kachel scrollt und verschiebt nicht
  let a = await mitte(page, 'lern'); await f.ab(a); await f.weg(a, { x: a.x, y: a.y - 150 }); await f.auf(); await page.waitForTimeout(400);
  ok(await scroll(page) > 50 && (await folge(page)).join() === start.join() && !(await page.$('#more.ordnen')), 'Wischen über Kacheln scrollt, nichts wird verschoben');
  await page.$eval('#more>div', d => { d.scrollTop = 0; });
  // Lang drücken und ziehen
  a = await mitte(page, 'rg'); const b = await mitte(page, 'kal');
  await f.ab(a); await page.waitForTimeout(550);
  ok(await page.$('#more.ordnen .tile.zieh[data-tab="rg"]'), 'langes Drücken hebt die Kachel an, Kacheln wackeln');
  await f.weg(a, b); await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, 'iphone-mehr-ziehen.png') });
  await f.auf(); await page.waitForTimeout(300);
  const soll = ['rg', ...start.filter(t => t !== 'rg')];
  ok((await folge(page)).join() === soll.join(), 'Rechnungen nach vorn gezogen, die anderen rücken nach');
  ok(await page.isVisible('#more') && await page.$('#more.ordnen') && await page.isHidden('#t-rg'), 'Loslassen öffnet den Bereich nicht');
  let g = await gespeichert(page, 'daniel');
  ok(g?.kacheln?.[0] === 'rg' && g.aus?.[0] === 'wetter' && g.wochenbericht === false && g._sicht === 'privat', 'Reihenfolge gespeichert, andere Einstellungen bleiben erhalten');
  // Im Anordnen-Modus: tippen öffnet nicht, wischen scrollt weiter, ziehen an den unteren Rand rollt mit
  a = await mitte(page, 'essen'); await page.touchscreen.tap(a.x, a.y); ok(await page.isVisible('#more') && await page.$('#more.ordnen'), 'Tippen beim Anordnen öffnet keinen Bereich');
  a = await mitte(page, 'lern'); await f.ab(a); await f.weg(a, { x: a.x, y: a.y - 150 }, 6); await f.auf(); await page.waitForTimeout(400);
  ok(await scroll(page) > 50 && (await folge(page)).join() === soll.join(), 'auch beim Anordnen scrollt schnelles Wischen');
  await page.$eval('#more>div', d => { d.scrollTop = 0; });
  a = await mitte(page, 'kal'); await f.ab(a); await page.waitForTimeout(250); await f.weg(a, { x: 340, y: 590 }); await page.waitForTimeout(900);
  ok(await scroll(page) > 50, 'Ziehen an den unteren Rand rollt das Blatt mit'); await f.auf(); await page.waitForTimeout(300);
  ok((await folge(page)).indexOf('kal') > 10, 'Kalender liegt jetzt weiter hinten');
  await page.click('#moreOrd'); ok(!(await page.$('#more.ordnen')), '„Fertig“ beendet das Anordnen');
  const ende = await folge(page); await page.click('#moreX'); await page.click('#moreBtn');
  ok((await folge(page)).join() === ende.join(), 'Reihenfolge bleibt nach Schließen und Öffnen');
  await page.tap('#more .tile[data-tab="rg"]'); ok(await page.isVisible('#t-rg') && await page.isHidden('#more'), 'normaler Tipp öffnet wieder den Bereich');
  await page.click('#moreBtn'); await page.click('#moreOrd'); await page.focus('#more .tile[data-tab="rg"]'); await page.keyboard.press('ArrowRight');
  ok((await folge(page))[1] === 'rg', 'Pfeiltasten verschieben ebenfalls');
  await ctx.close();
  // Gespeicherte Folge beim Start, unbekannte und neue Bereiche
  ({ ctx, page } = await neueSeite(browser, { extra: { einstellungen: { cockpit_daniel: { kacheln: ['pinn', 'gibtsnicht', 'kal', 'pinn'], _sicht: 'privat' } } } }));
  await page.click('#moreBtn'); { const l = await folge(page); ok(l[0] === 'pinn' && l[1] === 'reise' && l.indexOf('kal') < l.indexOf('essen') && l.length === start.length && new Set(l).size === l.length, 'gespeicherte Folge beim Start, fehlende Bereiche ergänzt, nichts doppelt'); }
  await ctx.close();
  // Speichern schlägt fehl: alte Folge und Hinweis
  ({ ctx, page } = await neueSeite(browser, { fail: { einstellungen: true } })); f = await finger(page);
  await page.click('#moreBtn'); a = await mitte(page, 'rg'); await f.ab(a); await page.waitForTimeout(550); await f.weg(a, await mitte(page, 'kal')); await f.auf(); await page.waitForTimeout(400);
  ok((await folge(page)).join() === start.join() && await page.isVisible('#toast'), 'Speichern fehlgeschlagen: Hinweis und alte Reihenfolge');
  await ctx.close();
  // Kind: keine Eltern-Kacheln, eigene Reihenfolge
  ({ ctx, page } = await neueSeite(browser, { person: 'finn', rolle: 'kind' })); f = await finger(page);
  await page.click('#moreBtn'); const kind = await folge(page); ok(!kind.some(t => ['rg', 'akte', 'fix', 'assist'].includes(t)), 'Finn: keine Eltern-Kacheln');
  a = await mitte(page, 'lern'); await f.ab(a); await page.waitForTimeout(550); await f.weg(a, await mitte(page, 'kal')); await f.auf(); await page.waitForTimeout(300);
  ok((await folge(page))[0] === 'lern' && (await folge(page)).length === kind.length && (await gespeichert(page, 'finn'))?.kacheln, 'Finn: eigene Reihenfolge gespeichert');
  await ctx.close();
  // Maus am schmalen Fenster
  ({ ctx, page } = await neueSeite(browser, { device: { viewport: { width: 700, height: 900 } } }));
  await page.click('#moreBtn'); await page.click('#moreOrd'); a = await mitte(page, 'essen'); { const z = await mitte(page, 'rg'); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(z.x, z.y, { steps: 8 }); await page.mouse.up(); }
  ok((await folge(page))[3] === 'essen' && await page.$('#more.ordnen'), 'Maus: Kachel ziehen'); await ctx.close();
} finally { await browser.close(); }
console.log(fehler ? `\n${fehler} FEHLER` : '\n„MEHR“-TESTS BESTANDEN');
process.exit(fehler ? 1 : 0);

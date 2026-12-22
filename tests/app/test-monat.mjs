// Oberflächentests: Tage im Essensplan tauschen, Monatsaktion, Start im gemerkten Bereich.
import { join } from 'path';
import { chromium, OUT, fehler, ok, neueSeite, ueberlauf } from './hilfe.mjs';
const geh = (page, t) => page.evaluate(t => document.querySelector(`[data-tab="${t}"]`).click(), t);
const docs = (page, c) => page.evaluate(c => window.FAKE_CTL.docs[c] || {}, c);
const warte = page => page.waitForTimeout(150);
const browser = await chromium.launch();
try {
  // 1) Essensplan: Woche 14.12. bis 20.12.2026 (Mo bis So)
  const E = { gerichte: { g1: { name: 'Lasagne' }, g2: { name: 'Fischstäbchen' }, g3: { name: 'Curry' } }, plan: { '2026-12-14': { gericht: 'g1', frei: '' }, '2026-12-15': { gericht: 'g2', frei: '' }, '2026-12-17': { gericht: 'g3', frei: '' }, '2026-12-19': { gericht: '', frei: 'Bei Oma' } } };
  let { ctx, page } = await neueSeite(browser, { extra: E });
  const tz = d => page.click(`[data-tz="2026-12-${d}"]`), akt = a => page.click(`[data-tza="${a}"]`);
  const plan = async () => Object.fromEntries(Object.entries(await docs(page, 'plan')).map(([d, p]) => [d.slice(8), p.gericht || p.frei]));
  await geh(page, 'essen'); await page.click('#wTausch');
  ok(await page.isDisabled('[data-tz="2026-12-16"]'), 'leerer Tag kann nicht in die Hand genommen werden');
  await tz(14); await tz(15); await tz(17);
  ok((await page.textContent('#wPlan')).match(/Lasagne/g).length === 1 && (await page.textContent('#tzTxt')).includes('Curry'), 'Vorschau: Lasagne auf Dienstag, Curry in der Hand');
  ok((await plan())['14'] === 'g1', 'vor dem Abschluss ist nichts gespeichert');
  await page.locator('#tzBar').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(OUT, 'iphone-tauschen.png') });
  ok(await ueberlauf(page) <= 0, 'Tauschen: kein horizontales Scrollen');
  await tz(14); await warte(page);
  { const p = await plan(); ok(p['14'] === 'g3' && p['15'] === 'g1' && p['17'] === 'g2', 'Ringtausch Mo → Di → Do → Mo'); }
  ok(await page.$eval('select[data-d="2026-12-15"]', s => s.value) === 'g1', 'Wochenplan zeigt den neuen Stand');
  await akt('undo'); await warte(page);
  { const p = await plan(); ok(p['14'] === 'g1' && p['15'] === 'g2' && p['17'] === 'g3', 'Rückgängig stellt alles wieder her'); }
  await page.click('#wTausch'); await tz(14); await tz(19); await akt('fertig'); await warte(page);
  { const p = await plan(); ok(p['14'] === 'Bei Oma' && p['19'] === 'g1', 'einfacher Tausch über „fertig“, freier Text wandert mit'); }
  await page.click('#wTausch'); await tz(15); await tz(16); await warte(page);
  { const p = await plan(); ok(p['15'] === '' && p['16'] === 'g2', 'auf leeren Tag gelegt: sofort fertig, alter Tag frei'); }
  await page.evaluate(() => { window.FAKE_CTL.docs.plan['2026-12-16'] = { gericht: 'g3', frei: '' }; document.dispatchEvent(new Event('visibilitychange')); }); await warte(page);
  await akt('undo'); await warte(page); ok((await plan())['16'] === 'g3', 'Rückgängig überschreibt keine neuere Änderung');
  await page.click('#wTausch'); await tz(17); await page.click('#wNext'); await page.click('[data-tz="2026-12-22"]'); await warte(page);
  { const p = await docs(page, 'plan'); ok(p['2026-12-22'].gericht === 'g3' && !p['2026-12-17'].gericht, 'Tausch über die Woche hinweg'); }
  await akt('ok'); await page.click('#wPrev'); await page.click('#wTausch'); await tz(14); await tz(16); await akt('zurueck'); await akt('ab');
  ok((await plan())['14'] === 'Bei Oma' && await page.isVisible('select[data-d="2026-12-14"]'), 'Abbrechen ändert nichts');
  await ctx.close();
  ({ ctx, page } = await neueSeite(browser, { extra: E, fail: { plan: true } })); await geh(page, 'essen'); await page.click('#wTausch'); await tz(14); await tz(15); await akt('fertig'); await warte(page);
  ok((await plan())['14'] === 'g1' && (await page.textContent('#toast')).includes('Berechtigung') && (await page.textContent('#tzTxt')).includes('Fischstäbchen'), 'Speichern schlägt fehl: Plan unverändert, Auswahl bleibt');
  await ctx.close();
  ({ ctx, page } = await neueSeite(browser, { extra: { ...E, plan: { '2026-12-18': { gericht: 'g1', frei: '' }, '2026-12-19': { gericht: 'g2', frei: '' } } } })); await geh(page, 'essen'); await page.click('#wTausch'); await tz(18); await tz(19); await akt('fertig'); await warte(page); await geh(page, 'home');
  ok((await page.textContent('#hEssen')).includes('Fischstäbchen'), 'Übersicht zeigt nach dem Tausch das neue Essen für heute');
  await ctx.close();

  // 2) Monatsaktion, Kind
  const M = { aktionsideen: { i1: { text: 'Kletterpark', notiz: 'ca. 80 €', von: 'daniel', mag: ['daniel'], erstellt: 1 }, i2: { text: 'Paddeln auf der Alster', von: 'kjell', mag: ['kjell', 'finn'], erstellt: 2 }, i3: { text: 'Kino', von: 'swantje', mag: [], erstellt: 3 } }, monatsaktionen: { '2026-11': { idee: 'i3', titel: 'Kino' } } };
  ({ ctx, page } = await neueSeite(browser, { person: 'finn', rolle: 'kind', extra: M })); await geh(page, 'monat');
  ok(!(await page.$('#mPlan select')) && !(await page.$('[data-mip]')), 'Finn: Monate ansehen, nicht festlegen');
  ok((await page.$$('[data-mia="del"]')).length === 0, 'Finn: fremde Vorschläge nicht löschbar');
  await page.fill('#miText', '<b>Escape Room</b>'); await page.click('#miAdd'); await warte(page);
  { const n = Object.values(await docs(page, 'aktionsideen')).find(i => i.text.includes('Escape')); ok(n && n.von === 'finn' && n.mag[0] === 'finn', 'Finn reicht einen Vorschlag ein'); }
  ok((await page.$$('[data-mia="del"]')).length === 1 && !(await page.$('#miList h3 b')), 'eigener Vorschlag löschbar, Text wird nicht als HTML gelesen');
  await page.click('[data-mi="i1"] [data-mia="mag"]'); await warte(page);
  ok((await docs(page, 'aktionsideen')).i1.mag.join() === 'daniel,finn', 'Finn stimmt für einen Vorschlag');
  ok(!(await page.textContent('#hAufL')).includes('Monatsaktion'), 'Finn bekommt keinen Planungshinweis');
  ok(await ueberlauf(page) <= 0, 'Finn: kein horizontales Scrollen');
  await page.screenshot({ path: join(OUT, 'iphone-monat-finn.png'), fullPage: true });
  await ctx.close();

  // 3) Monatsaktion, Eltern
  ({ ctx, page } = await neueSeite(browser, { extra: M }));
  ok((await page.textContent('#hAufL')).includes('Monatsaktion für Dezember noch offen'), 'Hinweis: Monat noch offen');
  await geh(page, 'monat');
  ok((await page.$eval('#mPlan select', s => s.options[1].text)).startsWith('Paddeln'), 'Auswahl nach Beliebtheit sortiert');
  ok((await page.textContent('#miList .done-l')).includes('Kino'), 'schon gemachte Aktion einsortiert');
  await page.selectOption('[data-ma="2026-12"]', 'i1'); await warte(page);
  await page.fill('[data-md="2026-12"]', '2026-12-27'); await page.locator('[data-md="2026-12"]').blur(); await warte(page);
  { const t = (await docs(page, 'termine'))['aktion_2026-12']; ok(t && t.titel === 'Kletterpark' && t.datum === '2026-12-27' && t.wer.length === 4 && t.art === 'Familie', 'Tag gewählt: Termin im Kalender für alle vier'); }
  await page.fill('[data-md="2026-12"]', '2027-01-03'); await page.locator('[data-md="2026-12"]').blur(); await warte(page);
  ok((await docs(page, 'termine'))['aktion_2026-12'].datum === '2026-12-27' && await page.inputValue('[data-md="2026-12"]') === '2026-12-27', 'Tag aus anderem Monat wird abgelehnt');
  await page.selectOption('[data-ma="2026-12"]', 'i2'); await warte(page);
  ok((await docs(page, 'termine'))['aktion_2026-12'].titel.startsWith('Paddeln'), 'Aktion geändert: Termin wandert mit');
  await page.selectOption('[data-mi="i1"] [data-mip]', '2027-02'); await warte(page);
  ok((await docs(page, 'monatsaktionen'))['2027-02'].idee === 'i1' && (await page.textContent('[data-mi="i1"]')).includes('geplant für Februar 2027'), 'Vorschlag direkt einplanen');
  await page.selectOption('[data-ma="2027-01"]', '__neu'); await warte(page); await page.fill('#miText', 'Schlittschuhlaufen'); await page.click('#miAdd'); await warte(page);
  ok((await docs(page, 'monatsaktionen'))['2027-01'].titel === 'Schlittschuhlaufen' && await page.$eval('[data-ma="2027-01"]', s => s.selectedOptions[0].text.startsWith('Schlittschuh')), 'neue Aktion direkt für einen Monat eintragen');
  await page.screenshot({ path: join(OUT, 'iphone-monat.png'), fullPage: true });
  await page.click('[data-mi="i1"] [data-mia="del"]'); await page.click('[data-mi="i1"] [data-mia="del"]'); await warte(page);
  ok(await page.$eval('[data-ma="2027-02"]', s => s.selectedOptions[0].text) === 'Kletterpark', 'gelöschter Vorschlag: Monat behält die Aktion');
  ok(await ueberlauf(page) <= 0, 'Eltern: kein horizontales Scrollen');
  await geh(page, 'home'); { const t = await page.textContent('#hMonat'); ok(t.includes('Paddeln') && t.includes('27.12.') && t.includes('Schlittschuhlaufen'), 'Übersicht: dieser und nächster Monat'); }
  await page.locator('[data-karte="monat"]').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(OUT, 'iphone-monat-uebersicht.png') });
  await geh(page, 'monat'); await page.selectOption('[data-ma="2026-12"]', ''); await warte(page);
  ok(!(await docs(page, 'termine'))['aktion_2026-12'] && !(await docs(page, 'monatsaktionen'))['2026-12'], 'Monat geleert: Termin ist weg');
  await page.click('#mPrev'); ok((await page.textContent('#mPlan')).includes('November 2026') && (await page.textContent('#mPlan')).includes('gemacht'), 'Rückblick auf frühere Monate');
  await ctx.close();
  ({ ctx, page } = await neueSeite(browser, { extra: M, zeit: '2026-12-22T09:00:00+01:00', device: { viewport: { width: 1280, height: 860 } } }));
  ok((await page.textContent('#hAufL')).includes('Monatsaktion für Januar'), 'ab dem 21.: Hinweis gilt dem nächsten Monat');
  await geh(page, 'monat'); await warte(page); await page.screenshot({ path: join(OUT, 'desktop-monat.png') }); ok(await ueberlauf(page) <= 0, 'Desktop: kein horizontales Scrollen');
  await ctx.close();

  // 4) App startet auch, wenn zuletzt einer dieser Bereiche offen war
  for (const start of ['monat', 'pinn', 'reise', 'dinge', 'geld', 'schule', 'woche', 'assist', 'doks', 'verlauf']) {
    ({ ctx, page } = await neueSeite(browser, { start, extra: M }));
    ok(await page.textContent('#stat') === 'live' && await page.isVisible('#t-' + start), `Start im Bereich „${start}“`); await ctx.close();
  }
} finally { await browser.close(); }
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE TESTS ZU TAUSCH UND MONATSAKTION BESTANDEN');
process.exit(fehler ? 1 : 0);

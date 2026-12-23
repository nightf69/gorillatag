// node filmer.js nom secondes [dossier] : écrit dossier/nom.json. Servir sur le port 8040 un dossier qui contient gorillatag et f1, avec Playwright installé.
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [nom, dur, d = 'seances'] = process.argv.slice(2), L = ['archer', 'brigand', 'colosse', 'heros'], i = +nom.replace(/\D/g, '') || 0, base = process.env.BASE || 'http://localhost:8040/gorillatag/', f1 = process.env.F1 || '../../../f1/';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600))); p.on('pageerror', e => (console.log('ERR', e.message), process.exit(1)));
  await p.goto(`${base}outils/gestes/filmer.html?p=${L[i % 4]}&f1=${f1}`); await p.waitForFunction('window.pret', null, { timeout: 25000 }); fs.mkdirSync(d, { recursive: true });
  if (process.env.POSES) { for (const [n, o] of Object.entries({ droit: {}, course: { h: { L: -.9, R: -.1 } }, haut: { h: { L: .9, R: .9 } }, grimpe: { h: { L: -.3, R: .9 } }, penche: { inc: 15 } })) { await p.evaluate(o => voir(o), o); await p.screenshot({ path: `${d}/pose_${n}.png`, clip: { x: 0, y: 0, width: 480, height: 360 } }); } return b.close(); }
  const r = await p.evaluate(([ms, m]) => filmer(ms, m), [dur * 1000, i % 3 === 2 ? 'lite' : 'full']); fs.writeFileSync(`${d}/${nom}.json`, r); const J = JSON.parse(r); console.log(nom, L[i % 4], J.length, 'images', J.filter(x => x.lm).length, 'lues', new Set(J.map(x => x.S)).size, 'séances'); await b.close();
})();

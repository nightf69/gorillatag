// Les vrais modules du jeu, jugés sur les séances filmées : node juger.mjs seances/*.json
// Le gorille est posé sur un sol plat ; pour la grimpe, un mur sans fin se dresse devant lui.
import fs from 'fs';
const { Corps, UTILES } = await import('../../js/corps.js'), { Joueur } = await import('../../js/joueur.js');
const tri = a => [...a].sort((x, y) => x - y), med = a => a.length ? tri(a)[a.length >> 1] : NaN, q90 = a => a.length ? tri(a)[Math.floor(a.length * .9)] : NaN, pc = (a, b) => b ? (100 * a / b).toFixed(0) + ' %' : '-';
const plat = { mur: false, sol: () => 0, appui: () => ({ y: 0, o: null, matiere: 'terre' }), repousser(p) { if (!this.mur || p.z > -.3) return null; p.z = -.3; return { x: 0, z: 1 }; }, prise(w, max) { const d = Math.abs(w.z + .75); return this.mur && w.y > .3 && d < max ? { d, x: w.x, y: w.y, z: -.75, nx: 0, ny: 0, nz: 1, o: null, haut: null, matiere: 'roche' } : null; } };
const B = { images: 0, lues: 0, secondes: 0, battus: 0, frappes: 0, vides: 0, repos: 0, vit: [], sauts: 0, sautsVus: 0, lat: [], sautTrop: 0, bon: 0, faux: 0, droit: [], bras: 0, brasVus: 0, brasTrop: 0, monte: [], err: [], chutes: 0, retard: [] }, det = process.env.DETAIL;
for (const fic of process.argv.slice(2)) {
  const par = {}; JSON.parse(fs.readFileSync(fic)).forEach(r => (par[r.S] ||= []).push(r));
  for (const s in par) {
    const L = par[s]; if (L.length < 80) continue; B.secondes += L.at(-1).t - L[0].t; let ev = [], lab = '', t0 = 0, dr = 0, attS = null, attB = null, av = null, seg = null; const C = new Corps(e => ev.push({ t: e })), J = new Joueur(plat); J.placer(0, 0, 0);
    const fermer = () => { if (!seg) return; if (seg.lab === 'course' && seg.d > 3) B.vit.push(J.parcouru / seg.d); if (seg.lab === 'grimpe' && seg.d > 3) B.monte.push(J.pieds / seg.d); seg = null; };
    for (const r of L) {
      ev = []; let lm = null; if (r.lm) { lm = []; UTILES.forEach((i, k) => lm[i] = { x: r.lm[k][0], y: r.lm[k][1], visibility: r.lm[k][2] }); B.lues++; } B.images++; C.lire(null, lm, r.asp, r.t); if (r.droit && !dr && C.vu) { dr = 1; C.droit(); }
      if (r.lab !== lab) { fermer(); lab = r.lab; t0 = r.t; plat.mur = lab === 'grimpe'; if (lab === 'course' || lab === 'grimpe') { J.placer(0, 0, 0); seg = { lab, d: 0 }; } if (lab === 'saut') { B.sauts++; attS = r.t; } if (lab === 'monteb') { B.bras++; attB = r.t; } }
      const u = r.t - t0; if (seg) seg.d = u; if (dr) { const n = Math.round(120 / r.fps); for (let i = 0; i < n; i++) { J.pas(1 / r.fps / n, { mains: C.mains, vire: 0 }); ev.push(...J.ev); J.ev.length = 0; } }
      // une main qui passe à mi-course en descendant : un battement attendu
      if (av && dr && (lab === 'course' || lab === 'coursevire')) for (const k of ['hG', 'hD']) if (av[k] > -.62 && r[k] <= -.62) B.battus++;
      if (dr && lab === 'course') { B.err.push(Math.abs(C.mains[0].y - r.hG), Math.abs(C.mains[1].y - r.hD)); if (u > .4) B.droit.push(Math.abs(C.vire)); } if (dr && (lab === 'penche' || (lab === 'coursevire' && Math.abs(r.inc) > 9))) C.vire * r.inc > 0 && Math.abs(C.vire) > .12 ? B.bon++ : B.faux++;
      if (lab === 'repos') B.repos += 1 / r.fps;
      for (const e of ev) { if (e.t === 'frappe') { if (lab === 'course' || lab === 'coursevire') B.frappes++; else if (lab === 'repos') B.vides++; } if (e.t === 'saut') { if (attS !== null && r.t - attS < .7) { B.sautsVus++; B.lat.push(r.t - attS); attS = null; } else if (lab === 'course' || lab === 'coursevire' || lab === 'repos') { B.sautTrop++; if (det) console.log('saut en trop', fic, s, r.t, lab); } } if (e.t === 'bras') { if (attB !== null && r.t - attB < 1.7) { B.brasVus++; attB = null; } else B.brasTrop++; } }
      if (det === lab) console.log(s, r.t.toFixed(2), lab, 'vrai', r.hG, r.hD, r.inc, 'lu', C.mains.map(m => m.y.toFixed(2)).join(' '), 'vire', C.vire.toFixed(2), C.incl.toFixed(1), 'x', C.mains.map(m => m.x.toFixed(2)).join(' '), ev.map(e => e.t).join()); av = r;
    } fermer();
  }
}
console.log(`${B.secondes.toFixed(0)} s de film, ${B.images} images, ${pc(B.lues, B.images)} lues`);
console.log(`course : ${B.frappes} frappes pour ${B.battus} battements, vitesse ${med(B.vit).toFixed(1)} m/s (de ${Math.min(...B.vit).toFixed(1)} à ${Math.max(...B.vit).toFixed(1)}), hauteur de main à ${med(B.err).toFixed(2)} près (9 sur 10 sous ${q90(B.err).toFixed(2)}) | au repos : ${B.vides} frappes en ${B.repos.toFixed(0)} s`);
console.log(`virage : bon côté ${pc(B.bon, B.bon + B.faux)} | en ligne droite : ${med(B.droit).toFixed(2)}, 9 sur 10 sous ${q90(B.droit).toFixed(2)}`);
console.log(`sauts ${B.sautsVus}/${B.sauts}, retard ${med(B.lat).toFixed(2)} s, en trop ${B.sautTrop} | bras levés ${B.brasVus}/${B.bras}, en trop ${B.brasTrop}`);
console.log(`grimpe : ${med(B.monte).toFixed(2)} m/s (${B.monte.map(x => x.toFixed(1)).join(' ')})`);

// Les backrooms en images : papier peint, moquette et faux plafond en bas, béton et tôle dans les combles.
// La lumière des néons est calculée une fois, facette par facette, et les murs l'arrêtent.
import * as THREE from 'three';
import { borne, mel, doux } from './outils.js';
import { matiere } from './rendu.js';
import { DecorBati } from './batis.js';
import { Tas, T, melC, fois, facette, GRAIN as K } from './tas.js';

const L = (...h) => h.map(T), FAUX = 4.2, DALLE = 4.7, HAUT = 9.6, BORD = 32, PORTEE = 11.5;
const C = { papier: L('#dfcd8a', '#d3bd74', '#eadba3'), tache: T('#94804a'), moquette: L('#ab9659', '#9b864c', '#bba66b'), dalle: L('#e4dcb8', '#d8cea4'), plinthe: T('#7d6a33'), cadre: T('#6b5528'), tissu: L('#7f8f86', '#738278'), beton: L('#8d897b', '#7b776b', '#9c9888'), tole: L('#a7aca9', '#90969a'), fer: T('#4a4c48'), bois: L('#8a6a42', '#775a37'), rebond: L('#b4502f', '#c9683f') };
/** Les ampoules des combles, et les grandes rampes au-dessus de la salle du Pilier : x, y, z, force. */
const HAUTES = [[-4.6, 9.2, -8, 3.4], [4.6, 9.2, -8, 3.4], [-4.6, 9.2, 3, 3.4], [4.6, 9.2, 3, 3.4], [-12.5, 8.1, -21, 1.6], [-3, 8, 19.3, 1.6], [23.4, 7.9, 6.4, 1.6], [20, 8.4, -20, 2.4], [-26, 8.1, 14, 1.5], [24, 8.4, 24, 2.4], [-21, 8.1, -6, 1.5], [10, 8.1, -22, 1.3], [-18, 8.1, 26, 1.5], [12, 8.1, 25, 1.4], [15.6, 8.1, -9, 1.3], [-24, 8.1, -25, 1.4]];

export class DecorBackrooms extends DecorBati {
  constructor(R, M, nom) { super(R, M, nom); this.C = C; }

  // ------------------------------------------------------------------ la lumière
  /** Un néon par case couverte ; un sur quatre est mort, quelques-uns clignotent. */
  allumer() {
    const { M, b } = this; this.neons = []; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { if (M.ouvert(i, j)) continue; const h = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, salle = i > 4 && i < 11 && j > 4 && j < 13; this.neons.push({ x: -30 + 4 * i, y: FAUX - .06, z: -30 + 4 * j, f: 1.25, mort: h < (salle ? .12 : .27), cligne: h > .955 }); }
    this.sources = [...this.neons.filter(o => !o.mort), ...HAUTES.map(([x, y, z, f]) => ({ x, y, z, f, haute: true }))]; this.caseL = new Map();
    for (const s of this.sources) { s.voisins = M.blocs.filter(o => Math.hypot(Math.max(0, Math.abs(o.x - s.x) - o.lx), Math.max(0, Math.abs(o.z - s.z) - o.lz)) < PORTEE && (s.haute || o.bas < FAUX)); for (let i = Math.floor((s.x - PORTEE) / 4); i <= (s.x + PORTEE) / 4; i++) for (let j = Math.floor((s.z - PORTEE) / 4); j <= (s.z + PORTEE) / 4; j++) { const k = i * 100 + j; if (!this.caseL.has(k)) this.caseL.set(k, []); this.caseL.get(k).push(s); } }
  }
  /** La lumière reçue en p par une surface tournée vers n. */
  jour(p, n) {
    const q = { x: p[0] + n[0] * .09, y: p[1] + n[1] * .09, z: p[2] + n[2] * .09 }; let k = q.y > DALLE ? .30 : .40; const pris = this.M.blocs.filter(o => this.M.coupe(o, q, q, 0)); // un bout de facette caché dans le mur d'à côté : ce mur-là ne fait pas d'ombre
    for (const s of this.caseL.get(Math.floor(q.x / 4) * 100 + Math.floor(q.z / 4)) || []) {
      const dx = s.x - q.x, dy = s.y - q.y, dz = s.z - q.z, d = Math.hypot(dx, dy, dz) || 1e-3; if (d > PORTEE || (!s.haute && q.y > DALLE - .1)) continue; const w = .22 + .78 * (dx * n[0] + dy * n[1] + dz * n[2]) / d; if (w <= 0) continue;
      const a = s.f * w * (1 - d / PORTEE) / (1 + d * d * (s.haute ? .035 : .11)); if (a < .012) continue; const L = s.haute && s.f < 3 ? [0] : [-.8, .8]; for (const u of L) { const e = { x: s.x + u, y: s.y, z: s.z }; let ok = true; for (const o of s.voisins) if (!pris.includes(o) && this.M.coupe(o, e, q, 0)) { ok = false; break; } if (ok) k += a / L.length; } } // les deux bouts du tube : l'ombre a un bord doux
    return Math.min(k, 1.7);
  }
  /** Une couleur, éclairée. */
  sous(col) { return (p, n) => { const q = typeof col === 'function' ? col(p, n) : col, k = this.jour(p, n); return [q[0] * k, q[1] * k * .985, q[2] * k * .93]; }; }
  /** Un long rectangle, coupé en morceaux pour que la lumière y varie. */
  bande(t, P, u0, u1, y0, y1, col, e = .015, k = K.lisse) { const n = Math.max(1, Math.round((u1 - u0) / 1.3)); for (let i = 0; i < n; i++) this.plaque(t, P, mel(u0, u1, i / n), mel(u0, u1, (i + 1) / n), y0, y1, col, k, e); }

  // ------------------------------------------------------------------ le sol
  terrain() {
    this.allumer(); const { M, b, r } = this, c = this.q.maille, n = Math.ceil(33 / c), w = 2 * n + 1, P = [], t = new Tas(); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (i + (j & 1) * .5) * c + (r() - .5) * c * .4, z = j * c + (r() - .5) * c * .4; P.push([x, M.sol(x, z), z]); }
    const col = this.sous(p => { const [x, y, z] = p; let q = melC(C.moquette[0], C.moquette[1], borne(.5 + b.fbm(x * .12, z * .12, 3) * 1.6)); q = melC(q, C.moquette[2], doux(.15, .6, b.n(x * .5, z * .5)) * .5); q = melC(q, C.tache, doux(.34, .62, b.n(x * .19 + 40, z * .19)) * .75); if (y < -.03) q = melC(q, T('#6f7446'), doux(0, -.4, y) * .8); return this.nuance(fois(q, this.pied(x, z)), .045); });
    for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, B = a + 1, c1 = a + w, d = c1 + 1, m = P[a]; if (Math.abs(m[0]) > BORD + 1 || Math.abs(m[2]) > BORD + 1) continue; if ((j - n) & 1) { t.tri(P[a], P[c1], P[d], col, null, null, null, K.moquette); t.tri(P[a], P[d], P[B], col, null, null, null, K.moquette); } else { t.tri(P[a], P[c1], P[B], col, null, null, null, K.moquette); t.tri(P[B], P[c1], P[d], col, null, null, null, K.moquette); } }
    this.sol = this.ajouter(t.geo(), this.mat, { ombre: false });
  }

  // ------------------------------------------------------------------ les murs du tour, le faux plafond, le toit
  /** Le papier peint : jauni par endroits, taché par le bas. */
  jauni(g = 0) { const { b } = this; return this.sous(p => { const [x, y, z] = p; let q = melC(C.papier[0], C.papier[1], borne(.5 + b.n((x + z) * .16 + g, y * .3) * 1.1)); q = melC(q, C.papier[2], doux(.1, .7, b.n(x * .4, z * .4 + y * .2)) * .5); q = melC(q, C.tache, doux(.30, .72, b.n((x + z) * .28 + 9, y * .16)) * .55 + doux(1.1, 0, y) * .22); return this.nuance(q, .03); }); }
  brut(g = 0) { const { b } = this; return this.sous(p => { const [x, y, z] = p; let q = melC(C.beton[0], C.beton[1], borne(.5 + b.n((x + z) * .3 + g, y * .5))); q = melC(q, C.beton[2], doux(.2, .7, b.n(x * .7, z * .7 + y)) * .6); return this.nuance(q, .05); }); }
  mur(t, P, u0, u1, y0, y1, g) { this.carreler(t, P, u0, u1, y0, y1, this.jauni(g), { pas: 1.1, k: K.papier }); if (y0 < .3) this.bande(t, P, u0 - .02, u1 + .02, Math.max(y0, -.9), .17, this.sous(C.plinthe), .022); }
  enceinte() {
    const { M } = this, t = new Tas(); for (const [P, u0, u1, i] of this.cotes()) { this.mur(t, P, u0, u1, -.35, FAUX, i * 5); this.carreler(t, P, u0, u1, DALLE - .5, HAUT + .5, this.brut(i), { pas: 1.8, k: K.roche }); }
    this.sorties(t); this.plafonds(t); const Y = HAUT + .38, gris = this.sous(() => this.nuance(fois(C.beton[1], .8), .06)); for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) { const [a, b, c, d] = [i * 4, i * 4 + 4, j * 4, j * 4 + 4]; t.quad([a, Y, c], [b, Y, c], [b, Y, d], [a, Y, d], gris, null, K.roche); }
    for (let k = -28; k < 30; k += 8) for (let z = -30; z < 32; z += 4) t.boite(k, HAUT + .24, z, .16, .16, 2, 0, this.sous(() => this.nuance(C.fer, .08)), { k: K.lisse }); this.ajouter(t.geo(), this.mat, { ombre: false });
  }
  plafonds(t) {
    const { M } = this, E = .2, blanc = this.sous(() => this.nuance(melC(C.dalle[0], C.dalle[1], this.r()), .03)), taches = this.sous(p => { const q = melC(C.dalle[0], C.dalle[1], this.r()); return this.nuance(melC(q, C.tache, doux(.32, .66, this.b.n(p[0] * .3 + 5, p[2] * .3)) * .7), .03); }), dos = this.sous(p => this.nuance(melC(C.beton[2], C.beton[1], borne(.5 + this.b.n(p[0] * .3, p[2] * .3))), .06));
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { if (M.ouvert(i, j)) continue; const x0 = -BORD + 4 * i, z0 = -BORD + 4 * j, o = [M.ouvert(i - 1, j), M.ouvert(i + 1, j), M.ouvert(i, j - 1), M.ouvert(i, j + 1)], X = [x0 - (o[0] ? E : 0), x0 + 2, x0 + 4 + (o[1] ? E : 0)], Z = [z0 - (o[2] ? E : 0), z0 + 2, z0 + 4 + (o[3] ? E : 0)];
      for (const a of [0, 1]) for (const b of [0, 1]) { const A = [X[a], Z[b]], B = [X[a + 1], Z[b]], D = [X[a + 1], Z[b + 1]], F = [X[a], Z[b + 1]], h = (q, y) => [q[0], y, q[1]]; t.quad(h(A, FAUX), h(B, FAUX), h(D, FAUX), h(F, FAUX), taches, null, K.dalle); t.quad(h(A, DALLE), h(F, DALLE), h(D, DALLE), h(B, DALLE), dos, null, K.dalle); }
      // la tranche, au bord des trous
      const tranche = [[o[0], -1, 0], [o[1], 1, 0], [o[2], 0, -1], [o[3], 0, 1]]; for (const [ouvert, nx, nz] of tranche) if (ouvert) { const P = this.face(x0 + 2, z0 + 2, nx, nz, 2 + E); this.bande(t, P, -2 - E, 2 + E, FAUX, FAUX + .1, blanc, 0); this.bande(t, P, -2 - E, 2 + E, FAUX + .1, DALLE, dos, 0, K.roche); this.bande(t, P, -2 - E, 2 + E, DALLE - .07, DALLE + .005, this.sous(C.tole[0]), .012); } }
    for (const o of this.neons) { const q = (y, e) => [[o.x - 1 - e, y, o.z - .5 - e], [o.x + 1 + e, y, o.z - .5 - e], [o.x + 1 + e, y, o.z + .5 + e], [o.x - 1 - e, y, o.z + .5 + e]]; t.quad(...q(FAUX - .012, .07), fois(C.dalle[0], .55), null, K.lisse); const c = o.mort ? [.20, .18, .11] : [2.5, 2.3, 1.55], tas = o.cligne && !o.mort ? (this.clignotants ||= []).push(o) && new Tas() : o.mort ? t : this.lum; tas.quad(...q(FAUX - .03, 0), c, null, K.lisse); if (o.cligne && !o.mort) o.tas = tas; for (const z of [-.17, .17]) t.quad([o.x - 1, FAUX - .04, o.z + z - .015], [o.x + 1, FAUX - .04, o.z + z - .015], [o.x + 1, FAUX - .04, o.z + z + .015], [o.x - 1, FAUX - .04, o.z + z + .015], fois(C.dalle[0], o.mort ? .3 : 1.1), null, K.lisse); if (!o.mort) this.lampions.push({ x: o.x, y: FAUX - .12, z: o.z, s: 3.2, c: [.10, .09, .05] }); }
  }
  /** Des portes de sortie, condamnées, avec leur boîtier vert. */
  sorties(t) {
    const S = this.cotes(); for (const [i, u] of [[0, 9.6], [1, -14], [2, 2.2], [3, -22]]) { const [P] = S[i]; this.plaque(t, P, u - .72, u + .72, 0, 2.42, this.sous(C.cadre), K.planche, .03); this.plaque(t, P, u - .6, u + .6, .02, 2.3, this.sous(() => this.nuance(C.bois[1], .05)), K.planche, .05); this.plaque(t, P, u - .5, u + .5, 1.02, 1.12, this.sous(C.tole[0]), K.lisse, .09); this.plaque(t, P, u - .55, u + .55, 2.62, 3.0, this.sous(C.fer), K.lisse, .05); this.plaque(this.lum, P, u - .5, u + .5, 2.67, 2.95, [.10, 1.15, .42], K.lisse, .065);
      this.plaque(this.lum, P, u - .30, u + .12, 2.785, 2.835, [1.5, 1.9, 1.6], K.lisse, .075); this.lum.tri(P(u + .10, 2.72, .075), P(u + .32, 2.81, .075), P(u + .10, 2.90, .075), [1.5, 1.9, 1.6], null, null, null, K.lisse); const p = P(u, 2.8, .2); this.lampions.push({ x: p[0], y: p[1], z: p[2], s: 2.8, c: [.02, .20, .08] }); }
  }

  // ------------------------------------------------------------------ les blocs, un par un
  murs() { const t = new Tas(); for (const o of this.M.blocs) this[o.sorte]?.(t, o, this.base(o)); this.cadres(t); this.ajouter(t.geo(), this.mat, { ombre: false }); }
  papier(t, o, y0) {
    const h = o.nu ? FAUX : o.y; for (const [P, l] of this.faces(o)) { if (o.linteau && l < .3) continue; this.mur(t, P, -l, l, o.linteau ? o.bas : y0, h, o.n); if (!o.nu) this.bande(t, P, -l, l, o.y - .1, o.y, this.sous(C.plinthe), .02); } if (!o.nu) this.dessus(t, o, this.sous(C.plinthe), { pas: 1.4, k: K.lisse });
    if (o.linteau) { const { x, z, lx, lz, bas: y } = o; t.quad([x - lx, y, z - lz], [x + lx, y, z - lz], [x + lx, y, z + lz], [x - lx, y, z + lz], this.sous(C.cadre), null, K.lisse); }
  }
  /** Le chambranle de chaque porte. */
  cadres(t) { const c = this.sous(() => this.nuance(C.cadre, .06)); for (const p of this.M.portes) { const B = (u, y, lu, ly) => p.debout ? t.boite(p.x, y, p.z + u, .245, ly, lu, 0, c, { k: K.planche }) : t.boite(p.x + u, y, p.z, lu, ly, .245, 0, c, { k: K.planche }); for (const s of [-1, 1]) B(s * .99, 1.35, .06, 1.35); B(0, 2.7, 1.05, .06); } }
  cloison(t, o, y0) { const c = this.sous(p => this.nuance(melC(C.tissu[0], C.tissu[1], borne(.5 + this.b.n(p[0] + p[2], p[1]))), .04)), a = this.sous(C.tole[1]); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, c, { pas: 1.3, k: K.moquette }); this.bande(t, P, -l, l, o.y - .09, o.y, a, .02); this.bande(t, P, -l, l, -.01, .1, a, .02); if (l > .5) for (let u = -l + .02; u <= l; u += 1.33) this.plaque(t, P, u - .025, u + .025, 0, o.y, a, K.lisse, .018); } this.dessus(t, o, a, { pas: 1.3, k: K.lisse }); }
  poteau(t, o, y0) { for (const [P, l] of this.faces(o)) { this.mur(t, P, -l, l, y0, l > 1 ? DALLE : FAUX, o.n); this.carreler(t, P, -l, l, DALLE + .005, HAUT + .4, this.brut(o.n), { pas: 1.2, k: K.roche }); if (l > 1) for (const y of [DALLE + 2.4, DALLE + .02]) this.bande(t, P, -l, l, y, y + .09, this.sous(C.fer), .02); } }
  marche(t, o, y0) { const c = this.sous(p => this.nuance(melC(C.moquette[0], C.moquette[2], this.r()), .05)); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, this.sous(() => this.nuance(C.moquette[1], .05)), { pas: 1.2, k: K.moquette }); this.bande(t, P, -l, l, o.y - .07, o.y, this.sous(C.cadre), .015); } this.dessus(t, o, c, { pas: 1.1, k: K.moquette }); }
  bureau(t, o) { const c = this.sous(() => this.nuance(C.bois[0], .06)), f = this.sous(() => this.nuance(C.bois[1], .05)); t.boite(o.x, o.y - .03, o.z, o.lx + .04, .03, o.lz + .04, o.a, c, { long: 2 }); for (const [P, l, i] of this.faces(o)) { this.plaque(t, P, -l, l, 0, o.y - .06, f, K.planche, -.02); if (i === 1) for (const u of [-.45, .45]) for (const y of [.12, .42]) { this.plaque(t, P, u - .3, u + .3, y, y + .24, c, K.planche, 0); this.plaque(t, P, u - .08, u + .08, y + .16, y + .19, this.sous(C.fer), K.lisse, .02); } } }
  classeur(t, o) { const c = this.sous(() => this.nuance(C.tissu[1], .05)), n = 3; for (const [P, l, i] of this.faces(o)) { this.plaque(t, P, -l, l, 0, o.y, c, K.lisse, 0); if (i & 1) for (let k = 0; k < n; k++) { const y = .06 + k * .43; this.plaque(t, P, -l + .04, l - .04, y, y + .39, this.sous(fois(C.tissu[0], 1.12)), K.lisse, .015); this.plaque(t, P, -.09, .09, y + .26, y + .30, this.sous(C.fer), K.lisse, .03); } } this.dessus(t, o, c, { pas: 1, k: K.lisse }); }
  beton(t, o, y0) { const c = this.brut(o.n); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, c, { pas: 1.25, k: K.roche, relief: .02 }); if (l > 1) for (let y = DALLE + 1.2; y < o.y - .3; y += 1.2) this.bande(t, P, -l, l, y, y + .03, this.sous(fois(C.beton[1], .7)), .006); } this.dessus(t, o, c, { pas: 1.3 }); }
  gaine(t, o, y0) { const c = this.sous(() => this.nuance(melC(C.tole[0], C.tole[1], this.r()), .05)); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, c, { pas: 1.0, k: K.lisse, relief: .015 }); if (l > 1) for (let u = -l + 1.5; u < l - .4; u += 1.5) this.plaque(t, P, u - .035, u + .035, y0, o.y, this.sous(C.fer), K.lisse, .025); } this.dessus(t, o, c, { pas: 1.0, k: K.lisse }); }
  armoire(t, o, y0) { const c = this.sous(() => this.nuance(C.tissu[0], .04)); for (const [P, l, i] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, c, { pas: 1.1, k: K.lisse }); if (i & 1) { this.plaque(t, P, -.015, .015, DALLE + .1, o.y - .1, this.sous(C.fer), K.lisse, .012); for (const u of [-.4, .4]) this.plaque(t, P, u - .22, u + .22, o.y - .55, o.y - .3, this.sous(C.fer), K.lisse, .012); this.plaque(this.lum, P, -.45, -.38, o.y - .75, o.y - .68, [1.7, .22, .1], K.lisse, .02); this.plaque(this.lum, P, .38, .45, o.y - .75, o.y - .68, [.2, 1.4, .4], K.lisse, .02); } } this.dessus(t, o, c, { pas: 1.1, k: K.lisse }); }

  charpentes() {
    const { M } = this, t = new Tas(); for (const o of M.planchers) { if (!o.dalle) { this.planches(t, o); continue; } t.boite(o.x, o.y - o.ep / 2, o.z, o.lx, o.ep / 2, o.lz, o.a, this.sous(() => this.nuance(C.bois[0], .06)), { k: K.planche, long: 2 }); }
    // les ampoules des combles, au bout de leur fil ; les quatre rampes de la grande salle
    for (const [x, y, z, f] of HAUTES) { if (f > 3) { for (const s of [-.3, .3]) t.tube([{ x: x + s * 4, y: HAUT + .3, z, r: .02 }, { x: x + s * 4, y: y + .1, z, r: .02 }], 4, C.fer, K.lisse, { bouts: 0 }); t.boite(x, y + .08, z, 1.7, .07, .45, 0, fois(C.tole[1], .6), { k: K.lisse }); this.lum.quad([x - 1.6, y, z - .38], [x + 1.6, y, z - .38], [x + 1.6, y, z + .38], [x - 1.6, y, z + .38], [2.8, 2.6, 1.8], null, K.lisse); this.lampions.push({ x, y: y - .1, z, s: 5.5, c: [.20, .18, .10] }); continue; }
      t.tube([{ x, y: HAUT + .3, z, r: .018 }, { x, y: y + .22, z, r: .018 }], 4, C.fer, K.lisse, { bouts: 0 }); t.tube([{ x, y: y + .26, z, r: .05 }, { x, y: y + .1, z, r: .24 }], 8, fois(C.tole[1], .6), K.lisse, { bouts: 1 }); this.lum.boule(x, y + .03, z, .11, .12, .11, [2.9, 2.3, 1.2], { detail: 1, k: K.lisse }); this.lampions.push({ x, y, z, s: 3.6, c: [.30, .23, .10] }); }
    this.ajouter(t.geo(), this.mat, { ombre: false });
  }
  touffes() { }
  /** Où l'on rebondit : un pouf de salle d'attente. */
  rebond() {
    const t = new Tas(), [a, b] = C.rebond, n = 12, cuir = p => this.nuance(Math.floor((Math.atan2(p[2], p[0]) + 3.1416) / 6.2832 * n) % 2 ? a : b, .04); t.tube([{ x: 0, y: -.1, z: 0, r: .9 }, { x: 0, y: .08, z: 0, r: .92 }], 24, C.cadre, K.lisse, { bouts: 0 }); t.tube([{ x: 0, y: .08, z: 0, r: .98 }, { x: 0, y: .2, z: 0, r: 1.06 }, { x: 0, y: .62, z: 0, r: 1.08 }, { x: 0, y: .8, z: 0, r: 1.0 }, { x: 0, y: .92, z: 0, r: .74 }, { x: 0, y: .9, z: 0, r: .1 }, { x: 0, y: .9, z: 0, r: .02 }], 24, cuir, K.lisse, { bouts: 2 }); t.boule(0, .92, 0, .09, .04, .09, C.cadre, { detail: 1, k: K.lisse });
    return [t.geo(), facette({ cle: 'rebond', side: THREE.DoubleSide })];
  }
  lumieres() { this.neuf = matiere(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), { cle: 'vitres' }); for (const o of this.clignotants || []) o.mesh = this.ajouter(o.tas.geo(), this.neuf, { ombre: false, recoit: false }); super.lumieres(); }
  maj(dt, t, oeil, partie) { super.maj(dt, t, oeil, partie); (this.clignotants || []).forEach((o, i) => { const s = this.t * .37 + i * 2.1, h = Math.abs(Math.sin(Math.floor(this.t * 11 + i * 5) * 91.7) * 43758.5) % 1; o.mesh.visible = !(Math.sin(s) > .72 && h < .45); }); }
}

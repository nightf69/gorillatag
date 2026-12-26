// Les terrains bâtis en images : la carrière, les toits, l'échouage. Mêmes outils que la combe (decor.js), autres matériaux.
import * as THREE from 'three';
import { borne, mel, doux } from './outils.js';
import { matiere } from './rendu.js';
import { Decor } from './decor.js';
import { Tas, T, melC, fois, facette, GRAIN as K } from './tas.js';

const L = (...h) => h.map(T), W = L('#ffffff')[0];
const PALETTES = {
  carriere: { sol: L('#cdb68c', '#b79c6e', '#e0cfa6'), creux: T('#5f7f78'), mur: L('#ecd6a6', '#dcc08c', '#f6e6bd'), tache: T('#b8925f'), haut: T('#efe2c0'), pied: T('#a08a66'), rebond: L('#3f8f8a', '#f1e6cc') },
  toits: { sol: L('#6d7186', '#5b5f74', '#7f8296'), creux: T('#3c4a5c'), mur: L('#d9cbb6', '#c9b8ab', '#b8c0c8', '#d6bfb2', '#c2c8b4'), tache: T('#8d8791'), haut: T('#8795a6'), pied: T('#6c6a78'), rebond: L('#2f8f86', '#f3ead4') },
  port: { sol: L('#bfae8e', '#a89576', '#d2c4a4'), creux: T('#6f6a58'), mur: L('#8b938e', '#79827e', '#9ba39c'), tache: T('#5f6a58'), haut: T('#a7aca2'), pied: T('#47573c'), rebond: L('#c8455a', '#f2ead8') } };
const TOLES = L('#3b7f8a', '#a5414c', '#cda63e', '#5c9070', '#5a698f', '#c9c3b2'), ROUILLE = T('#7a4a38'), ZINC = L('#8492a3', '#97a5b4', '#74818f'), BRIQUE = L('#94604f', '#7f5145', '#a87361'), CORDE = T('#c9ac74'), BOIS = L('#8d6646', '#6e4a33'), FONTE = T('#39424c'), ALGUE = L('#4f6a35', '#6d7f3a', '#3c5534');

export class DecorBati extends Decor {
  constructor(R, M, nom) { super(R, M); this.nom = nom; this.C = PALETTES[nom]; }
  async construire(pas = () => { }) {
    this.mat = facette(); this.lum = new Tas(); this.lampions = []; const suite = [() => this.terrain(), () => this.enceinte(), () => this.murs(), () => this.charpentes(), () => this.touffes(), () => this.eau(), () => this.objets(), () => this.pollen(), () => this.lumieres()];
    for (let i = 0; i < suite.length; i++) { suite[i](); pas((i + 1) / suite.length); await new Promise(r => setTimeout(r)); } this.R.ombrer();
  }

  // ------------------------------------------------------------------ outils
  /** Part de lumière qui reste au pied des murs. */
  pied(x, z) { let k = 1; for (const o of this.M.pres(x, z)) if (o.genre === 'bloc' && o.bas < .5) { const dx = x - o.x, dz = z - o.z, u = Math.max(0, Math.abs(dx * o.c + dz * o.s) - o.lx), v = Math.max(0, Math.abs(-dx * o.s + dz * o.c) - o.lz); k = Math.min(k, .55 + .45 * doux(0, 1.7, Math.hypot(u, v))); } else if (o.genre === 'rocher') k = Math.min(k, .65 + .35 * doux(Math.max(o.rx, o.rz) * .8, Math.max(o.rx, o.rz) + .9, Math.hypot(x - o.x, z - o.z))); return k; }
  /** Une face droite : n vers l'extérieur, P(u, y, e) donne un point à e mètres devant elle. */
  face(x, z, nx, nz, dist) { return (u, y, e = 0) => [x + nz * u + nx * (dist + e), y, z - nx * u + nz * (dist + e)]; }
  /** Un rectangle posé sur une face. */
  plaque(t, P, u0, u1, y0, y1, col, k = K.lisse, e = 0) { t.quad(P(u0, y0, e), P(u1, y0, e), P(u1, y1, e), P(u0, y1, e), col, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], k); }
  /** Une face couverte de carreaux de pas mètres ; relief : de combien ils avancent ou reculent. */
  carreler(t, P, u0, u1, y0, y1, col, { pas = 1.5, k = K.roche, relief = 0 } = {}) {
    const n = Math.max(1, Math.round((u1 - u0) / pas)), m = Math.max(1, Math.round((y1 - y0) / pas)), G = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const b = i && j && i < n && j < m, d = b ? pas * .28 : 0, u = mel(u0, u1, i / n) + (this.r() - .5) * d, y = mel(y0, y1, j / m) + (this.r() - .5) * d; return { p: P(u, y, b ? (this.r() - .5) * relief : 0), u: [u, y] }; }));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i]; if ((i + j) & 1) { t.tri(a.p, b.p, c.p, col, a.u, b.u, c.u, k); t.tri(a.p, c.p, d.p, col, a.u, c.u, d.u, k); } else { t.tri(a.p, b.p, d.p, col, a.u, b.u, d.u, k); t.tri(b.p, c.p, d.p, col, b.u, c.u, d.u, k); } }
  }
  /** Le dessus d'un bloc. */
  dessus(t, o, col, { pas = 1.5, k = K.roche, bord = 0 } = {}) {
    const lx = o.lx + bord, lz = o.lz + bord, n = Math.max(1, Math.round(2 * lx / pas)), m = Math.max(1, Math.round(2 * lz / pas)), P = (i, j) => { const u = mel(-lx, lx, i / n), v = mel(-lz, lz, j / m); return { p: [o.x + u * o.c - v * o.s, o.y, o.z + u * o.s + v * o.c], u: [u, v] }; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); t.tri(a.p, b.p, c.p, col, a.u, b.u, c.u, k); t.tri(a.p, c.p, d.p, col, a.u, c.u, d.u, k); }
  }
  /** Les quatre faces d'un bloc : [P, demi-largeur, numéro]. */
  faces(o) { return [0, 1, 2, 3].map(i => { const a = o.a + i * Math.PI / 2, l = i & 1; return [this.face(o.x, o.z, Math.cos(a), Math.sin(a), l ? o.lz : o.lx), l ? o.lx : o.lz, i]; }); }
  /** Le bas visible d'un bloc. */
  base(o) { return o.bas > -1 ? o.bas : Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => this.M.sol(o.x + i * o.lx * o.c - j * o.lz * o.s, o.z + i * o.lx * o.s + j * o.lz * o.c))) - .35; }

  // ------------------------------------------------------------------ le sol
  terrain() {
    const { M, b, r, C, nom } = this, c = this.q.maille, n = Math.ceil(46 / c), P = [], t = new Tas(), S = C.sol; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (i + (j & 1) * .5) * c + (r() - .5) * c * .45, z = j * c + (r() - .5) * c * .45; P.push([x, M.sol(x, z), z]); }
    const reverberes = M.troncs.filter(o => o.sorte === 'metal'), w = 2 * n + 1, col = p => {
      const [x, , z] = p, ru = M.ru(x, z), n1 = b.fbm(x * .10, z * .10, 3), n2 = b.n(x * .4, z * .4); let q = melC(S[0], S[1], borne(.4 + n1 * 1.5)); q = melC(q, S[2], doux(.1, .6, n2) * .55); if (nom === 'port') q = melC(q, S[2], doux(.35, .8, b.n(x * .5 + 3, z * 2.2)) * .5); // les rides du sable
      if (ru < 3.4) q = melC(q, C.creux, doux(3.2, 1.3, ru) * .85); q = fois(q, this.pied(x, z)); for (const o of reverberes) { const d = Math.hypot(x - o.x, z - o.z); if (d < 5.5) q = melC(q, [.95, .62, .34], (1 - d / 5.5) ** 2 * .62); } return this.nuance(q, nom === 'toits' ? .13 : .07); };
    for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, B = a + 1, c1 = a + w, d = c1 + 1, m = P[a]; if (Math.hypot(m[0], m[2]) > M.falaise(Math.atan2(m[2], m[0])) + 2.5) continue; const k = nom === 'toits' ? K.roche : K.terre; if ((j - n) & 1) { t.tri(P[a], P[c1], P[d], col, null, null, null, k); t.tri(P[a], P[d], P[B], col, null, null, null, k); } else { t.tri(P[a], P[c1], P[B], col, null, null, null, k); t.tri(P[B], P[c1], P[d], col, null, null, null, k); } }
    if (nom === 'toits') { const o = [], [x, z, R] = [7.4, -8.2, 2.45]; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.2832; o.push({ x: x + Math.cos(a) * R, y: .10, z: z + Math.sin(a) * R, r: .20 }); } t.tube(o, 6, () => this.nuance(C.mur[2], .06), K.roche, { bouts: 0 }); } // la margelle de la fontaine
    this.sol = this.ajouter(t.geo(), this.mat);
  }

  // ------------------------------------------------------------------ l'enceinte
  /** Les côtés du polygone, vus du dedans : [P, demi-largeur gauche, droite, numéro]. */
  cotes() {
    const l = [...this.M.cotes].sort((a, b) => a[0] - b[0]), coin = ([a, d], [b, e]) => { const k = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b); return [(d * Math.sin(b) - e * Math.sin(a)) / k, (e * Math.cos(a) - d * Math.cos(b)) / k]; };
    return l.map((s, i) => { const [a, d] = s, A = coin(l.at(i - 1), s), B = coin(s, l[(i + 1) % l.length]), nx = -Math.cos(a), nz = -Math.sin(a), U = p => p[0] * nz - p[1] * nx, P = this.face(0, 0, nx, nz, -d), u = [U(A), U(B)].sort((p, q) => p - q); return [P, u[0], u[1], i]; });
  }
  enceinte() {
    const { nom, C, r } = this, t = new Tas();
    for (const [P, u0, u1, i] of this.cotes()) {
      if (nom === 'toits') { const h = 13 + (i * 5 % 4) * 1.1; this.facade(t, P, u0, u1, -.3, h, C.mur[i % 5], true); this.plaque(t, P, u0 - .3, u1 + .3, h, h + .35, () => this.nuance(C.tache, .05), K.lisse, .25); const Q = (u, y, e) => P(u, y, e - (y - h) * .55); this.carreler(t, Q, u0 - 1, u1 + 1, h + .3, h + 3.4, () => this.nuance(ZINC[2], .08), { pas: 1.7, k: K.planche }); for (let u = u0 + 3; u < u1 - 2; u += 5 + r() * 4) { const p = P(u, 0, -2.6); t.boite(p[0], h + 3.6, p[2], .5, 1.5, .8, 0, () => this.nuance(BRIQUE[1], .10), { k: K.roche }); } continue; }
      const H = nom === 'port' ? 9.6 : 9.2; this.carreler(t, P, u0, u1, -1.2, H, (p, n) => this.pierreDe(p, n, i), { pas: nom === 'port' ? 1.25 : 1.6, relief: nom === 'port' ? .05 : .16 });
      if (nom === 'port') { // le couronnement du quai, une échelle, et les hangars derrière
        const m = (P(u0, 0)[0] + P(u1, 0)[0]) / 2, z = (P(u0, 0)[2] + P(u1, 0)[2]) / 2, a = Math.atan2(P(1, 0)[2] - P(0, 0)[2], P(1, 0)[0] - P(0, 0)[0]); t.boite(m, H + .2, z, (u1 - u0) / 2 + .4, .28, .55, a, () => this.nuance(C.haut, .06), { k: K.roche, long: 2 }); const e = mel(u0, u1, .25 + r() * .5); for (let y = .4; y < H; y += .45) this.plaque(t, P, e - .26, e + .26, y, y + .07, ROUILLE, K.lisse, .10); for (const s of [-.28, .28]) this.plaque(t, P, e + s - .04, e + s + .04, 0, H, ROUILLE, K.lisse, .11);
        for (let u = u0 + 5; u < u1 - 4; u += 12 + r() * 5) { const p = P(u, 0, -8.5), h = 3 + r() * 2.5, c = TOLES[Math.floor(r() * 6)], l = 4.4 + r() * 1.4; t.boite(p[0], H + h / 2, p[2], l, h / 2, 3.4, a, () => this.nuance(melC(c, C.mur[0], .5), .07), { k: K.planche }); t.boite(p[0], H + h + .3, p[2], l * .9, .5, 2.2, a, () => this.nuance(ZINC[2], .07), { k: K.planche }); } continue;
      }
      // la carrière : deux banquettes en retrait, puis les buissons du plateau
      const S = [[H, 0], [H, 1.8], [12.6, 2.0], [12.6, 3.8], [15.6, 4.0]]; for (let k = 0; k < S.length - 1; k++) { const [y0, e0] = S[k], [y1, e1] = S[k + 1], Q = (u, v, e = 0) => { const q = (v - 0) / 1; return P(u, mel(y0, y1, q), e - mel(e0, e1, q)); }; this.carreler(t, Q, u0 - 2, u1 + 2, 0, 1, (p, n) => this.pierreDe(p, n, i), { pas: 1.9 }); }
      for (let u = u0; u < u1; u += 1.7 + r() * 2.2) { const p = P(u, 0, -4.6 - r() * 2.5), s = .8 + r() * 1.5, c = T(['#6f7d3e', '#8b8f4a', '#55693a', '#9a9250'][Math.floor(r() * 4)]); t.boule(p[0], 15.3 + s * .4, p[2], s * 1.3, s, s * 1.2, () => this.nuance(c, .16), { detail: 1, bosse: .35, graine: u, k: K.feuille }); }
    }
    this.ajouter(t.geo(), this.mat);
  }
  /** La couleur d'une pierre : bancs horizontaux, traits de scie, pied sombre. */
  pierreDe(p, n, g = 0) {
    const { C, b, nom, M } = this, [x, y, z] = p, s = b.n(y * .9 + g * 3, (x + z) * .05) + b.n(x * .5 + g, z * .5 + y * .6) * .5; let q = melC(C.mur[0], C.mur[1], borne(.45 + s)); q = melC(q, C.mur[2], borne(-s * .8)); q = melC(q, C.tache, doux(.3, .8, b.n((x + z) * .7, y * .12 + g)) * .5); if (n[1] > .6) q = melC(q, C.haut, .6);
    const h = y - M.sol(x * .97, z * .97); q = melC(q, C.pied, doux(nom === 'port' ? 4.2 : 1.3, 0, h) * (nom === 'port' ? .85 : .55)); return this.nuance(q, .055);
  }

  // ------------------------------------------------------------------ les blocs
  murs() { const t = new Tas(); for (const o of this.M.blocs) this[o.sorte](t, o, this.base(o)); this.ajouter(t.geo(), this.mat); }
  pierreBloc(t, o, y0) {
    const { r } = this, g = o.n * 1.7, col = (p, n) => this.pierreDe(p, n, g); for (const [P, l, i] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, col, { pas: 1.35 }); if (l > .8) for (let y = 1.1 + (o.n * .37 + i * .21) % .5; y < o.y - .3; y += 1.25 + (o.n % 3) * .2) this.plaque(t, P, -l, l, y, y + .035, () => fois(this.C.tache, .62), K.lisse, .006); // le trait de la scie
      if (l > 1.4 && r() < .75) for (let u = -l + .4 + r() * .4; u < l - .2; u += .42 + r() * .1) this.plaque(t, P, u, u + .05, o.y - 1.1 - r() * .5, o.y - .06, () => fois(this.C.tache, .72), K.lisse, .008); } // les trous de forage
    this.dessus(t, o, col);
  }
  pierre() { return (p, n) => this.nom === 'port' ? this.nuance(melC(melC(T('#5f6663'), T('#7a807a'), borne(.5 + n[1])), ALGUE[0], doux(.1, .8, this.b.n(p[0] * 1.2, p[2] * 1.2 + p[1])) * .8), .10) : this.pierreDe(p, n, 5); }

  /** Des étages de fenêtres. Quelques-unes sont allumées. */
  facade(t, P, u0, u1, y0, y1, teinte, grande = false) {
    const { r, C, lum, b } = this, w = u1 - u0, volet = T(['#4c6b78', '#5d7a68', '#77606d'][Math.floor(r() * 3)]); this.carreler(t, P, u0, u1, y0, y1, (p, n) => { const k = b.n(p[0] * .35 + p[2] * .35, p[1] * .4); let q = melC(teinte, C.tache, borne(k * .7)); q = melC(q, C.pied, doux(1.5, 0, p[1]) * .6); return this.nuance(q, .04); }, { pas: grande ? 2.4 : 1.7 });
    const n = Math.max(1, Math.floor((w - .8) / 2.15)), e = w / n, et = Math.max(1, Math.floor((y1 - .5) / 2.75)); for (let j = 0; j < et; j++) { const y = j * 2.75 + (j ? .85 : .75); if (y + 1.45 > y1 - .15) break; if (j) this.plaque(t, P, u0, u1, y - .72, y - .60, () => this.nuance(fois(teinte, .80), .04), K.lisse, .05); for (let i = 0; i < n; i++) {
      if (r() < .10) continue; const u = u0 + e * (i + .5), l = j ? .42 : .52, h = j ? 1.42 : 1.35, vive = r() < (grande ? .30 : .40), v = .55 + r() * .45, cadre = () => fois(W, .62); this.plaque(t, P, u - l - .09, u + l + .09, y - .10, y + h + .10, cadre, K.lisse, .012); const vitre = vive ? (r() < .8 ? [1.5 * v, .92 * v, .40 * v] : [.62 * v, 1.0 * v, 1.05 * v]) : [.035, .045, .085];
      this.plaque(vive ? lum : t, P, u - l, u - .025, y, y + h, vitre, K.lisse, .022); this.plaque(vive ? lum : t, P, u + .025, u + l, y, y + h, vitre, K.lisse, .022); this.plaque(t, P, u - l, u + l, y + h * .62, y + h * .62 + .05, cadre, K.lisse, .028);
      if (j && r() < .55) for (const s of [-1, 1]) this.plaque(t, P, u + s * (l + .30) - .20, u + s * (l + .30) + .20, y - .04, y + h + .04, () => this.nuance(volet, .05), K.planche, .035); } }
  }
  maison(t, o, y0) {
    const { C } = this, c = C.mur[o.teinte]; for (const [P, l] of this.faces(o)) { this.facade(t, P, -l, l, y0, o.y, c); this.plaque(t, P, -l - .12, l + .12, o.y - .24, o.y, () => this.nuance(fois(c, .9), .04), K.lisse, .12); this.plaque(t, P, -l - .12, l + .12, o.y - .24, o.y - .23, FONTE, K.lisse, .12); }
    // le zinc et ses joints debout
    this.dessus(t, o, (p, n) => this.nuance(melC(ZINC[0], ZINC[1], borne(.5 + this.b.n(p[0] * .4, p[2] * .4))), .06), { pas: 1.1, k: K.planche, bord: .12 }); for (let u = -o.lx + .55; u < o.lx; u += 1.1) t.boite(o.x + u, o.y + .02, o.z, .022, .03, o.lz + .1, 0, () => this.nuance(ZINC[2], .05), { k: K.lisse });
  }
  beffroi(t, o, y0) {
    const { C } = this, c = C.mur[2], col = (p, n) => this.nuance(melC(melC(c, C.tache, borne(.2 + this.b.n(p[0] * .6 + p[2] * .6, p[1] * .5))), C.pied, doux(2, 0, p[1]) * .5), .05); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, col, { pas: 1.1, relief: .03 }); for (const s of [-1, 1]) for (let y = .2; y < o.y - .4; y += .9) this.plaque(t, P, s * (l - .28) - .28, s * (l - .28) + .28, y, y + .62, () => this.nuance(fois(c, 1.08), .05), K.roche, .03);
      // une horloge par face, à la même heure
      const R = 1.05, Y = 11.9, d = (a, q, e) => P(Math.sin(a) * q, Y + Math.cos(a) * q, e); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832; t.tri(d(0, 0, .03), d(b, R + .16, .03), d(a, R + .16, .03), FONTE, null, null, null, K.lisse); this.lum.tri(d(0, 0, .05), d(b, R, .05), d(a, R, .05), [1.25, 1.05, .70], null, null, null, K.lisse); } for (const [a, q, w] of [[5.24, .62, .07], [1.05, .88, .05]]) { const x = Math.cos(a) * w, y = -Math.sin(a) * w; t.quad(P(-x, Y - y, .07), P(x, Y + y, .07), P(Math.sin(a) * q + x * .5, Y + Math.cos(a) * q + y * .5, .07), P(Math.sin(a) * q - x * .5, Y + Math.cos(a) * q - y * .5, .07), FONTE, null, K.lisse); t.quad(P(x, Y + y, .07), P(-x, Y - y, .07), P(Math.sin(a) * q - x * .5, Y + Math.cos(a) * q - y * .5, .07), P(Math.sin(a) * q + x * .5, Y + Math.cos(a) * q + y * .5, .07), FONTE, null, K.lisse); }
      this.plaque(t, P, -l - .15, l + .15, o.y - .35, o.y, () => this.nuance(C.tache, .05), K.lisse, .15); for (const u of [-.8, .8]) this.plaque(t, P, u - .3, u + .3, 6.2, 8.4, [.03, .035, .06], K.lisse, .035); } this.dessus(t, o, () => this.nuance(ZINC[0], .07), { pas: 1, k: K.planche, bord: .15 }); this.lampions.push({ x: o.x, y: 11.9, z: o.z, s: 9, c: [.24, .19, .11] });
  }
  cheminee(t, o, y0) {
    const mer = this.nom === 'port', B = mer ? [TOLES[2], fois(TOLES[2], .8)] : BRIQUE; for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, () => this.nuance(melC(B[0], B[1], this.r()), .07), { pas: .5, k: mer ? K.planche : K.roche }); if (mer) this.plaque(t, P, -l, l, o.y - .9, o.y - .35, FONTE, K.lisse, .012); else this.plaque(t, P, -l - .06, l + .06, o.y - .16, o.y, this.C.tache, K.lisse, .06); } this.dessus(t, o, () => this.nuance(FONTE, .1), { pas: 1, bord: mer ? 0 : .06 });
    if (!mer) for (const s of [-.45, .45]) { const u = o.lx > o.lz ? s * o.lx * 1.2 : 0, v = o.lx > o.lz ? 0 : s * o.lz * 1.2; t.tube([{ x: o.x + u, y: o.y - .02, z: o.z + v, r: .13 }, { x: o.x + u, y: o.y + .10, z: o.z + v, r: .11 }], 6, () => this.nuance(BRIQUE[2], .08), K.lisse); }
  }

  /** De la tôle : une nervure claire, une sombre, et la rouille par le bas. */
  tole(P, t, l, y0, y1, c, pas = .30) { const n = Math.max(2, Math.round(2 * l / pas)), m = Math.max(1, Math.round((y1 - y0) / 1.3)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = mel(-l, l, i / n), v = mel(-l, l, (i + 1) / n), a = mel(y0, y1, j / m), b = mel(y0, y1, (j + 1) / m), k = i & 1 ? .82 : 1.04; this.plaque(t, P, u, v, a, b, p => this.nuance(fois(melC(c, ROUILLE, doux(.25, .75, this.b.n(p[0] * .7 + p[2] * .7, p[1] * .5) + (j ? 0 : .12)) * .75), k), .045), K.lisse, i & 1 ? -.03 : 0); } }
  caisse(t, o, y0) {
    const c = TOLES[o.teinte], bord = () => this.nuance(fois(c, .72), .06); for (const [P, l, i] of this.faces(o)) { this.tole(P, t, l, y0, o.y, c); for (const s of [-1, 1]) this.plaque(t, P, s * (l - .07) - .07, s * (l - .07) + .07, y0, o.y, bord, K.lisse, .02); for (const y of [Math.max(y0, o.y - 2.6), o.y - .14]) this.plaque(t, P, -l, l, y, y + .14, bord, K.lisse, .02);
      if (i === 0) { for (const u of [-.55, -.2, .2, .55]) this.plaque(t, P, u - .025, u + .025, o.y - 2.4, o.y - .15, () => fois(W, .55), K.lisse, .05); this.plaque(t, P, -.02, .02, o.y - 2.5, o.y - .1, FONTE, K.lisse, .03); } else if (i & 1) for (let k = 0; k < 3; k++) this.plaque(t, P, l - 1.35 + k * .32, l - 1.13 + k * .32, o.y - .62, o.y - .34, () => fois(W, .66), K.lisse, .03); } // une plaque sans lettres
    this.dessus(t, o, () => this.nuance(melC(c, ROUILLE, this.r() * .3), .06), { pas: 1.0, k: K.planche });
  }
  coque(t, o, y0) {
    const rouge = T('#8a3f3a'), bleu = T('#33566b'); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, 1.9, (p) => this.nuance(melC(melC(rouge, ROUILLE, borne(.3 + this.b.n(p[0] * .5, p[1] + p[2] * .5))), ALGUE[0], doux(1.0, 0, p[1]) * .7), .06), { pas: 1.0, k: K.lisse }); this.plaque(t, P, -l, l, 1.9, 2.05, () => fois(W, .72), K.lisse, .01); this.carreler(t, P, -l, l, 1.9, o.y, p => this.nuance(melC(bleu, ROUILLE, doux(.2, .7, this.b.n(p[0] * .6 + p[2] * .6, p[1] * .25)) * .6), .05), { pas: 1.25, k: K.lisse }); this.plaque(t, P, -l, l, o.y - .2, o.y, () => fois(W, .66), K.lisse, .05);
      for (let u = -l + 1.3; u < l - .8; u += 2.1) { const R = .23, c = (a, q, e) => P(u + Math.cos(a) * q, o.y - 1.0 + Math.sin(a) * q, e); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, b = (i + 1) / 8 * 6.2832; t.tri(c(0, 0, .03), c(a, R + .07, .03), c(b, R + .07, .03), fois(W, .6), null, null, null, K.lisse); t.tri(c(0, 0, .04), c(a, R, .04), c(b, R, .04), [.03, .05, .07], null, null, null, K.lisse); } } } // les hublots
    this.dessus(t, o, () => this.nuance(melC(BOIS[0], BOIS[1], this.r()), .09), { pas: .9, k: K.planche });
  }
  chateau(t, o, y0) { const c = T('#d8d5c8'); for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, p => this.nuance(melC(c, ROUILLE, doux(.35, .8, this.b.n(p[0] + p[2], p[1] * .3)) * .5), .04), { pas: 1.25, k: K.lisse }); for (const [y, h] of [[y0 + .9, .6], [o.y - 1.3, .8]]) for (let u = -l + .55; u < l - .3; u += .95) this.plaque(t, P, u - .32, u + .32, y, y + h, [.05, .09, .12], K.lisse, .02); this.plaque(t, P, -l - .1, l + .1, o.y - .16, o.y, bleuMarine, K.lisse, .10); } this.dessus(t, o, () => this.nuance(fois(c, .8), .06), { pas: 1.2, k: K.planche, bord: .1 }); }
  grue(t, o, y0) { const c = TOLES[2]; for (const [P, l] of this.faces(o)) { this.carreler(t, P, -l, l, y0, o.y, p => this.nuance(melC(c, ROUILLE, doux(.2, .7, this.b.n(p[0] + p[2], p[1] * .4)) * .8), .05), { pas: 1.0, k: K.lisse }); for (let y = .6; y < o.y - 1.6; y += 1.7) { const e = .012; t.quad(P(-l, y, e), P(-l + .14, y, e), P(l, y + 1.6, e), P(l - .14, y + 1.6, e), FONTE, null, K.lisse); } } this.dessus(t, o, () => this.nuance(fois(c, .8), .06)); }

  // ------------------------------------------------------------------ planchers, mâts, rochers, potences
  charpentes() {
    const { M, nom, r } = this, t = new Tas(), B = () => this.nuance(BOIS[0], .09), F = () => this.nuance(FONTE, .08);
    for (const o of M.planchers) {
      if (!o.dalle) { this.planches(t, o); continue; } const c = o.poutre ? TOLES[2] : nom === 'port' ? fois(FONTE, 1.5) : nom === 'toits' ? this.C.mur[2] : this.C.mur[2]; t.boite(o.x, o.y - o.ep / 2, o.z, o.lx, o.ep / 2, o.lz, o.a, () => this.nuance(c, .06), { k: nom === 'port' ? K.lisse : K.roche, long: 2 });
      const P = (u, v, y) => ({ x: o.x + u * o.c - v * o.s, y: o.y + y, z: o.z + u * o.s + v * o.c }); if (o.poutre) { if (o.lx > 5) for (let u = -o.lx + .4, s = 1; u < o.lx - 1; u += 1.3, s = -s) for (const v of [-o.lz + .1, o.lz - .1]) t.tube([{ ...P(u, v, s > 0 ? -.45 : -1.35), r: .05 }, { ...P(u + 1.3, v, s > 0 ? -1.35 : -.45), r: .05 }], 4, F, K.lisse, { bouts: 0 }); if (o.lx > 5) for (const v of [-o.lz + .1, o.lz - .1]) t.tube([{ ...P(-o.lx + .4, v, -1.38), r: .07 }, { ...P(o.lx - .4, v, -1.38), r: .07 }], 4, F, K.lisse, { bouts: 0 }); else for (const v of [-1, 1]) for (const u of [-1, 1]) t.tube([{ ...P(u * o.lx * .9, v * .8, -.1), r: .035 }, { ...P(u * .4, v * .5, 5.6), r: .035 }], 4, F, K.lisse, { bouts: 0 }); }
      else for (const s of [-.6, .6]) t.tube([{ ...P(-o.lx, s * o.lz, -.75), r: .06 }, { ...P(o.lx * .7, s * o.lz, -.15), r: .05 }], 4, nom === 'carriere' ? B : F, K.lisse, { bouts: 0 }); // les consoles
    }
    for (const o of M.troncs) { if (o.sorte === 'metal') { t.tube([{ x: o.x, y: o.y - .3, z: o.z, r: .20 }, { x: o.x, y: o.y + .5, z: o.z, r: .15 }, { x: o.x, y: o.y + .6, z: o.z, r: .09 }, { x: o.x, y: o.y + o.haut - .5, z: o.z, r: .07 }], 7, F, K.lisse); const y = o.y + o.haut - .2; this.lum.tube([{ x: o.x, y: y - .28, z: o.z, r: .12 }, { x: o.x, y: y + .12, z: o.z, r: .20 }], 6, [2.3, 1.45, .62], K.lisse); t.tube([{ x: o.x, y: y + .12, z: o.z, r: .27 }, { x: o.x, y: y + .30, z: o.z, r: .05 }], 6, F, K.lisse); this.lampions.push({ x: o.x, y: y - .05, z: o.z, s: 4.6, c: [.62, .36, .14] }); continue; }
      t.tube([-.6, 0, 1, 3, 6, 9, 12, 14].filter(h => h < o.haut).concat(o.haut).map((h, i) => ({ x: o.x + (i % 2 ? .02 : -.02), y: o.y + h, z: o.z, r: o.r * (1 - h * .018) })), 8, B, K.ecorce); if (nom === 'port') t.tube([{ x: o.x, y: o.y - .3, z: o.z, r: o.r * 1.08 }, { x: o.x, y: o.y + 1.1, z: o.z, r: o.r * 1.06 }], 8, () => this.nuance(ALGUE[2], .12), K.lisse, { bouts: 0 }); }
    for (const o of M.rochers) { const P = this.pierre(); t.boule(o.x, o.y, o.z, o.rx * 1.03, o.ry * 1.02, o.rz * 1.03, P, { detail: 2, bosse: .07, graine: o.x, a: o.a }); for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = Math.max(o.rx, o.rz) + r() * .5, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, s = .14 + r() * .24; t.boule(x, M.sol(x, z) + s * .3, z, s * 1.2, s, s, P, { detail: 0, bosse: .3, graine: i + o.z }); } }
    // les potences : un poteau si rien ne porte le bras, puis le bras jusqu'à la corde
    for (const o of M.lianes) { const { x, z } = o.potence, y = o.y + .18, couvert = M.planchers.some(p => p.y > o.y && M.dessus(p, x, z) !== null), mat = M.troncs.some(m => Math.hypot(m.x - x, m.z - z) < .5), c = nom === 'port' ? F : B; if (!couvert && !mat) { const b = M.appui(x, z, o.y, .3).y; t.tube([{ x, y: b - .3, z, r: .11 }, { x, y: y + .35, z, r: .09 }], 6, c, K.ecorce); } if (!couvert || Math.hypot(o.x - x, o.z - z) > .5) { const k = 1.06; t.tube([{ x, y, z, r: .10 }, { x: mel(x, o.x, k), y: y + .02, z: mel(z, o.z, k), r: .07 }], 6, c, K.ecorce); t.tube([{ x, y: y + (mat ? 1.3 : .32), z, r: .018 }, { x: o.x, y: y + .06, z: o.z, r: .018 }], 4, CORDE, K.lisse, { bouts: 0 }); } }
    this.ajouter(t.geo(), this.mat);
  }

  // ------------------------------------------------------------------ ce qui pousse, ce qui brille
  touffes() {
    const { M, r, nom } = this; if (nom === 'toits') return; const g = new Tas(), mer = nom === 'port'; for (let i = 0; i < 7; i++) { const a = r() * 6.283, h = mer ? .10 + r() * .10 : .22 + r() * .28, d = r() * .14, w = mer ? .05 : .022, x = Math.cos(a) * d, z = Math.sin(a) * d, c = Math.cos(a + 1.3) * w, s = Math.sin(a + 1.3) * w, e = mer ? 1.6 : .4; g.tri([x - c, 0, z - s], [x + c, 0, z + s], [x + Math.cos(a) * h * e, h, z + Math.sin(a) * h * e], i % 2 ? W : fois(W, .75), null, null, null, K.lisse); }
    const l = [], tons = mer ? ALGUE : L('#a59a55', '#c0ad66', '#8a8a4a'), n = (mer ? 900 : 1300) * this.q.verdure; for (let i = 0; i < n * 5 && l.length < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 38, x = Math.cos(a) * d, z = Math.sin(a) * d, ru = M.ru(x, z); if (!M.libre(x, z, .05) || ru < 1.5) continue; const k = mer ? Math.max(doux(5, 1.6, ru), 1 - this.pied(x, z)) : Math.max((1 - this.pied(x, z)) * 1.6, doux(.2, .7, this.b.n(x * .16, z * .16)) * .7, doux(31, 36, d) * .8); if (r() > k) continue; l.push({ x, y: M.sol(x, z) - .02, z, s: .8 + r() * .9, a: r() * 6.28, c: this.nuance(tons[Math.floor(r() * 3)], .16) }); }
    this.instances(g.geo(), facette({ cle: 'touffe', side: THREE.DoubleSide, sommet: v => v.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 o = instanceMatrix[ 3 ].xyz; transformed.x += sin( uT * 1.7 + o.x * .8 + o.z * .5 ) * position.y * position.y * .4; }') }), l, { ombre: false });
  }
  eau() {
    const { M } = this, t = new Tas(), c = .7, n = Math.ceil(44 / c), B = [1, 1, 1], p = (a, b) => [a, M.eau(a, b), b]; for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const x = i * c, z = j * c, a = x + c / 2, b = z + c / 2; if (M.ru(a, b) > (this.nom === 'toits' ? 1.45 : 2.0) || Math.hypot(a, b) > M.falaise(Math.atan2(b, a)) + .6) continue; t.quad(p(x, z), p(x, z + c), p(x + c, z + c), p(x + c, z), B, [[x, z], [x, z + c], [x + c, z + c], [x + c, z]], 0); }
    const o = this.ajouter(t.geo(), this.matEau(), { ombre: false }); o.renderOrder = 6;
  }
  /** Où l'on rebondit : une bâche tendue dans la carrière, un parasol sur la place, une bouée au port. */
  rebond() {
    const t = new Tas(), [a, b] = this.C.rebond, n = 12, raye = p => this.nuance(Math.floor((Math.atan2(p[2], p[0]) + 3.1416) / 6.2832 * n + .5) % 2 ? a : b, .05), pied = () => this.nuance(BOIS[1], .08);
    if (this.nom === 'port') t.tube([{ x: 0, y: -.15, z: 0, r: .45 }, { x: 0, y: .10, z: 0, r: .82 }, { x: 0, y: .45, z: 0, r: 1.0 }, { x: 0, y: .82, z: 0, r: .94 }, { x: 0, y: 1.06, z: 0, r: .66 }, { x: 0, y: 1.16, z: 0, r: .22 }, { x: 0, y: 1.17, z: 0, r: .02 }], 14, p => this.nuance(p[1] > .42 && p[1] < .80 ? b : a, .05), K.lisse, { bouts: 2 });
    else { if (this.nom === 'toits') t.tube([{ x: 0, y: -.1, z: 0, r: .22 }, { x: 0, y: .05, z: 0, r: .20 }, { x: 0, y: .08, z: 0, r: .045 }, { x: 0, y: 1.1, z: 0, r: .04 }], 7, () => this.nuance(FONTE, .06), K.lisse); else for (let i = 0; i < 6; i++) { const q = i / 6 * 6.2832; t.tube([{ x: Math.cos(q) * 1.02, y: -.15, z: Math.sin(q) * 1.02, r: .055 }, { x: Math.cos(q) * .92, y: 1.02, z: Math.sin(q) * .92, r: .05 }], 5, pied, K.ecorce); }
      const creux = this.nom === 'carriere', R = creux ? [[.98, 1.0], [.92, .5], [.90, .02]] : [[.80, 1.04], [1.02, .55], [1.17, .03]]; t.tube([{ x: 0, y: R[0][0] - .06, z: 0, r: R[0][1] * .96 }, ...R.map(([y, q]) => ({ x: 0, y, z: 0, r: q }))], n * 2, raye, K.lisse, { bouts: 2 }); }
    return [t.geo(), facette({ cle: 'rebond', side: THREE.DoubleSide, emissive: 0x101010 })];
  }
  /** Les fenêtres allumées, les réverbères et leurs halos. */
  lumieres() {
    if (this.lum.p.length) this.ajouter(this.lum.geo(), matiere(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), { cle: 'vitres' }), { ombre: false, recoit: false }); const l = this.lampions; if (!l.length) return;
    const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.matHalo(), l.length), m = new THREE.Matrix4(); l.forEach((p, i) => { o.setMatrixAt(i, m.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z)); o.setColorAt(i, new THREE.Color(...p.c)); }); o.frustumCulled = false; o.renderOrder = 8; this.g.add(o);
  }
}
const bleuMarine = T('#33566b');

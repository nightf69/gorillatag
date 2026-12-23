// La combe : sa forme, ce qui se touche, et les chemins des autres gorilles. Aucune image ici, seulement des volumes simples.
import { Bruit, hasard, borne, mel, doux } from './outils.js';

/** Hauteur des yeux au-dessus de ce qui porte le gorille. */
export const YEUX = .85;
export const RAYON = 40;
const CASE = 4, N = 26, clef = (i, j) => (i + N) * 64 + (j + N);

/** Les grands arbres : x, z, rayon du tronc. Le premier est le Vieux, au milieu. */
const ARBRES = [[1.5, 3.5, 2.3], [-9.5, 11, .85], [2, 17, .95], [14, 13, .8], [18.5, .5, 1.05], [13, -10.5, .85], [-4, -11, .75], [-14, -8, .9], [-19.5, 4.5, .95], [-22, 18, .8], [-8, 26, .9], [8.5, 29, .75], [24, 19, .9], [30.5, 5, .8], [26, -11, .9], [13.5, -25, .85], [-6.5, -26, .9], [-22, -20, .85], [-31.5, -5, .8]];
/** Paires d'arbres reliées en hauteur : i, j, hauteur, et 'pont' pour une passerelle. */
const LIENS = [[0, 1, 4.4], [0, 2, 5.2], [0, 3, 4.2], [0, 4, 6.2, 'pont'], [0, 6, 5.0], [0, 8, 6.6], [1, 2, 3.6], [2, 3, 4.6], [3, 4, 3.4], [4, 5, 4.8], [5, 6, 3.8], [6, 7, 4.4], [7, 8, 5.4, 'pont'], [8, 9, 4.2], [1, 9, 5.6], [9, 10, 3.6], [2, 10, 4.6, 'pont'], [10, 11, 4.4], [2, 11, 6.2], [11, 12, 3.8], [3, 12, 5.4], [12, 13, 4.6], [4, 13, 4.0, 'pont'], [13, 14, 3.6], [4, 14, 5.6], [5, 14, 4.2], [14, 15, 5.0], [5, 15, 3.6], [15, 16, 4.6], [6, 16, 5.2, 'pont'], [16, 17, 3.8], [7, 17, 5.0], [17, 18, 4.4], [8, 18, 3.6], [7, 18, 6.0]];
/** Les perchoirs : arbre, hauteur, angle. Une lanterne les éclaire tant qu'ils protègent. */
const PERCHOIRS = [[0, 3.2, 2.3], [0, 7.6, 5.0], [3, 6.2, 5.6], [7, 3.4, 3.6], [9, 5.2, .6], [12, 3.6, 3.9], [14, 6.8, 2.2], [16, 3.4, 1.2], [10, 6.4, 4.6]];
const ROCHERS = [[-3, 9.5, 1.3, 1.1, 1.0], [9, 7.5, 1.0, .85, 1.2], [20, -6, 1.9, 1.7, 1.5], [22, -3.6, 1.2, 1.0, 1.3], [7, -17, 1.6, 1.4, 1.3], [-10, -18, 1.4, 1.2, 1.7], [-27, 8, 1.7, 1.5, 1.4], [-15, 21, 1.2, 1.0, 1.4], [1, 34, 1.9, 1.7, 1.5], [18, 27, 1.5, 1.3, 1.2], [33, -4, 1.6, 1.5, 1.7], [-28, -14, 1.5, 1.4, 1.2], [4, -33, 1.4, 1.2, 1.6], [-14, 33, 1.5, 1.2, 1.3], [28, 26, 1.8, 1.6, 1.6]];
const CHAMPIGNONS = [[6.5, -4.5, 1.15, .95], [-13.5, 15.5, 1.05, .85], [21, 8.5, 1.2, 1.0], [-16.5, -14, 1.1, .9], [16.5, 21, 1.1, .95], [-2, 22.5, 1.0, .8], [21, -17.5, 1.15, .95], [-26, 12.5, 1.1, .9], [1, -20.5, 1.1, .9]];
const LIANES = [[-7.5, -4.2, 9.6], [9.5, -8, 9.0], [-16, 9.8, 9.4], [24.5, -1.5, 9.2], [6, 23, 9.4], [-13, -26, 9.0]];
const RU = [[3, -42], [4, -34], [9.5, -27], [8, -19], [1, -15.5], [-3, -7.5], [-10, -2.5], [-15, 1], [-24, .5], [-30, 3], [-42, 6]];

/** Distance d'un point à un segment, et place sur ce segment. */
const segment = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = borne(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k), k]; };

export class Monde {
  constructor(graine = 7) {
    this.b = new Bruit(graine); this.r = hasard(graine * 31); this.objets = []; this.grille = new Map();
    this.arbres = ARBRES.map(([x, z, r], i) => { const y = this.sol(x, z); return { genre: 'tronc', i, x, z, r, y, haut: i ? 13 + this.r() * 4 : 19, prises: [], matiere: 'ecorce' }; });
    this.branches = []; this.planchers = []; this.perchoirs = []; this.rochers = []; this.champignons = []; this.lianes = []; this.troncs = [...this.arbres];
    this.poser(); this.objets.forEach(o => this.ranger(o)); this.chemins();
  }

  // ------------------------------------------------------------------ la forme du terrain
  /** Distance au ruisseau. */
  ru(x, z) { let m = 99; for (let i = 0; i < RU.length - 1; i++) { const d = segment(x, z, RU[i], RU[i + 1])[0]; if (d < m) m = d; } return m + this.b.n(x * .35, z * .35) * .35; }
  sol(x, z) {
    const r = Math.hypot(x, z), base = this.b.fbm(x * .045, z * .045, 3) * 1.5 + this.b.n(x * .21 + 9, z * .21) * .12, vieux = doux(9, 2.5, Math.hypot(x - 1.5, z - 3.5)) * .75, bord = doux(28, RAYON, r) * 1.5;
    return base + vieux + bord - doux(2.5, .5, this.ru(x, z)) * 1.05;
  }
  /** Niveau de l'eau, un peu sous les berges. */
  eau(x, z) { return this.b.fbm(x * .045, z * .045, 3) * 1.5 + doux(28, RAYON, Math.hypot(x, z)) * 1.5 - .5; }
  mouille(x, z) { return this.ru(x, z) < 1.35; }
  /** Rayon de la falaise dans une direction ; elle surplombe en montant, donc personne ne sort. */
  falaise(a, y) { const u = Math.cos(a), v = Math.sin(a), h = Math.max(0, y); return RAYON + this.b.n(u * 2.6 + 3, v * 2.6) * 2.2 + this.b.n(u * 9, v * 9 + h * .22) * .55 - doux(5, 13, h) * 1.6; }

  // ------------------------------------------------------------------ mise en place
  poser() {
    const { arbres: A, r } = this, ajoute = (l, o) => { l.push(o); this.objets.push(o); return o; };
    A.forEach(t => this.objets.push(t));
    const branche = (t, h, a, long, ra = .3) => { const c = Math.cos(a), s = Math.sin(a), y = t.y + h, d0 = t.r * .7, o = ajoute(this.branches, { genre: 'branche', t, a, ax: t.x + c * d0, ay: y, az: t.z + s * d0, bx: t.x + c * (t.r + long), by: y + .10 * long, bz: t.z + s * (t.r + long), ra: ra + long * .012, rb: ra * .62, matiere: 'ecorce', bout: long > 1.4 }); t.prises.push(o); return o; };
    const plancher = (x, z, y, lx, lz, a, plus) => ajoute(this.planchers, { genre: 'plancher', x, z, y, lx, lz, ep: .16, a, c: Math.cos(a), s: Math.sin(a), matiere: 'bois', ...plus });
    // d'arbre en arbre : deux branches qui se tendent l'une vers l'autre, ou une passerelle
    for (const [i, j, h, sorte] of LIENS) {
      const p = A[i], q = A[j], a = Math.atan2(q.z - p.z, q.x - p.x), D = Math.hypot(q.x - p.x, q.z - p.z) - p.r - q.r, y = (p.y + q.y) / 2 + h;
      if (sorte === 'pont') { const L = D + (p.r + q.r) * .5, k = (p.r * .75 + L / 2) / (D + p.r + q.r); plancher(mel(p.x, q.x, k), mel(p.z, q.z, k), y, L / 2, .62, a, { pont: true, p, q }); p.prises.push(this.planchers.at(-1)); q.prises.push(this.planchers.at(-1)); }
      else { const L = Math.min(6.6, (D - 2.9) / 2); if (L > .8) { branche(p, y - p.y, a, L); branche(q, y - q.y, a + Math.PI, L); } }
    }
    // une branche basse par arbre, à portée d'un saut
    for (const t of A.slice(1)) { let a = 0, m = -1; for (let k = 0; k < 14; k++) { const b = r() * 6.283, e = Math.min(...t.prises.map(o => Math.abs(Math.atan2(Math.sin((o.a ?? 0) - b), Math.cos((o.a ?? 0) - b)))), 3.2); if (e > m) { m = e; a = b; } } branche(t, 2.35 + r() * .5, a, 2.4 + r() * 1.0, .27); }
    for (const [i, h, a] of PERCHOIRS) { const t = A[i], d = t.r + 1.15, o = plancher(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, t.y + h, 1.45, 1.55, a, { perchoir: true, t, n: this.perchoirs.length }); this.perchoirs.push(o); t.prises.push(o); }
    // l'arche de pierre, à l'est
    for (const [x, z, R] of [[31, 13.5, 1.25], [35.6, 9.6, 1.35]]) { const y = this.sol(x, z); ajoute(this.troncs, { genre: 'tronc', x, z, r: R, y, haut: 4.35, prises: [], matiere: 'roche', roche: true }); }
    { const y = Math.max(this.sol(31, 13.5), this.sol(35.6, 9.6)) + 4.4; plancher(33.3, 11.55, y, 3.6, 1.25, Math.atan2(-3.9, 4.6), { ep: .7, matiere: 'roche', roche: true }); }
    // corniches de la falaise
    for (const [a, h, l] of [[.55, 3.0, 2.4], [1.75, 2.6, 2.0], [2.55, 4.4, 2.6], [3.7, 2.8, 2.2], [4.35, 4.2, 2.0], [5.55, 3.4, 2.6], [2.15, 6.0, 1.7]]) { const R = this.falaise(a, h) - .9, x = Math.cos(a) * R, z = Math.sin(a) * R; plancher(x, z, this.sol(x, z) + h, 1.15, l, a, { ep: .6, matiere: 'roche', roche: true }); }
    for (const [x, z, rx, ry, rz] of ROCHERS) ajoute(this.rochers, { genre: 'rocher', x, z, y: this.sol(x, z) + ry * .30, rx, ry, rz, a: r() * 3.14, matiere: 'roche' });
    // deux troncs couchés, l'un au-dessus du ruisseau
    for (const [x1, z1, x2, z2, R] of [[4.5, -9.5, -8, -14.5, .78], [11, 21.5, 20, 25, .7]]) { const y = Math.max(this.sol(x1, z1), this.sol(x2, z2)) + R * .55; ajoute(this.branches, { genre: 'branche', couche: true, ax: x1, ay: y, az: z1, bx: x2, by: y, bz: z2, ra: R, rb: R * .86, matiere: 'ecorce' }); }
    for (const [x, z, R, h] of CHAMPIGNONS) ajoute(this.champignons, { genre: 'champignon', x, z, y: this.sol(x, z), r: R, haut: h, matiere: 'champignon', t: -9 });
    for (const [x, z, h] of LIANES) { const y = this.sol(x, z); ajoute(this.lianes, { genre: 'liane', x, z, y: y + h, bas: y + 1.5, matiere: 'liane', dx: 0, dz: 0 }); }
  }
  ranger(o) {
    let x0, x1, z0, z1; const M = 1.4;
    if (o.genre === 'branche') { const R = Math.max(o.ra, o.rb); x0 = Math.min(o.ax, o.bx) - R; x1 = Math.max(o.ax, o.bx) + R; z0 = Math.min(o.az, o.bz) - R; z1 = Math.max(o.az, o.bz) + R; }
    else { const R = o.genre === 'plancher' ? Math.hypot(o.lx, o.lz) : o.genre === 'rocher' ? Math.max(o.rx, o.rz) : o.genre === 'liane' ? 4 : o.r * 1.5; x0 = o.x - R; x1 = o.x + R; z0 = o.z - R; z1 = o.z + R; }
    for (let i = Math.floor((x0 - M) / CASE); i <= Math.floor((x1 + M) / CASE); i++) for (let j = Math.floor((z0 - M) / CASE); j <= Math.floor((z1 + M) / CASE); j++) { const k = clef(i, j); if (!this.grille.has(k)) this.grille.set(k, []); this.grille.get(k).push(o); }
  }
  pres(x, z) { return this.grille.get(clef(Math.floor(x / CASE), Math.floor(z / CASE))) || VIDE; }

  // ------------------------------------------------------------------ toucher
  /** Rayon d'un tronc à une hauteur donnée : le pied s'évase. */
  rTronc(t, y) { const h = y - t.y; return t.roche ? t.r * (1 + .12 * doux(1.5, 0, h)) : t.r * (1 + .55 * Math.exp(-Math.max(0, h) * 1.5) - .28 * borne(h / t.haut)); }
  /** Dessus d'un objet à la verticale de (x, z), ou null. */
  dessus(o, x, z) {
    switch (o.genre) {
      case 'plancher': { const dx = x - o.x, dz = z - o.z, u = dx * o.c + dz * o.s, v = -dx * o.s + dz * o.c; return Math.abs(u) < o.lx + .18 && Math.abs(v) < o.lz + .18 ? o.y : null; }
      case 'branche': { const dx = o.bx - o.ax, dz = o.bz - o.az, k = ((x - o.ax) * dx + (z - o.az) * dz) / (dx * dx + dz * dz); if (k < -.02 || k > 1.03) return null; const R = mel(o.ra, o.rb, k), e = Math.hypot(x - o.ax - dx * k, z - o.az - dz * k); return e < R + .22 ? mel(o.ay, o.by, k) + R * Math.sqrt(Math.max(.4, 1 - (e / (R + .22)) ** 2 * .6)) : null; }
      case 'rocher': { const c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dz = z - o.z, u = (dx * c + dz * s) / o.rx, v = (-dx * s + dz * c) / o.rz, q = u * u + v * v; return q < .80 ? o.y + o.ry * Math.sqrt(1 - q) : null; }
      case 'champignon': { const q = Math.hypot(x - o.x, z - o.z) / o.r; return q < 1.12 ? o.y + o.haut + .16 * (1 - q * q) : null; }
      case 'tronc': return o.roche && Math.hypot(x - o.x, z - o.z) < o.r ? o.y + o.haut : null;
    } return null;
  }
  /** Ce qui porte le gorille : l'appui le plus haut sous ses pieds (à marge près). */
  appui(x, z, pieds, marge = .25) {
    let y = this.sol(x, z), o = null; for (const q of this.pres(x, z)) { const h = this.dessus(q, x, z); if (h !== null && h <= pieds + marge && h > y) { y = h; o = q; } }
    return { y, o, matiere: o ? o.matiere : this.mouille(x, z) && y < this.eau(x, z) - .1 ? 'eau' : 'terre' };
  }
  /** Repousse le corps (une boule de rayon r, centrée en p) hors des volumes pleins. Rend la direction du dernier choc. */
  repousser(p, r = .42) {
    let n = null; const sort = (nx, nz, d, o) => { p.x += nx * d; p.z += nz * d; n = { x: nx, z: nz, o }; };
    for (const o of this.pres(p.x, p.z)) {
      if (o.genre === 'tronc') { if (p.y > o.y + o.haut + .2) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1e-4, R = this.rTronc(o, p.y) + r; if (d < R) sort(dx / d, dz / d, R - d, o); }
      else if (o.genre === 'rocher') { const c = Math.cos(o.a), s = Math.sin(o.a), dx = p.x - o.x, dz = p.z - o.z, u = dx * c + dz * s, v = -dx * s + dz * c, h = (p.y - r * .5 - o.y) / o.ry; if (h >= .92) continue; const k = Math.sqrt(1 - Math.max(0, h) ** 2), a = o.rx * k + r, b = o.rz * k + r, q = Math.hypot(u / a, v / b); if (q < 1) { let gx = u / (a * a), gz = v / (b * b); const g = Math.hypot(gx, gz) || 1; gx /= g; gz /= g; const m = (1 - q) * Math.min(a, b); sort(gx * c - gz * s, gx * s + gz * c, m, o); } }
      else if (o.genre === 'champignon') { if (p.y > o.y + o.haut) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1e-4, R = .38 + r; if (d < R) sort(dx / d, dz / d, R - d, o); }
      else if (o.couche) { const dx = o.bx - o.ax, dz = o.bz - o.az, k = ((p.x - o.ax) * dx + (p.z - o.az) * dz) / (dx * dx + dz * dz); if (k < 0 || k > 1 || p.y - r > o.ay + o.ra * .7) continue; const ex = p.x - o.ax - dx * k, ez = p.z - o.az - dz * k, d = Math.hypot(ex, ez) || 1e-4, R = mel(o.ra, o.rb, k) + r; if (d < R) sort(ex / d, ez / d, R - d, o); }
    }
    const a = Math.atan2(p.z, p.x), d = Math.hypot(p.x, p.z), R = this.falaise(a, p.y - this.sol(p.x, p.z)) - r; if (d > R) sort(-p.x / d, -p.z / d, d - R, null);
    return n;
  }
  /** La prise la plus proche de w, à moins de max : écorce, branche, bord de plancher, roche, liane. */
  prise(w, max = .5) {
    let m = null; const voir = (d, x, y, z, nx, ny, nz, o, haut) => { if (d < max && (!m || d < m.d)) m = { d, x, y, z, nx, ny, nz, o, haut, matiere: o ? o.matiere : 'roche' }; };
    for (const o of this.pres(w.x, w.z)) {
      if (o.genre === 'tronc') { if (w.y < o.y + .2 || w.y > o.y + o.haut) continue; const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz) || 1e-4, R = this.rTronc(o, w.y); voir(Math.abs(d - R), o.x + dx / d * R, w.y, o.z + dz / d * R, dx / d, 0, dz / d, o, o.roche ? o.y + o.haut : null); }
      else if (o.genre === 'branche') { const dx = o.bx - o.ax, dy = o.by - o.ay, dz = o.bz - o.az, k = borne(((w.x - o.ax) * dx + (w.y - o.ay) * dy + (w.z - o.az) * dz) / (dx * dx + dy * dy + dz * dz)), cx = o.ax + dx * k, cy = o.ay + dy * k, cz = o.az + dz * k, R = mel(o.ra, o.rb, k), ex = w.x - cx, ey = w.y - cy, ez = w.z - cz, d = Math.hypot(ex, ey, ez) || 1e-4; voir(Math.max(0, d - R) - .10, cx + ex / d * R, cy + ey / d * R, cz + ez / d * R, ex / d, ey / d, ez / d, o, cy + R); }
      else if (o.genre === 'plancher') { const dx = w.x - o.x, dz = w.z - o.z, u = dx * o.c + dz * o.s, v = -dx * o.s + dz * o.c, pu = borne(u, -o.lx, o.lx), pv = borne(v, -o.lz, o.lz), py = borne(w.y, o.y - o.ep, o.y), d = Math.hypot(u - pu, v - pv, w.y - py), nx = u - pu, nz = v - pv, l = Math.hypot(nx, nz) || 1; voir(d - .10, o.x + pu * o.c - pv * o.s, py, o.z + pu * o.s + pv * o.c, (nx * o.c - nz * o.s) / l, w.y > o.y ? 1 : 0, (nx * o.s + nz * o.c) / l, o, o.y); }
      else if (o.genre === 'rocher') { const c = Math.cos(o.a), s = Math.sin(o.a), dx = w.x - o.x, dy = w.y - o.y, dz = w.z - o.z, u = dx * c + dz * s, v = -dx * s + dz * c, q = Math.hypot(u / o.rx, dy / o.ry, v / o.rz) || 1e-4, d = Math.abs(1 - 1 / q) * Math.hypot(u, dy, v), g = Math.hypot(dx, dy, dz) || 1; voir(d, o.x + dx / q, o.y + dy / q, o.z + dz / q, dx / g, dy / g, dz / g, o, o.y + o.ry); }
      else if (o.genre === 'liane') { if (w.y < o.bas - .2 || w.y > o.y) continue; const k = (o.y - w.y) / (o.y - o.bas), cx = o.x + o.dx * k, cz = o.z + o.dz * k, dx = w.x - cx, dz = w.z - cz, d = Math.hypot(dx, dz) || 1e-4; voir(Math.max(0, d - .05) - .18, cx, w.y, cz, dx / d, 0, dz / d, o, null); }
    }
    const a = Math.atan2(w.z, w.x), d = Math.hypot(w.x, w.z), h = w.y - this.sol(w.x, w.z), R = this.falaise(a, h); if (h > .3 && h < 9) voir(Math.abs(R - d), w.x / d * R, w.y, w.z / d * R, -w.x / d, 0, -w.z / d, null, null);
    return m;
  }
  /** Vrai si rien de gros ne coupe la ligne entre a et b. */
  voit(a, b, marge = 0) { for (const t of this.troncs) { const [d, k] = segment(t.x, t.z, [a.x, a.z], [b.x, b.z]); if (d < t.r + marge && mel(a.y, b.y, k) < t.y + t.haut && mel(a.y, b.y, k) > t.y - 1) return false; } return true; }

  /** Vrai si un gorille passe au sol en (x, z), à m mètres de tout ce qui est plein. */
  libre(x, z, m) { if (Math.hypot(x, z) > this.falaise(Math.atan2(z, x), .8) - 1.0) return false; for (const o of this.pres(x, z)) { if (o.genre === 'tronc' && Math.hypot(x - o.x, z - o.z) < this.rTronc(o, o.y + .4) + m) return false; if (o.genre === 'rocher' && Math.hypot(x - o.x, z - o.z) < Math.max(o.rx, o.rz) + m) return false; if (o.genre === 'champignon' && Math.hypot(x - o.x, z - o.z) < .4 + m) return false; if (o.couche) { const [d] = segment(x, z, [o.ax, o.az], [o.bx, o.bz]); if (d < o.ra + m) return false; } } return true; }
  /** Vrai si l'on court tout droit de a à b sans rien heurter. */
  degage(a, b, m = .5) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .45); for (let i = 1; i <= n; i++) if (!this.libre(mel(a.x, b.x, i / n), mel(a.z, b.z, i / n), m)) return false; return true; }

  // ------------------------------------------------------------------ les chemins des autres gorilles
  /** Un réseau de points : le sol, les branches, les planchers. Chaque lien a une allure et une durée. */
  chemins() {
    const P = this.points = [], ajoute = (x, y, z, sorte, o = null) => { const p = { x, y, z, sorte, o, i: P.length, v: [] }; P.push(p); return p; }, lie = (a, b, allure, plus = {}) => { const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); a.v.push({ a, b, allure, d, ...plus }); };
    const libre = (x, z, m) => this.libre(x, z, m);
    // sol : un quadrillage en quinconce
    const pas = 3.3, S = []; for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const x = (i + (j & 1) / 2) * pas, z = j * pas * .866; if (libre(x, z, .62)) S.push(ajoute(x, this.sol(x, z), z, 'sol')); }
    for (const a of S) for (const b of S) if (a !== b) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < pas * 1.15) { let ok = true; for (let k = .2; k < .9; k += .2) if (!libre(mel(a.x, b.x, k), mel(a.z, b.z, k), .5)) { ok = false; break; } if (ok) lie(a, b, 'course', this.mouille((a.x + b.x) / 2, (a.z + b.z) / 2) ? { eau: 1 } : {}); } }
    // hauteurs
    const H = []; for (const o of this.branches) { const L = Math.hypot(o.bx - o.ax, o.bz - o.az), n = Math.max(2, Math.round(L / 2.2)), l = []; for (let k = 0; k <= n; k++) { const u = o.couche ? .04 + .92 * k / n : mel((o.t.r * .3 + .5) / L, .95, k / n), x = mel(o.ax, o.bx, u), z = mel(o.az, o.bz, u); l.push(ajoute(x, mel(o.ay, o.by, u) + mel(o.ra, o.rb, u), z, 'haut', o)); } l.slice(1).forEach((p, k) => { lie(p, l[k], 'course', { etroit: 1 }); lie(l[k], p, 'course', { etroit: 1 }); }); o.pts = l; H.push(...l); }
    for (const o of this.planchers) { const l = [], n = o.lx > 2 ? Math.round(o.lx * 2 / 2.4) : 0; for (let k = 0; k <= n; k++) { const u = n ? mel(-o.lx + .35, o.lx - .35, k / n) : 0; l.push(ajoute(o.x + u * o.c, o.y, o.z + u * o.s, 'haut', o)); } l.slice(1).forEach((p, k) => { lie(p, l[k], 'course'); lie(l[k], p, 'course'); }); o.pts = l; H.push(...l); }
    for (const o of this.rochers) { const p = ajoute(o.x, o.y + o.ry, o.z, 'haut', o); H.push(p); o.pts = [p]; }
    const C = this.champignons.map(o => { const p = ajoute(o.x, o.y + o.haut + .16, o.z, 'champignon', o); o.pts = [p]; return p; });
    const passe = (a, b) => this.voit({ x: a.x, y: Math.max(a.y, b.y) + .8, z: a.z }, { x: b.x, y: Math.max(a.y, b.y) + .8, z: b.z }, .42) || (a.o?.t && a.o.t === b.o?.t && false);
    // sauts : du sol vers le bas, d'une hauteur à l'autre, ou en se laissant tomber
    for (const a of [...S, ...H]) for (const b of [...S, ...H, ...C]) { if (a === b || (a.o && a.o === b.o) || (a.sorte === 'sol' && b.sorte === 'sol')) continue; const h = Math.hypot(a.x - b.x, a.z - b.z), dy = b.y - a.y; if (h > 5.2) continue; if (dy > 1.25 || dy < -8.5) continue; if (b.sorte === 'sol' && h > 2.6) continue; if (h > 4.4 - Math.max(0, dy) * .9 + Math.min(1, Math.max(0, -dy) * .3)) continue; if (passe(a, b)) lie(a, b, 'saut'); }
    for (const a of C) for (const b of H) { const h = Math.hypot(a.x - b.x, a.z - b.z), dy = b.y - a.y; if (h < 5 && dy > .8 && dy < 3.7 && passe(a, b)) lie(a, b, 'saut', { bond: 1 }); }
    for (const a of C) for (const b of S) if (Math.hypot(a.x - b.x, a.z - b.z) < 4) lie(a, b, 'saut');
    // troncs : on grimpe tout droit, puis on passe sur la prise
    for (const t of this.troncs) { const l = t.prises.map(o => o.pts.reduce((m, p) => Math.hypot(p.x - t.x, p.z - t.z) < Math.hypot(m.x - t.x, m.z - t.z) ? p : m)), bas = S.filter(p => Math.hypot(p.x - t.x, p.z - t.z) < t.r + 3.4 && this.voit({ ...p, y: p.y + .5 }, { x: t.x + (p.x - t.x) * .02, y: p.y + .5, z: t.z + (p.z - t.z) * .02 }, 0) !== null); for (const b of l) { for (const a of bas) lie(a, b, 'grimpe', { t }); for (const c of l) if (c !== b && c.y < b.y) lie(c, b, 'grimpe', { t }); } }
    // rochers et corniches : on s'y hisse depuis le sol le plus proche
    for (const o of [...this.rochers, ...this.planchers.filter(o => o.roche)]) for (const b of o.pts) for (const a of S) { const h = Math.hypot(a.x - b.x, a.z - b.z); if (h < 3.4 && b.y - a.y > 1.1) lie(a, b, 'grimpe', { t: { x: b.x, z: b.z, r: Math.min(1.1, h * .5), roc: true } }); }
    // rien ne reste perché sans issue : de la roche, on redescend vers le sol voisin
    for (const b of H) if (b.o.genre === 'rocher' || b.o.roche || b.v.length < 2) { let n = 0; for (const a of [...S].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, 3)) if (Math.hypot(a.x - b.x, a.z - b.z) < 6.5 && !b.v.some(l => l.b === a) && (n++ < 1 || Math.hypot(a.x - b.x, a.z - b.z) < 4.4)) lie(b, a, 'saut'); }
    this.nSol = S.length; this.hauts = H; this.sols = S;
  }
  /** Le point du réseau le plus proche, en comptant la hauteur trois fois. */
  proche(p, pieds = p.y - YEUX) { let m = null, s = 1e9; for (const q of this.points) { if (q.sorte === 'champignon') continue; const d = Math.hypot(q.x - p.x, q.z - p.z, (q.y - pieds) * 3); if (d < s) { s = d; m = q; } } return m; }
  /** Temps depuis un point vers tous les autres. v : vitesse au sol. Rend { t, par } ; inverse : temps pour venir de partout. */
  temps(depart, v = 5, inverse = false) {
    const n = this.points.length, t = new Float64Array(n).fill(1e9), par = new Array(n).fill(null), tas = [[0, depart.i]]; t[depart.i] = 0; if (inverse && !this.vers) { this.vers = this.points.map(() => []); for (const p of this.points) for (const l of p.v) this.vers[l.b.i].push(l); }
    const pousse = e => { let i = tas.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } }, tire = () => { const r = tas[0], f = tas.pop(); if (tas.length) { tas[0] = f; let i = 0; for (; ;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < tas.length && tas[a][0] < tas[m][0]) m = a; if (b < tas.length && tas[b][0] < tas[m][0]) m = b; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return r; };
    while (tas.length) { const [d, i] = tire(); if (d > t[i]) continue; for (const l of inverse ? this.vers[i] : this.points[i].v) { const j = inverse ? l.a.i : l.b.i, e = d + this.duree(l, v); if (e < t[j]) { t[j] = e; par[j] = l; pousse([e, j]); } } }
    return { t, par };
  }
  /** Durée d'un lien pour un gorille qui court à v mètres par seconde. */
  duree(l, v) { const h = Math.hypot(l.a.x - l.b.x, l.a.z - l.b.z), dy = l.b.y - l.a.y; return l.allure === 'course' ? l.d / (v * (l.eau ? .6 : l.etroit ? .85 : 1)) : l.allure === 'grimpe' ? .25 + h * .5 / v + Math.max(0, dy) / (v * .52) + .2 : Math.max(.38, h / (v * 1.12), dy < 0 ? Math.sqrt(-dy * 2 / 11) * 1.05 + .12 : .4 + dy * .12) + (l.bond ? .25 : 0); }
}
const VIDE = [];

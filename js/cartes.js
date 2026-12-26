// Les terrains où jouer. La combe est dans monde.js ; ici, quatre lieux bâtis, faits de blocs à murs droits et de couloirs étroits où l'on s'éjecte d'un mur à l'autre.
import { Monde } from './monde.js';
import { borne, doux } from './outils.js';

const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = borne(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };

/** Un lieu bâti. Attention : Monde appelle sol, falaise et poser dès sa construction, avant que rien ne soit rangé ici. */
class Bati extends Monde {
  planter() { this.bati = true; this.matSol = 'sable'; this.nature = false; this.chute = 13; return []; }
  /** L'enceinte est un polygone : des côtés [angle, distance au centre]. */
  cote(a) { let m = 99, n = 0; for (const [b, d] of this.cotes) { const c = Math.cos(a - b); if (c > .1 && d / c < m) { m = d / c; n = b; } } return [m, n]; }
  falaise(a) { return this.cote(a)[0]; }
  dedans(a) { const b = this.cote(a)[1]; return [-Math.cos(b), -Math.sin(b)]; }
  ru() { return 99; }
  eau() { return -.3; }

  // ------------------------------------------------------------------ de quoi bâtir
  ajouter(l, o) { l.push(o); this.objets.push(o); return o; }
  /** Un volume plein, centré en (x, z), long de 2 lx, large de 2 lz, dont le dessus est à la hauteur y. */
  bloc(x, z, lx, lz, y, a = 0, plus = {}) { return this.ajouter(this.blocs, { genre: 'bloc', x, z, y, bas: -2, lx, lz, a, c: Math.cos(a), s: Math.sin(a), matiere: 'roche', sorte: 'pierreBloc', n: this.blocs.length, ...plus }); }
  plancher(x, z, y, lx, lz, a, plus = {}) { return this.ajouter(this.planchers, { genre: 'plancher', x, z, y, lx, lz, ep: .16, a, c: Math.cos(a), s: Math.sin(a), matiere: 'bois', ...plus }); }
  /** Un point contre la face k d'un bloc (0 : +x, 1 : +z, 2 : -x, 3 : -z), à d mètres du mur, décalé de cote le long de la face. */
  contre(b, k, d, cote = 0) { const a = b.a + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), L = (k & 1 ? b.lz : b.lx) + d; return { a, x: b.x + c * L - s * cote, z: b.z + s * L + c * cote }; }
  /** Un perchoir à lanterne accroché à un mur. */
  perchoir(b, k, y, cote = 0) { const p = this.contre(b, k, 1.42, cote); this.perchoirs.push(this.plancher(p.x, p.z, y, 1.45, 1.55, p.a, { perchoir: true, t: b, n: this.perchoirs.length })); }
  /** Une corniche : balcon, échelon de pierre ou de tôle. */
  corniche(b, k, y, cote = 0, lz = 1.4, lx = .55, plus = {}) { const p = this.contre(b, k, lx - .05, cote); return this.plancher(p.x, p.z, y, lx, lz, p.a, { ep: .22, dalle: true, matiere: 'roche', ...plus }); }
  pont(ax, az, bx, bz, y, plus = {}) { return this.plancher((ax + bx) / 2, (az + bz) / 2, y, Math.hypot(bx - ax, bz - az) / 2, .62, Math.atan2(bz - az, bx - ax), { pont: true, ...plus }); }
  /** Une corde pendue en (x, z) ; ax, az : d'où part la potence qui la tient. */
  corde(x, z, h, ax, az) { this.ajouter(this.lianes, { genre: 'liane', x, z, y: h, bas: this.sol(x, z) + 1.5, matiere: 'liane', dx: 0, dz: 0, potence: { x: ax, z: az } }); }
  mat(x, z, r, haut, sorte = 'bois') { return this.ajouter(this.troncs, { genre: 'tronc', x, z, r, y: this.sol(x, z), haut, prises: [], matiere: sorte, roche: true, sorte }); }
  rocher(x, z, rx, ry, rz) { this.ajouter(this.rochers, { genre: 'rocher', x, z, y: this.sol(x, z) + ry * .3, rx, ry, rz, a: this.r() * 3.14, matiere: 'roche' }); }
  rebond(x, z, r = 1.1, haut = .9) { this.ajouter(this.champignons, { genre: 'champignon', x, z, y: this.sol(x, z), r, haut, matiere: 'champignon', t: -9 }); }
  /** Le repère au milieu du terrain, autour duquel tout le monde se place. */
  milieu(b, r) { this.centre = { x: b.x, z: b.z, y: 0, r, haut: b.y }; }
}

// ------------------------------------------------------------------ la carrière
const COTES_CARRIERE = [[0, 37], [.72, 40], [1.5, 37], [2.3, 39], [3.05, 38], [3.85, 40], [4.7, 37], [5.5, 39]], BASSIN = [12, -17, 5.4];
/** Une carrière de pierre blonde : au milieu, le Témoin, un pilier que les scies ont laissé debout. */
class Carriere extends Bati {
  get cotes() { return COTES_CARRIERE; }
  sol(x, z) { const r = Math.hypot(x, z); return this.b.fbm(x * .06, z * .06, 2) * .5 + this.b.n(x * .3, z * .3) * .08 + doux(30, 40, r) * .5 - doux(BASSIN[2] + 1, BASSIN[2] - 1.6, Math.hypot(x - BASSIN[0], z - BASSIN[1])) * 1.1; }
  ru(x, z) { return Math.max(0, Math.hypot(x - BASSIN[0], z - BASSIN[1]) - BASSIN[2] + 1.35 + this.b.n(x * .4, z * .4) * .3); }
  eau() { return -.32; }
  poser() {
    const T = this.bloc(0, 0, 2, 2, 10.5, .15); this.milieu(T, 2.6);
    // la Faille : deux grands murs face à face
    const A = this.bloc(-16, 1, 1.3, 8.5, 8.2, .10), B = this.bloc(-10.1, 1.6, 1.3, 8.5, 8.2, .10);
    // les Tranches : cinq dalles sciées, debout comme du pain
    const S = [3.2, 5.4, 7, 5.4, 3.2].map((h, i) => this.bloc(17.5 + i * 1.21, -3 + i * 4.75, 4.2, .9, h, -.25));
    // les gradins, contre l'enceinte
    const N = [this.bloc(-3, -32.6, 10.5, 3.6, 2.6, .01), this.bloc(-3, -34.4, 7.5, 2.2, 5.2, .01)], O = [this.bloc(-33.6, -7, 3.6, 8, 2.8, -.08), this.bloc(-35.4, -7, 2, 5.5, 5.8, -.08)], U = [this.bloc(6, 32.4, 9.5, 3.4, 2.5, -.06), this.bloc(8, 34.2, 6, 1.8, 5, -.06)];
    const E = this.bloc(-21, 21, 4, 3.4, 4.6, .55), H = this.bloc(-26.2, 25.6, 2.6, 3, 7.6, .55), Q = this.bloc(25, -20, 3.4, 3, 4.2, -.62), R = this.bloc(29.6, -14.8, 2, 2.6, 6.6, -.62);
    // des blocs prêts à partir, jamais chargés
    for (const [x, z, lx, lz, h, a] of [[7.5, 8, 1.1, 1.4, 1.3, .4], [-4.5, 10.5, 1.5, 1.0, 1.9, -.3], [-3.2, 13, 1.1, 1.1, 1.1, .2], [9, 17, 1.7, 1.2, 2.5, .8], [11.6, 18.6, 1.1, 1.0, 1.2, .5], [-9, 17.5, 1.3, 1.6, 2.2, .1], [-3.5, -10.5, 1.6, 1.1, 2.2, .5], [-9.5, -15, 1.4, 1.9, 3.0, -.4], [-12.4, -16.6, 1.0, 1.2, 1.4, -.2], [-22, -21, 2.1, 1.5, 3.4, .7], [-24.4, 4, 1.4, 1.4, 2.0, .3], [-24.5, 10, 1.2, 1.8, 3.0, -.2], [27.5, 26, 2.0, 1.5, 3.2, -.7], [2, 22.5, 1.3, 1.3, 2.4, -.2], [-10, 28.5, 1.7, 1.4, 2.8, .3], [17, -29, 1.8, 1.4, 2.6, .2], [31.5, 1, 1.5, 1.7, 2.4, .1], [5.5, -25, 1.3, 1.0, 1.3, .3]]) this.bloc(x, z, lx, lz, h, a);
    // des marches taillées dans les murs, pour qui veut souffler
    this.corniche(T, 1, 5.4, 0, 1.2); this.corniche(A, 0, 4.2, -5, 1.1); this.corniche(B, 2, 5.6, 5, 1.1); this.corniche(S[2], 3, 3.6, 1, 1.5); this.corniche(H, 3, 4.4, 0, 1.3); this.corniche(R, 2, 3.4, .4, 1.3);
    // passerelles
    this.pont(-8.9, .9, -1.8, .1, 8.2); this.pont(1.8, .6, 16.0, 5.8, 7); { const p = this.contre(A, 0, -.3, 6.4), q = this.contre(B, 2, -.3, -6.4); this.pont(p.x, p.z, q.x, q.z, 8.2); } this.pont(-33.6, -4.6, -17.3, -2.4, 5.8);
    for (const [b, k, y, c] of [[T, 0, 3.2, 0], [T, 3, 7.4, 0], [A, 2, 3.6, 4.5], [B, 0, 3.4, -4.5], [S[2], 2, 4.2, 0], [S[3], 0, 3.4, 0], [E, 3, 2.9, .5], [Q, 2, 2.8, 0], [N[1], 0, 3.9, .3], [H, 0, 6, -1]]) this.perchoir(b, k, y, c);
    // le derrick et ses cordes
    this.mat(4.6, -10.5, .30, 13); this.corde(8.6, -13.4, 11.4, 4.6, -10.5); this.corde(-.2, -12.6, 11.2, 4.6, -10.5); this.mat(-3, 25.5, .26, 11.5); this.corde(-6.6, 23.4, 10, -3, 25.5);
    for (const [x, z, a, b, c] of [[10, -9.4, 1.1, .8, 1.3], [18.4, -13, 1.3, 1.0, 1.0], [-28, -20, 1.6, 1.3, 1.4], [33, 9, 1.4, 1.2, 1.7], [-17, 32, 1.7, 1.3, 1.4], [14, -31.5, 1.2, .9, 1.4], [-32, 14, 1.5, 1.2, 1.6], [20, 30.5, 1.4, 1.0, 1.2]]) this.rocher(x, z, a, b, c);
    for (const [x, z] of [[6.4, -5.6], [-6, 6.5], [-13, 13.8], [13, 12.6], [-20.5, -9], [2, -20.5], [24.5, 22], [-19, 13], [29, -5]]) this.rebond(x, z);
  }
}

// ------------------------------------------------------------------ les toits
const COTES_TOITS = Array.from({ length: 8 }, (_, k) => [k * Math.PI / 4, k & 1 ? 42 : 37]), FONTAINE = [7.4, -8.2, 2.3];
/** Un quartier à la tombée de la nuit : des ruelles, des toits de zinc, et le beffroi au milieu de la place. */
class Toits extends Bati {
  planter() { super.planter(); this.matSol = 'roche'; return []; }
  get cotes() { return COTES_TOITS; }
  sol(x, z) { return this.b.n(x * .5, z * .5) * .03 - doux(FONTAINE[2] + .1, FONTAINE[2] - .2, Math.hypot(x - FONTAINE[0], z - FONTAINE[1])) * .45; }
  ru(x, z) { return Math.max(0, Math.hypot(x - FONTAINE[0], z - FONTAINE[1]) - FONTAINE[2] + 1.35); }
  eau() { return -.12; }
  poser() {
    const { r } = this, m = (x, z, lx, lz, h, plus) => this.bloc(x, z, lx, lz, h, 0, { sorte: 'maison', teinte: Math.floor(r() * 5), ...plus }), T = m(0, 0, 2.2, 2.2, 13.5, { sorte: 'beffroi' }); this.milieu(T, 2.8);
    const B = [m(-15, -3, 4.5, 5, 6), m(-15, 10, 4.5, 4.5, 8), m(-26, -1.5, 3.2, 6, 9), m(-26, 13.5, 3.2, 5.5, 5.6), m(14.6, -4, 4, 5.5, 7), m(25.6, -5, 3.7, 7, 5), m(15.6, 11, 4.5, 5.5, 5), m(27, 12.4, 3.2, 5, 8), m(-2, -16.2, 6, 3.6, 8.5), m(10.6, -19.4, 3.2, 4.6, 6), m(-15.4, -19, 4.1, 4.5, 5), m(0, -28.4, 7, 3.3, 6), m(2, 25.6, 6, 3.5, 6.5), m(-12.2, 27, 4.2, 3.4, 8), m(15.6, 25.4, 4.2, 3.8, 7.5), m(22, -21, 4, 4.4, 8), m(-26, -17.4, 3.4, 4.6, 7)];
    // cheminées et lucarnes
    for (const [i, u, v, l, w, h] of [[0, -2.6, 2.4, .9, .5, 1.5], [0, 2.4, -2.8, .5, .5, 1.1], [1, 1.6, 1.8, .6, 1.1, 1.7], [2, 0, -3.8, .5, .9, 1.6], [2, 1.2, 3.4, .5, .5, 1.2], [3, -.8, 2.6, .9, .5, 1.4], [4, 1.8, 3, .5, 1.0, 1.7], [4, -1.8, -3, .6, .6, 1.1], [5, .6, -4, .9, .5, 1.5], [5, -1, 3.8, .5, .5, 1.3], [6, 2, -2.6, .5, .9, 1.6], [6, -2.4, 3, .6, .6, 1.2], [7, .4, 2, .8, .5, 1.6], [8, -3.6, 0, .5, 1.0, 1.7], [8, 3, -1, .9, .5, 1.3], [9, .6, 1.8, .5, .9, 1.4], [10, -1.6, -1.6, .9, .5, 1.5], [11, 3.6, 0, .5, .9, 1.5], [11, -4, .8, .8, .5, 1.3], [12, -3, .6, .9, .5, 1.6], [13, 1.6, 0, .5, .9, 1.4], [14, -1.4, 1, .9, .5, 1.6], [15, .8, -1.6, .5, .9, 1.5], [16, 0, 2, .9, .5, 1.6]]) { const b = B[i]; this.bloc(b.x + u, b.z + v, l, w, b.y + h, 0, { bas: b.y - .1, sorte: 'cheminee', teinte: b.teinte }); }
    // balcons : de quoi se poser à mi-hauteur
    for (const [i, k, y, c, l] of [[0, 0, 3, 1.4, 1.4], [0, 1, 3.2, 0, 1.6], [1, 3, 5.2, 1.5, 1.5], [2, 0, 3.4, 3, 1.3], [2, 0, 6.2, -2, 1.3], [3, 3, 3.1, 0, 1.4], [4, 2, 3.2, -1.6, 1.5], [4, 0, 3.6, 2, 1.3], [6, 3, 2.8, 0, 1.6], [6, 0, 3, -2, 1.3], [7, 2, 5.2, 1.4, 1.4], [8, 1, 3.2, -2.6, 1.6], [8, 1, 5.8, 2.6, 1.6], [9, 2, 3.4, 0, 1.4], [12, 3, 3.2, 2, 1.7], [13, 0, 5, 0, 1.3], [14, 2, 3.2, .6, 1.3], [15, 2, 5, 0, 1.4], [16, 1, 4, 0, 1.4], [11, 1, 3, 2.4, 1.5]]) this.corniche(B[i], k, y, c, l, .6, { balcon: true });
    for (const k of [0, 1, 2, 3]) this.corniche(T, k, 9.6, 0, 2.7, .5);
    // des planches de toit en toit
    this.pont(-10.8, -1.6, -2, -.6, 6); this.pont(2, -.6, 10.9, -1.8, 7); this.pont(0, -12.8, 0, -2.6, 8.5); this.pont(-18.8, 0, -23, 0, 6); this.pont(15.4, 1.2, 15.4, 5.8, 5); this.pont(18.4, -6, 22.2, -6, 5); this.pont(-3.8, 25.8, -8.2, 25.8, 6.5); this.pont(7.8, 25.2, 11.6, 25.2, 6.5); this.pont(-4, -19.6, -4, -25.3, 6); this.pont(-11.5, -17.6, -7.8, -17.6, 5);
    for (const [b, k, y, c] of [[T, 1, 3.4, 0], [T, 2, 9.6, 0], [B[1], 0, 3.6, 1], [B[3], 1, 3.2, 0], [B[5], 1, 3.4, 0], [B[7], 3, 5.6, 0], [B[8], 3, 5, -3.2], [B[12], 3, 4.6, -3], [B[15], 1, 4.4, 0], [B[10], 1, 3.2, -1.5], [B[14], 3, 5, 1]]) this.perchoir(b, k, y, c);
    // poulies de déménageurs, réverbères, parasols de café
    this.corde(2.6, -10.8, 9.6, 2.6, -12.8); this.corde(-8.2, 8.6, 9, -10.5, 8.6); this.corde(4.6, 19.9, 8.4, 4.6, 22.1); this.corde(9.2, 8.4, 8.4, 11.1, 8.4); this.corde(-20.6, -17, 8, -22.6, -17);
    for (const [x, z] of [[-6.6, -9.8], [6.6, 5.6], [-7.2, 17.6], [8.4, 18.6], [20.8, 3.6], [-21, 6.4], [3.6, -23], [-20.5, -11.2], [30.5, 3.4], [16.6, -13]]) this.mat(x, z, .13, 4.4, 'metal');
    for (const [x, z] of [[-5.6, 4.6], [-6.4, 8.2], [5.4, 9.6], [-3.6, -8.6], [8.8, -13.2], [-21, 20.6], [21.4, 19.2], [-9.4, -10.4], [30.6, -14.6]]) this.rebond(x, z, 1.15, 1.35);
  }
}

// ------------------------------------------------------------------ l'échouage
const COTES_PORT = [[.1, 38], [.95, 40], [1.75, 37], [2.6, 40], [3.4, 38], [4.3, 38], [5.2, 40], [5.85, 41]], CHENAL = [[-44, -20], [-28, -17], [-17, -13], [-6, -12.5], [6, -16], [14, -13.5], [24, -7], [44, -4]];
/** Un port à marée basse : un caboteur posé sur le sable, des caisses de fer empilées, une grue. */
class Port extends Bati {
  get cotes() { return COTES_PORT; }
  ru(x, z) { let m = 99; for (let i = 0; i < CHENAL.length - 1; i++) m = Math.min(m, seg(x, z, CHENAL[i], CHENAL[i + 1])); return m + this.b.n(x * .3, z * .3) * .5; }
  sol(x, z) { return this.b.fbm(x * .05 + 7, z * .05, 3) * .8 + this.b.n(x * .7, z * .22) * .07 + doux(30, 41, Math.hypot(x, z)) * .7 - doux(2.8, .5, this.ru(x, z)) * .8; }
  eau() { return -.42; }
  poser() {
    const { r } = this, fer = { matiere: 'metal' };
    // le caboteur : la coque, le gaillard, le château et sa cheminée
    const P = this.bloc(0, 0, 8.4, 3.1, 4.4, .06, { ...fer, sorte: 'coque' }), G = this.bloc(10.2, .61, 2.4, 2.5, 6.2, .06, { ...fer, sorte: 'coque' }), C = this.bloc(-6, -.36, 2.4, 2.5, 9.4, .06, { ...fer, bas: 4.3, sorte: 'chateau' }); this.bloc(-6.4, -.38, .8, .8, 11.6, .06, { ...fer, bas: 9.3, sorte: 'cheminee' }); this.milieu(P, 3.4);
    // les caisses : 6,1 m sur 2,44, empilées par 2,6 m. x, z, angle, étages
    const K = [], q = Math.PI / 2, caisse = (x, z, a, n) => { let b = null; for (let i = 0; i < n; i++) b = this.bloc(x + (r() - .5) * .16, z + (r() - .5) * .16, 3.05, 1.22, this.dalle(x, z) + 2.6 * (i + 1), a, { ...fer, bas: i ? this.dalle(x, z) + 2.6 * i : -2, sorte: 'caisse', teinte: Math.floor(r() * 6) }); K.push(b); return b; };
    // les Allées, à l'ouest : quatre rangs serrés, des couloirs de trois mètres
    for (const [x, z, n] of [[-15, 8.5, 3], [-15, 15.2, 2], [-20.6, 7.6, 2], [-20.6, 14.2, 3], [-20.6, 20.8, 1], [-26.2, 6, 3], [-26.2, 12.7, 1], [-26.2, 19.4, 3], [-31.8, 4, 1], [-31.8, 10.7, 2]]) caisse(x, z, q + .03, n);
    // le Carré, au sud-est
    for (const [x, z, a, n] of [[15, 13, 0, 2], [21.8, 13, 0, 3], [15, 18.7, 0, 3], [22.4, 19, .1, 1], [15.6, 24.4, 0, 1], [22.4, 24.6, 0, 2], [28.6, 15, q, 2], [10, 27.5, .3, 2], [31.5, 6, q + .2, 1]]) caisse(x, z, a, n);
    // au nord, contre le quai
    for (const [x, z, a, n] of [[-12, -23, .2, 2], [-5, -22.4, .05, 1], [-12.6, -28.7, .2, 3], [-24, -27, .7, 1], [-1.6, 28.6, -.1, 3], [-8.4, 26, .4, 1]]) caisse(x, z, a, n);
    // la grue : deux jambes, une poutre, des cordes
    const J = [this.bloc(14, -22.5, .8, 1.1, 11, -.12, { ...fer, sorte: 'grue' }), this.bloc(27, -24, .8, 1.1, 11, -.12, { ...fer, sorte: 'grue' })]; this.plancher(20.2, -23.2, 11.2, 10.6, 1.0, -.115, { ep: .5, dalle: true, poutre: true, matiere: 'metal' }); this.plancher(17.6, -22.9, 5.4, 1.9, 1.3, -.115, { ep: .3, dalle: true, poutre: true, matiere: 'metal' });
    this.corde(17.8, -20.9, 10.8, 17.8, -22.8); this.corde(23.4, -21.6, 10.8, 23.4, -23.5); this.corde(20.4, -25.2, 10.8, 20.4, -23.2); this.corde(-2.2, 5.6, 8.6, -4.4, 2.2); this.corde(4, -5.8, 8.6, 4, -2.8);
    // le ponton, sur ses pilotis, puis des planches de caisse en caisse
    for (const [a, b] of [[[-33, -10], [-24, -10.8]], [[-24, -10.8], [-14.5, -9]], [[-14.5, -9], [-8, -3]]]) { this.pont(...a, ...b, 2.5, { bas: true }); for (const p of [a, b]) if (p[0] > -30 && p[0] < -9) this.mat(p[0], p[1], .22, 3.3); }
    this.pont(-13.9, 6.4, -7.8, 1.8, 7.0); this.pont(-19.6, 13.4, -16, 13.4, this.dalle(-15, 15.2) + 5.2); this.pont(8, 3.0, 13, 12, 4.4); this.pont(18, 13, 19, 13, 5.2); this.pont(12.4, .8, 27.6, 14, 5.2); this.pont(-25.2, 20, -21.6, 20, 2.6);
    for (const [b, k, y, c] of [[P, 1, 2.6, 4], [C, 3, 7.4, 0], [G, 3, 3.4, 0], [K[0], 0, 4.4, -2.6], [K[3], 2, 5.6, -1.4], [K[7], 3, 4.4, 0], [K[10], 3, 3, -1.2], [K[12], 1, 5, 0], [K[19], 1, 3.2, 0], [K[23], 3, 5, 0], [J[0], 2, 3.6, 0]]) this.perchoir(b, k, y, c);
    this.corniche(P, 3, 2.3, -3, 1.6, .5, fer); this.corniche(P, 1, 2.2, -5, 1.6, .5, fer); this.corniche(C, 1, 7, 0, 1.8, .5, fer); this.corniche(J[1], 1, 5.6, 0, 1.3, .6, fer); this.corniche(J[1], 1, 2.8, 0, 1.3, .6, fer);
    for (const [x, z, a, b, c] of [[-31, -21.5, 1.8, 1.5, 1.5], [8, -8.6, 1.2, .8, 1.4], [33, -12, 1.6, 1.4, 1.8], [4.6, 20, 1.3, .9, 1.1], [-31, 24, 1.6, 1.3, 1.4], [2, -29, 1.7, 1.2, 1.4], [28.5, 27.4, 1.2, 1.0, 1.3], [-20, -21, 1.2, 1.0, 1.5]]) this.rocher(x, z, a, b, c);
    for (const [x, z] of [[-9.5, 6], [8.5, 8], [-3.4, 9.4], [-11.4, 21.5], [18.6, 5], [-29.6, -4], [26.5, -14.5], [5.5, -21], [-17, -3.4]]) this.rebond(x, z, 1.15, .95);
  }
  /** La hauteur où l'on pose les caisses : le sable, aplani. */
  dalle(x, z) { return Math.round(this.b.fbm(x * .05 + 7, z * .05, 3) * 8) / 10; }
}

// ------------------------------------------------------------------ les backrooms
/** Le plan, case par case : 16 x 16 cases de 4 m, du nord au sud et d'ouest en est.
 *  V : ce qui sépare deux cases voisines d'une même rangée. H : ce qui sépare une rangée de la précédente. # mur, = cloison basse, D porte.
 *  O : les cases sans faux plafond, d'où l'on passe aux combles. */
const V = [
  ' #  D= =  # #  ', '# # # = = D   #', ' # ###  = #   D', '# # D = #     #', ' # ##   = # #  ', '# # #     ## # ', '   #          #', '    #     #D =#',
  ' # #D     D #  ', '          ## # ', '#  #D       #  ', ' = ##     # #  ', '  # D  #  ##   ', '# # #     DD   ', '  D #     ##   ', ' #     =       '];
const H = [
  '                ', ' # #  ==  =D### ', '  # #=  ==      ', '#  #  == #     #', ' #  #=  = =#DD# ', '# #  ##  ## #  #', ' # #       # #D ', ' #D##      ## # ',
  ' #D##      # #D#', '#D##        ## #', ' ## #      #  # ', '#D##D      D## #', '  # ##D  D# ##D#', 'D# #            ', ' = =  #  #      ', '# # #      =    '];
const O = [
  '    o           ', ' o              ', '       oo   oo  ', '   o        oo  ', '                ', 'o     oooo     o', '      oooo      ', '      oooo  oo  ',
  '  o   oooo      ', '      oooo     o', '                ', '                ', ' o              ', '             oo ', '   o   oo    oo ', '                '];
const PIECE = 4, BORD = 32, FAUX = 4.2, DALLE = 4.7, HAUT = 9.6, BASSIN2 = [20, -22, 6.6, 4.6];
/** Des pièces vides, du papier peint jaune, des néons. Le faux plafond a des trous : au-dessus, des combles où l'on court sur les dalles. */
class Backrooms extends Bati {
  planter() { super.planter(); this.interieur = true; this.toit = HAUT; return []; }
  get cotes() { return [[0, BORD], [Math.PI / 2, BORD], [Math.PI, BORD], [-Math.PI / 2, BORD]]; }
  /** Vrai si la case (i, j) n'a pas de faux plafond. */
  ouvert(i, j) { return O[j]?.[i] === 'o'; }
  /** Distance au bord de la salle inondée : négative dedans. */
  bain(x, z) { return Math.max(Math.abs(x - BASSIN2[0]) - BASSIN2[2], Math.abs(z - BASSIN2[1]) - BASSIN2[3]); }
  ru(x, z) { return Math.max(0, this.bain(x, z) + 1.35); }
  sol(x, z) { return -doux(.9, -.5, this.bain(x, z)) * .55; }
  eau() { return -.2; }
  /** Les points du sol au milieu des cases et des passages, pour que chaque porte soit une étape. */
  quadrillage() { const l = []; for (let z = -30; z <= 30; z += 2) for (let x = -30; x <= 30; x += 2) l.push([x, z]); return { l, long: 2.9 }; }

  /** Un pan de mur, d'un point à l'autre. */
  pan(ax, az, bx, bz, y, plus = {}) { const l = Math.hypot(bx - ax, bz - az) / 2, droit = ax === bx; return this.bloc((ax + bx) / 2, (az + bz) / 2, droit ? .2 : l, droit ? l : .2, y, 0, { sorte: 'papier', matiere: 'bois', ...plus }); }
  /** Les murs d'une ligne du plan : les cases qui se suivent ne font qu'un pan. lire(k) : le signe ; couvert(k) : un plafond d'un côté au moins. */
  ligne(fixe, debout, lire, couvert) {
    const pan = (a, b, y, plus) => debout ? this.pan(fixe, a, fixe, b, y, plus) : this.pan(a, fixe, b, fixe, y, plus), bouts = []; const mur = (a, b, nu) => { const d = bouts.at(-1); if (d && d.b === a && d.nu === nu) d.b = b; else bouts.push({ a, b, nu }); };
    for (let k = 0; k < 16; k++) { const s = lire(k), a = -BORD + PIECE * k, nu = couvert(k), rien = i => i < 0 || i > 15 || lire(i) === ' ';
      const g = a - (rien(k - 1) ? .19 : 0), d = a + PIECE + (rien(k + 1) ? .19 : 0); // un bout libre avance jusqu'au coin
      if (s === '#') mur(g, d, nu); else if (s === '=') pan(g, d, 2.1, { sorte: 'cloison' }); else if (s === 'D') { mur(g, a + 1.05, nu); mur(a + 2.95, d, nu); pan(a + 1.05, a + 2.95, DALLE, { bas: 2.7, nu, linteau: true }); this.portes.push({ x: debout ? fixe : a + 2, z: debout ? a + 2 : fixe, debout }); } }
    for (const { a, b, nu } of bouts) pan(a, b, DALLE, { nu });
  }
  /** Le mur le plus proche de (x, z), pour y accrocher un perchoir à la hauteur y. */
  etagere(x, z, y) {
    let m = null, s = 3; for (const o of this.blocs) { if (o.a || o.lx > .3 && o.lz > .3 || o.y < y + .5 || o.bas > y - .5) continue; const k = o.lx < o.lz ? x > o.x ? 0 : 2 : z > o.z ? 1 : 3, long = k & 1 ? x - o.x : z - o.z, l = k & 1 ? o.lx : o.lz, d = Math.abs(k & 1 ? z - o.z : x - o.x); if (Math.abs(long) < l && d < s) { s = d; m = [o, k, k === 1 || k === 2 ? -long : long]; } }
    if (m) this.perchoir(m[0], m[1], y, m[2]);
  }
  poser() {
    this.portes = []; const bois = { matiere: 'bois' };
    // le Pilier, au milieu de la grande salle : il monte jusqu'en haut
    const P = this.bloc(0, 0, 1.4, 1.4, HAUT, 0, { ...bois, sorte: 'poteau', nu: true }); this.milieu(P, 2);
    for (let e = 0; e < 15; e++) this.ligne(-28 + 4 * e, true, j => V[j][e], j => !this.ouvert(e, j) || !this.ouvert(e + 1, j)); for (let j = 1; j < 16; j++) this.ligne(-BORD + 4 * j, false, i => H[j][i], i => !this.ouvert(i, j - 1) || !this.ouvert(i, j));
    // le faux plafond : les cases couvertes, réunies en grandes dalles
    const pris = O.map(() => Array(16).fill(false)), libre = (i, j) => i < 16 && j < 16 && !pris[j][i] && !this.ouvert(i, j);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { if (!libre(i, j)) continue; let w = 1, h = 1; while (libre(i + w, j)) w++; while (Array.from({ length: w }, (_, k) => libre(i + k, j + h)).every(Boolean)) h++; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) pris[j + b][i + a] = true; const [x0, x1, z0, z1] = [i, i + w, j, j + h].map((c, n) => Math.max(.3 - BORD, Math.min(BORD - .3, -BORD + c * PIECE + (n & 1 ? .2 : -.2)))); this.bloc((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, DALLE, 0, { ...bois, bas: FAUX, sorte: 'dallage', dalles: true }); }
    // des poteaux carrés, du sol au toit
    for (const [x, z] of [[-8.75, -6], [8.75, -6], [-8.75, 2], [8.75, 2], [-4, 12], [4, 12], [-8, 20], [8, 20], [-8, 28], [8, 28]]) this.bloc(x, z, .45, .45, HAUT, 0, { ...bois, sorte: 'poteau', nu: true });
    // l'escalier qui ne mène à rien, sinon aux combles
    [[18, 26, .95], [18, 22, 1.9], [22, 22, 2.85], [26, 22, 3.8]].forEach(([x, z, y]) => this.bloc(x, z, 1.8, 1.96, y, 0, { ...bois, sorte: 'marche' }));
    for (const [x, z, h] of [[15.4, -24.6, .55], [18.2, -21.4, .9], [22.6, -23.4, 1.3], [24.8, -19.4, .55]]) this.bloc(x, z, .9, .9, h, 0, { ...bois, sorte: 'marche' });
    // ce qu'on a oublié en partant : des bureaux, des classeurs
    for (const [x, z, a] of [[-9.6, -30.8, 0], [-1.4, -30.7, .06], [5.4, -26.6, Math.PI / 2], [-5.4, -21.4, .1], [9.4, -17, -.05], [2.6, -18.8, 0], [-29, 25.2, Math.PI / 2], [-14, 15.3, 0], [30.6, 13.6, Math.PI / 2]]) this.bloc(x, z, .85, .42, .78, a, { ...bois, bas: -.5, sorte: 'bureau' });
    for (const [x, z, a] of [[-11.3, -21, 0], [-2.6, -14.9, .1], [10.9, -29, 0], [-30.9, -20, 0], [-18.8, 6.9, .1], [30.9, -1, 0], [-10.8, 30.9, .2], [13, 13, 0]]) this.bloc(x, z, .42, .36, 1.35, a, { matiere: 'metal', bas: -.5, sorte: 'classeur' });
    // en haut : des murs bruts face à face, des gaines d'aération, des armoires électriques
    const b = { matiere: 'roche', bas: DALLE - .1, sorte: 'beton' }, g = { matiere: 'metal', bas: DALLE - .1, sorte: 'gaine' };
    for (const [x, z, lx, lz, y] of [[-14.4, -21, .3, 6, 8.4], [-10.6, -21, .3, 6, 8.4], [-3, 17.4, 7, .3, 8.4], [-3, 21.2, 7, .3, 8.4], [21.6, 6.4, .3, 4.6, 8], [25.2, 6.4, .3, 4.6, 8], [12, -27.6, .3, 4, 7.4], [-24, 27.8, .3, 3.6, 7.4]]) this.bloc(x, z, lx, lz, y, 0, b);
    for (const [x, z, lx, lz, y] of [[-20, -30.4, 9, .6, 5.9], [14.2, 1, .6, 9, 5.8], [-26.4, 7.4, .6, 7, 5.9], [12, 30.4, 14, .6, 5.8], [4, -14.6, 7, .6, 5.9], [29.4, -20, .6, 6, 5.9]]) this.bloc(x, z, lx, lz, y, 0, g);
    for (const [x, z] of [[-18.6, -9], [17.8, 14.6], [-30.8, 22], [25, -13.4], [-11, 12.6]]) this.bloc(x, z, .75, .5, 6.9, 0, { ...g, sorte: 'armoire' });
    // autour du Pilier : un palier, et des passerelles vers les quatre bords de la salle
    for (const k of [0, 1, 2, 3]) this.corniche(P, k, DALLE, 0, 2.45, .55, bois); this.corniche(P, 1, 2.3, 0, 1.4, .55, bois); this.corniche(P, 3, 2.3, 0, 1.4, .55, bois); this.pont(-8.1, 0, -2.3, 0, DALLE); this.pont(2.3, 0, 8.1, 0, DALLE); this.pont(0, 2.3, 0, 8.1, DALLE); this.pont(0, -12.1, 0, -2.3, DALLE);
    this.perchoir(P, 0, 2.5, 0); this.perchoir(P, 2, 7.1, 0); for (const [x, z, y] of [[-12.6, -25.8, 2.5], [-18, 3.4, 2.4], [-20.6, 22, 2.5], [-6, 23.4, 2.4], [16.7, 18, 2.5], [20.7, 2, 2.4], [27.3, -18, 2.6], [11.3, -22, 2.4], [-15, -21, 7], [-3, 22, 7], [26, 6.4, 6.9]]) this.etagere(x, z, y);
    for (const [x, z] of [[-5.4, -8.4], [5.4, 4.6], [21.6, -20], [-22, 1.4]]) this.corde(x, z, HAUT - .3, x, z);
    for (const [x, z] of [[-26, -26], [-14, -30.2], [-30, -10], [-26, 18], [0, 26], [30.2, 6], [30.2, -10.4], [5.4, -4.6], [0, -22]]) this.rebond(x, z, 1.1, .92);
  }
}

/** Le soir de la combe est dans rendu.js. Mêmes réglages ici, terrain par terrain. */
const MIDI = { azimut: -.75, hauteur: .92, zen: [.16, .40, .72], mil: [.42, .66, .84], hor: [.90, .86, .74], halo: [1, .86, .62], soleil: [1, .92, .76], force: 5.6, ciel: [.62, .74, .86], sol: [.52, .43, .28], amb: 1.9, brume: .0085, expo: .74, halo2: 2.0, fond: [.60, .56, .48], nuage: [1.10, 1.08, 1.02] };
const NUIT = { azimut: .9, hauteur: .78, zen: [.030, .055, .165], mil: [.10, .13, .34], hor: [.52, .30, .42], halo: [.36, .42, .62], soleil: [.58, .70, 1], force: 2.7, ciel: [.34, .42, .82], sol: [.36, .24, .24], amb: 2.5, brume: .0105, expo: 1.12, halo2: 1.15, fond: [.34, .34, .52], nuage: [.40, .34, .52], disque: .30 };
const AUBE = { azimut: 2.35, hauteur: .46, zen: [.24, .42, .56], mil: [.58, .66, .70], hor: [1.0, .74, .60], halo: [1, .62, .46], soleil: [1, .78, .62], force: 5.0, ciel: [.62, .72, .80], sol: [.44, .38, .34], amb: 2.1, brume: .0150, expo: .82, halo2: 1.8, fond: [.56, .58, .62], nuage: [1.15, .94, .86] };
/** Un plafonnier partout, aucun soleil : la lumière tombe droit, et la brume a la couleur des murs. */
const NEON = { azimut: 0, hauteur: 1.565, zen: [.30, .25, .11], mil: [.40, .33, .15], hor: [.52, .43, .20], halo: [0, 0, 0], soleil: [1, .95, .74], force: 1.5, ciel: [1, .95, .76], sol: [.80, .70, .42], amb: 2.2, brume: .018, expo: .98, halo2: 1.5, fond: [.62, .60, .56], nuage: [.4, .33, .15], disque: 0 };
export const CARTES = {
  combe: { nom: 'La combe', aide: 'Une forêt entre des falaises, pour grimper et se balancer.', Monde },
  carriere: { nom: 'La carrière', aide: 'De la pierre sciée et des murs face à face, pour rebondir de l’un à l’autre.', Monde: Carriere, ambiance: MIDI },
  toits: { nom: 'Les toits', aide: 'Des ruelles à la tombée de la nuit, des toits de zinc et un beffroi.', Monde: Toits, ambiance: NUIT },
  port: { nom: 'L’échouage', aide: 'Un port à marée basse : un caboteur sur le sable, des caisses empilées, une grue.', Monde: Port, ambiance: AUBE },
  backrooms: { nom: 'Les backrooms', aide: 'Des couloirs jaunes sous les néons. Cherche les trous du plafond : on court aussi au-dessus.', Monde: Backrooms, ambiance: NEON } };

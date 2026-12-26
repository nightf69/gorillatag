// Les autres gorilles : où ils vont, comment ils fuient, comment ils chassent. Ils suivent le réseau de points du monde.
import { borne, mel, vers, ecart, hasard } from './outils.js';

/** Vitesses au sol en mètres par seconde, et temps de réaction en secondes, par difficulté. rate : hésitations d'une souris en fuite. */
export const NIVEAUX = {
  facile: { chat: 4.1, souris: 3.7, reac: .75, rate: .16, moi: 3.0, bond: 1.05 },
  normal: { chat: 4.9, souris: 4.5, reac: .50, rate: .09, moi: 1.2, bond: 1.2 },
  difficile: { chat: 5.7, souris: 5.3, reac: .30, rate: .04, moi: 0, bond: 1.35 } };
export const NOMS = [['Mambo', '#2fb7a8'], ['Praline', '#e86a8a'], ['Gaston', '#5a78d6'], ['Zélie', '#e8c62f'], ['Tonton', '#c9cfd6'], ['Kiki', '#8f5bc9'], ['Baobab', '#6fb03a'], ['Poupette', '#d8483a']];
const G = 11.2;

export class Singe {
  constructor(monde, { nom, couleur, niveau = 'normal', graine = 1 }) { Object.assign(this, { monde, nom, couleur, N: NIVEAUX[niveau] }); this.r = hasard(graine * 97 + 5); this.forme = mel(.95, 1.05, this.r()); this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.chat = false; this.gel = 0; this.placer(monde.points[0]); }
  placer(q, cap = 0) { this.noeud = q; Object.assign(this.p, { x: q.x, y: q.y, z: q.z }); Object.assign(this.v, { x: 0, y: 0, z: 0 }); this.cap = cap; this.chemin = []; this.geste = null; this.direct = null; this.allure = 'pose'; this.tDecide = this.r() * .4; this.repos = 0; this.dist = 0; this.tBond = -9; this.t = 0; this.cible = null; this.joie = 0; this.support = q.o; }
  get vitesse() { return Math.hypot(this.v.x, this.v.z); }
  /** Point où se tient ce gorille sur le réseau ; en plein saut, celui où il arrive. */
  get ou() { return this.geste ? this.geste.l.b : this.noeud; }
  vmax(E) { const v = (this.chat ? this.N.chat : this.N.souris) * this.forme; return this.flane ? v * .55 : v * (E?.elan ?? 1); }

  /** E : { tous, chats, souris, mode, elan } ; chaque gorille a p (pieds), ou (point du réseau), chat, abri */
  pas(dt, E) {
    this.t += dt; if (this.gel > 0) { this.gel -= dt; this.allure = 'gel'; this.v.x = this.v.z = 0; if (!this.geste) return; }
    this.tDecide -= dt; if (this.tDecide <= 0 && !this.geste && E) { this.tDecide = this.N.reac * mel(.8, 1.3, this.r()); if (this.noeud.sorte === 'sol' && !this.direct) this.noeud = this.accrocher(); this.viser = null; this.chat ? this.chasser(E) : this.fuir(E); }
    if (this.geste) return this.voler(dt); if (this.repos > 0) { this.repos -= dt; this.arreter(dt); return; }
    if (this.direct) return this.foncer(dt, E); this.suivre(dt, E);
  }
  arreter(dt) { this.allure = 'pose'; const k = Math.exp(-dt * 7); this.v.x *= k; this.v.z *= k; }

  /** Oublie la proie et reprend le réseau là où il se trouve. */
  oublier() { if (this.direct) { this.direct = null; this.noeud = this.accrocher(); } this.chemin = []; this.cible = null; this.repos = 0; this.tDecide = 0; }

  // ------------------------------------------------------------------ décider
  /** Fait de la suite de liens qui mène à b le chemin à suivre. */
  route(T, b) { const l = []; let i = b.i; while (T.par[i]) { l.push(T.par[i]); i = T.par[i].a.i; if (l.length > 200) break; } this.chemin = l.reverse(); this.direct = null; }
  chasser(E) {
    const T = this.monde.temps(this.noeud, this.vmax(E)); let m = null, s = 1e9;
    for (const q of E.souris) { if (q.abri || q.gel > 0 || E.protege?.(q)) continue; const e = T.t[(q.pendu ? this.accrocher(q.p) : q.ou).i] + (q.humain ? this.N.moi : 0) + (q === this.cible ? -.9 : 0) - (q.pendu ? 1.5 : 0) + (E.pris?.get(q) || 0) * .8; if (e < s) { s = e; m = q; } } this.cible = m; this.flane = false;
    if (!m) { if (!this.chemin.length) this.flaner(T); return; } const d = Math.hypot(m.p.x - this.p.x, m.p.z - this.p.z), bas = this.noeud.sorte === 'sol' && (m.pendu || Math.abs(m.p.y - this.p.y) < 1.5); // agrippé à un mur, le joueur est attendu en bas
    if (bas && d < 8 && this.monde.degage(this.p, m.p, .45)) { this.direct = m; this.chemin = []; return; } this.route(T, m.pendu ? this.accrocher(m.p) : m.ou); if (!this.chemin.length && (d < 3 || bas || this.memeToit(m))) this.direct = m;
  }
  fuir(E) {
    const L = E.chats.filter(c => E.debut || !(c.gel > 1)); let pres = 99; for (const c of L) pres = Math.min(pres, Math.hypot(c.p.x - this.p.x, c.p.z - this.p.z, (c.p.y - this.p.y) * 1.5));
    if (!L.length || pres > 15) { this.flane = true; if (!this.chemin.length && this.repos <= 0) { if (this.r() < .45) { this.repos = mel(.8, 3, this.r()); this.joie = this.r() < .3 ? 1.4 : 0; } else this.flaner(this.monde.temps(this.noeud, 4)); } this.tDecide += .25; return; }
    if (this.abri && this.abri.charge > 1.2 && pres < 9) { this.chemin = []; this.arreter(.1); return; } // en sécurité sur un perchoir allumé
    this.flane = false; this.repos = 0; if (pres < 9 && this.r() < this.N.rate) { this.repos = mel(.35, .9, this.r()); this.chemin = []; return; }
    const moi = this.monde.temps(this.noeud, this.vmax(E)), C = L.sort((a, b) => Math.hypot(a.p.x - this.p.x, a.p.z - this.p.z) - Math.hypot(b.p.x - this.p.x, b.p.z - this.p.z)).slice(0, 3).map(c => this.monde.temps(c.ou, 5)); let m = null, s = -1e9;
    for (const q of this.monde.points) { if (q.sorte === 'champignon') continue; const a = moi.t[q.i]; if (a > 7) continue; let c = 1e9; for (const x of C) c = Math.min(c, x.t[q.i]); if (a > c - .15 && a > .3) continue; let n = Math.min(c, 9) - a * .55 + this.r() * .7 + (q.v.length > 4 ? .4 : -.3); if (E.mode === 'perche' && q.o?.perchoir && q.o.charge > 2.5) n += 3.2; if (n > s) { s = n; m = q; } }
    if (m && m !== this.noeud) this.route(moi, m); else if (!m) { this.chemin = []; const l = this.noeud.v.map(l => [l, Math.min(...C.map(x => x.t[l.b.i]))]).sort((a, b) => b[1] - a[1])[0]; if (l) this.chemin = [l[0]]; }
  }
  /** Sur le même bloc que lui : de là-haut, on court droit dessus. */
  memeToit(q) { const o = this.support; return o?.genre === 'bloc' && Math.abs(q.p.y - this.p.y) < 1 && (q.support === o || !!(o.dalles && q.support?.dalles) && this.monde.pave(this.p, q.p, o.y)); }
  flaner(T) { const P = this.monde.points; for (let i = 0; i < 12; i++) { const q = P[Math.floor(this.r() * P.length)]; if (q.sorte !== 'champignon' && T.t[q.i] < 9 && T.t[q.i] > 1.5) { this.flane = true; this.route(T, q); return; } } }

  // ------------------------------------------------------------------ bouger
  avancer(dt, x, z, vit) {
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz) || 1e-4, k = 1 - Math.exp(-dt * 9); this.v.x += (dx / d * vit - this.v.x) * k; this.v.z += (dz / d * vit - this.v.z) * k; this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; this.dist += Math.hypot(this.v.x, this.v.z) * dt; this.cap += ecart(this.cap, Math.atan2(this.v.x, -this.v.z)) * (1 - Math.exp(-dt * 10)); this.allure = 'course'; return d;
  }
  /** Les pieds suivent le sol ; au bord du vide, on tombe. */
  poserPieds(dt, y) { if (this.p.y - y > .9) { this.vc = (this.vc || 0) + 19 * dt; this.p.y = Math.max(y, this.p.y - this.vc * dt); } else { this.vc = 0; this.p.y = vers(this.p.y, y, 20, dt); } }
  suivre(dt, E) {
    const l = this.chemin[0]; if (!l) { this.arreter(dt); this.poserPieds(dt, this.monde.appui(this.p.x, this.p.z, this.p.y, .5).y); return; }
    if (l.allure !== 'course') { this.chemin.shift(); this.partir(l, E); return; }
    // au sol, on vise le point le plus loin qu'on atteint tout droit
    let b = l.b, n = 1; if (this.noeud.sorte === 'sol' && b.sorte === 'sol') { if (this.viser?.l === l) { b = this.viser.b; n = this.viser.n; } else { for (let i = 1; i < 4; i++) { const q = this.chemin[i]; if (!q || q.allure !== 'course' || q.b.sorte !== 'sol' || !this.monde.degage(this.p, q.b, .55)) break; b = q.b; n = i + 1; } this.viser = { l, b, n }; } }
    const d = this.avancer(dt, b.x, b.z, this.vmax(E) * (l.eau ? .6 : l.etroit ? .85 : 1)); const y = b.sorte === 'sol' && this.noeud.sorte === 'sol' ? this.monde.sol(this.p.x, this.p.z) : this.monde.appui(this.p.x, this.p.z, Math.max(this.p.y, b.y), .4).y; this.poserPieds(dt, y);
    if (d < (b.sorte === 'sol' ? .55 : .28)) { this.noeud = b; this.support = b.o; this.chemin.splice(0, n); this.viser = null; }
  }
  /** Course droit sur la proie, avec un peu d'avance, et un bond quand elle est à portée. */
  foncer(dt, E) {
    const q = this.direct, m = this.monde, dx = q.p.x - this.p.x, dz = q.p.z - this.p.z, d = Math.hypot(dx, dz), dy = q.p.y - this.p.y; if (q.chat || q.abri || (dy > 1.9 && !q.pendu) || d > 11 || this.support?.genre === 'bloc' && dy < -1.2) { this.direct = null; this.tDecide = 0; this.noeud = this.accrocher(); return; }
    if (q.pendu && dy > 1.9 && d < .55) { this.arreter(dt); this.poserPieds(dt, m.appui(this.p.x, this.p.z, this.p.y, .5).y); return; }
    const a = borne(d / 9, 0, .5); this.avancer(dt, q.p.x + (q.v?.x || 0) * a, q.p.z + (q.v?.z || 0) * a, this.vmax(E)); const c = { x: this.p.x, y: this.p.y + .45, z: this.p.z }; m.repousser(c, .38); this.p.x = c.x; this.p.z = c.z; this.poserPieds(dt, m.appui(this.p.x, this.p.z, this.p.y, .5).y);
    if (d < 2.5 && d > 1.1 && dy < 2.2 && this.t - this.tBond > 1.9) { this.tBond = this.t; const n = 1.25; this.geste = { type: 'bond', t: 0, T: .42, a: { ...this.p }, l: { b: this.accrocher() }, b: { x: this.p.x + dx / d * Math.min(d + .4, 2.4) * n * .8, z: this.p.z + dz / d * Math.min(d + .4, 2.4) * n * .8 }, h: .45 + borne(dy, 0, .9) }; const e = { x: this.geste.b.x, y: this.p.y + .45, z: this.geste.b.z }; m.repousser(e, .4); this.geste.b.x = e.x; this.geste.b.z = e.z; this.geste.b.y = m.appui(e.x, e.z, this.p.y, .5).y; this.geste.l.b = this.accrocher(this.geste.b); }
  }
  /** Le point du sol le plus proche, pour reprendre le réseau. */
  accrocher(p = this.p) { const o = p === this.p && this.support, haut = o?.genre === 'bloc' && Math.abs(p.y - o.y) < .6 && o.pts?.length; let m = null, s = 1e9; for (const q of haut ? o.pts : this.monde.sols) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < s) { s = d; m = q; } } return m; }
  partir(l, E) {
    const v = this.vmax(E); this.geste = { type: l.allure, l, t: 0, T: this.monde.duree(l, v), a: { ...this.p }, b: { x: l.b.x, y: l.b.y, z: l.b.z }, bond: l.bond }; const g = this.geste; if (l.bond && this.noeud.o) { this.noeud.o.t = this.t; this.noeud.o.rebond = true; }
    if (g.type === 'saut') { const dy = g.b.y - g.a.y; g.h = Math.max(.3, dy > 0 ? dy * .35 + .45 : .45); }
    else if (l.t.mur) g.capT = Math.atan2(-l.t.nx, l.t.nz);
    else { const t = l.t, a = Math.atan2(g.b.z - t.z, g.b.x - t.x), R = t.r + .50; g.x = t.x + Math.cos(a) * R; g.z = t.z + Math.sin(a) * R; g.a0 = Math.atan2(g.a.z - t.z, g.a.x - t.x); g.a1 = a; g.R = R; g.capT = Math.atan2(-Math.cos(a), Math.sin(a)); }
  }
  voler(dt) {
    const g = this.geste, p = this.p, x0 = p.x, y0 = p.y, z0 = p.z; g.t += dt; const u = borne(g.t / g.T); this.allure = g.type === 'grimpe' ? 'grimpe' : 'saut'; this.phase = u;
    if (g.type !== 'grimpe') { p.x = mel(g.a.x, g.b.x, u); p.z = mel(g.a.z, g.b.z, u); p.y = mel(g.a.y, g.b.y, g.b.y < g.a.y - 1 ? u * u : u) + 4 * g.h * u * (1 - u); /* une longue chute accélère */ this.dist += Math.hypot(p.x - x0, p.z - z0); }
    else if (g.l.t.mur) { // au pied du mur, tout droit, puis par-dessus le bord
      const t = g.l.t, k = Math.min(.25, .3 / g.T), j = 1 - Math.min(.25, .28 / g.T); if (u < k) { const q = u / k; p.x = mel(g.a.x, t.x, q); p.z = mel(g.a.z, t.z, q); p.y = g.a.y + .3 * q; } else if (u < j) { p.x = t.x; p.z = t.z; p.y = mel(g.a.y + .3, g.b.y + .1, (u - k) / (j - k)); this.dist += Math.abs(p.y - y0); } else { const q = (u - j) / (1 - j); p.x = mel(t.x, g.b.x, q); p.z = mel(t.z, g.b.z, q); p.y = g.b.y + .1 + .25 * 4 * q * (1 - q) - .1 * q; } }
    else { // s'approcher, monter le long du tronc, passer sur la prise
      const k = Math.min(.25, .3 / g.T), j = 1 - Math.min(.25, .28 / g.T), da = ecart(g.a0, g.a1); if (u < k) { const q = u / k, R = mel(Math.hypot(g.a.x - g.l.t.x, g.a.z - g.l.t.z), g.R, q); p.x = g.l.t.x + Math.cos(g.a0) * R; p.z = g.l.t.z + Math.sin(g.a0) * R; p.y = g.a.y + .3 * q; } else if (u < j) { const q = (u - k) / (j - k), a = g.a0 + da * Math.min(1, q * 1.15); p.x = g.l.t.x + Math.cos(a) * g.R; p.z = g.l.t.z + Math.sin(a) * g.R; p.y = mel(g.a.y + .3, g.b.y + .1, q); g.capT = Math.atan2(-Math.cos(a), Math.sin(a)); this.dist += Math.abs(p.y - y0); } else { const q = (u - j) / (1 - j); p.x = mel(g.x, g.b.x, q); p.z = mel(g.z, g.b.z, q); p.y = g.b.y + .1 + .25 * 4 * q * (1 - q) - .1 * q; } }
    this.v.x = (p.x - x0) / dt; this.v.y = (p.y - y0) / dt; this.v.z = (p.z - z0) / dt; const but = g.type === 'grimpe' && u < .92 ? g.capT : Math.hypot(this.v.x, this.v.z) > .3 ? Math.atan2(this.v.x, -this.v.z) : this.cap; this.cap += ecart(this.cap, but) * (1 - Math.exp(-dt * 12));
    if (u >= 1) { this.noeud = g.l.b; this.support = g.l.b.o; this.geste = null; this.v.y = 0; if (g.type === 'bond') { this.direct = this.cible && !this.cible.chat ? this.cible : null; } }
  }
}

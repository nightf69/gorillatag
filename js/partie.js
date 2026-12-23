// Les trois jeux : la contagion, le chat perché, la balade aux bananes. Des règles et des chronos, aucune image.
import { borne, hasard, dist2 } from './outils.js';
import { Singe, NOMS, NIVEAUX } from './bande.js';
import { YEUX } from './monde.js';

export const DUREE = 150, TETE = 5, CHARGE = 5, REPOS = 8, BANANES = 24;
const VIE = 4;                                  // secondes sans pouvoir être repris par celui qu'on vient de toucher

/** Le joueur, vu par les autres gorilles. */
class Moi {
  constructor(j) { Object.assign(this, { j, moi: true, nom: 'Toi', p: { x: 0, y: 0, z: 0 }, v: j.v, chat: false, abri: null, tOu: 0, ou: null }); }
  get gel() { return this.j.gel; } set gel(x) { this.j.gel = x; } get cap() { return this.j.cap; }
  /** Agrippé à un mur ou en l'air, là où personne ne marche. */
  get pendu() { return !this.j.sol && this.j.hauteurSol > 1.2; }
  suivre(dt) { const { j } = this; this.p.x = j.p.x; this.p.y = j.p.y - YEUX; this.p.z = j.p.z; this.tOu -= dt; if (this.tOu <= 0 || !this.ou) { this.tOu = .12; this.ou = j.monde.proche(j.p, this.p.y); } }
}

export class Partie {
  /** mode : 'contagion', 'perche' ou 'balade'. role : 'souris' ou 'chat', pour la contagion. */
  constructor({ monde, joueur, mode = 'contagion', role = 'souris', niveau = 'normal', graine = 1, autres = 6 }) {
    Object.assign(this, { monde, j: joueur, mode, role, niveau, r: hasard(graine * 13 + 5), t: 0, ev: [], fini: false, duree: DUREE, resultat: null, compte: mode === 'balade' ? 0 : TETE, dernierBip: 99, touches: 0, tMoi: 0 }); this.N = NIVEAUX[niveau];
    this.moi = new Moi(joueur); const noms = [...NOMS].sort(() => this.r() - .5).slice(0, mode === 'balade' ? Math.min(autres, 5) : autres);
    this.singes = noms.map(([nom, couleur], i) => new Singe(monde, { nom, couleur, niveau, graine: graine + i * 7 })); this.tous = [this.moi, ...this.singes]; for (const q of this.tous) Object.assign(q, { chat: false, tenu: null, tChat: 0, prises: 0, sauf: null, tSauf: -9 }); this.tCalme = 0;
    for (const o of monde.perchoirs) Object.assign(o, { charge: mode === 'perche' ? CHARGE : 0, allume: mode === 'perche', tVide: 0, occupe: false }); this.bananes = [];
    this.placer(); if (mode === 'balade') this.semer(); this.premier = null; if (mode !== 'balade') { const c = this.premier = mode === 'contagion' && role === 'chat' ? this.moi : this.singes[0]; c.chat = true; c.gel = TETE; c.tenu = 0; }
    this.moi.suivre(0);
  }
  get chats() { return this.tous.filter(q => q.chat); } get souris() { return this.tous.filter(q => !q.chat); }
  get reste() { return Math.max(0, this.duree - this.t); }
  dire(t, plus) { this.ev.push({ t, ...plus }); }

  /** Le chat compte au pied du Vieux, les souris attendent autour. */
  placer() {
    const { monde, r } = this, vieux = monde.arbres[0], centre = this.mode === 'contagion' && this.role === 'chat', pris = [], vers = (q, p) => Math.atan2(p.x - q.x, -(p.z - q.z));
    const S = monde.sols.filter(q => !monde.mouille(q.x, q.z)).map(q => ({ q, d: dist2(q, vieux), a: Math.atan2(q.z - vieux.z, q.x - vieux.x) }));
    // toutes les places entre d0 et d1 du Vieux, autour de l'angle a0 ; on ouvre l'angle s'il n'y en a pas, et on garde la plus éloignée des autres
    const place = (d0, d1, a0, large, ecart) => { for (let k = 0; k < 12; k++) { let m = null, s = -1; for (const { q, d, a } of S) { if (d < d0 - k * .5 || d > d1 + k * .5 || Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) > large + k * .3) continue; const l = Math.min(ecart, ...pris.map(p => dist2(p, q))), e = l + r() * 1.5; if (l >= Math.min(ecart, 2.5) && e > s) { s = e; m = q; } } if (m) { pris.push(m); return m; } } return monde.sols[0]; };
    // le joueur regarde toujours vers le Vieux, avec du champ devant lui ; le chat compte de l'autre côté du tronc
    const m = centre ? place(4.2, 7, 1.2, .5, 0) : place(12, 15.5, 1.35, .5, 0); this.j.placer(m.x, m.z, vers(m, vieux)); this.depart = { x: m.x, z: m.z, cap: vers(m, vieux) };
    this.singes.forEach((s, i) => { const chat = i === 0 && !centre && this.mode !== 'balade', q = chat ? place(4.2, 7.5, 1.35 + Math.PI, 1, 0) : place(9, 18, 1.35 + (i % 2 ? 1 : -1) * 1.1, 1.5, 6); s.placer(q, vers(q, i ? this.j.p : vieux)); });
  }
  /** Vingt-quatre bananes, du sol jusqu'aux passerelles, toujours au-dessus d'un endroit où l'on peut se tenir. */
  semer() {
    const { monde, r } = this, l = [], P = monde.points, prendre = (n, test, ecart = 6.5) => { let k = 0; for (let i = 0; i < 900 && k < n; i++) { const q = P[Math.floor(r() * P.length)]; if (!test(q) || l.some(b => dist2(b, q) < ecart)) continue; l.push({ x: q.x, y: q.y + (q.sorte === 'champignon' ? 2.6 : .95), z: q.z, haut: q.sorte !== 'sol' }); k++; } };
    prendre(4, q => q.o?.perchoir, 8); prendre(4, q => q.o?.pont, 6); prendre(5, q => q.o?.genre === 'branche' && !q.o.couche && q.y - q.o.t.y < 4.4); prendre(3, q => q.o?.roche || q.o?.genre === 'rocher'); prendre(3, q => q.sorte === 'champignon'); prendre(BANANES - l.length, q => q.sorte === 'sol' && !monde.mouille(q.x, q.z) && dist2(q, this.j.p) > 5, 5); this.bananes = l.map((b, i) => ({ ...b, i, prise: false, t: 0 })); this.cueillies = 0;
  }

  // ------------------------------------------------------------------ un pas de jeu
  /** E : les mains du joueur, voir joueur.js */
  pas(dt, E) {
    const { j, moi } = this; j.pas(dt, E); moi.suivre(dt); if (this.fini) { for (const s of this.singes) s.pas(dt, null); return; }
    if (this.compte > 0) { this.compte -= dt; const n = Math.ceil(this.compte); if (n !== this.dernierBip && n < TETE) { this.dernierBip = n; this.dire('bip', { n }); } if (this.compte <= 0) this.dire('partez'); } else this.t += dt;
    this.abriter(dt); const chats = this.chats, souris = this.souris, pris = new Map(); for (const s of this.singes) if (s.chat && s.cible) pris.set(s.cible, (pris.get(s.cible) || 0) + 1);
    const seul = chats.length === 1 && chats[0].moi; for (const s of this.singes) { if (this.fini) break; const moins = s.chat && s.cible ? new Map(pris).set(s.cible, pris.get(s.cible) - 1) : pris; const lasses = 1 - .2 * borne((this.t - this.tCalme - 25) / 50), loin = s.chat && s.cible ? Math.hypot(s.cible.p.x - s.p.x, s.cible.p.z - s.p.z) : 0; s.pas(dt, { tous: this.tous, chats: this.mode === 'balade' ? VIDE : chats, souris, mode: this.mode, pris: moins, elan: s.chat ? loin > 14 ? 1.12 : 1 : lasses * (seul ? .95 : 1), protege: q => q.sauf === s && this.t - q.tSauf < VIE, debut: this.compte > 0 }); }
    if (this.mode === 'balade') return this.cueillir(dt);
    if (this.compte <= 0) { for (const c of chats) { c.tChat += dt; if (c.gel <= 0) this.toucher(c); } if (this.t >= this.duree) this.finir(); }
  }
  /** Une lanterne allumée protège cinq secondes, puis elle s'éteint le temps qu'on s'en aille. */
  abriter(dt) {
    if (this.mode !== 'perche') return; const P = this.monde.perchoirs; for (const o of P) o.occupe = false;
    for (const q of this.tous) { const o = q.moi ? this.j.support : q.geste ? null : q.support, sur = o?.perchoir && Math.abs(q.p.y - o.y) < .5; q.abri = null; if (!sur || q.chat) continue; o.occupe = true; if (o.allume) q.abri = o; if (q.moi && q.surP !== o) { q.surP = o; if (o.allume) this.dire('perche', { o }); } } if (!this.moi.abri && !this.j.support?.perchoir) this.moi.surP = null;
    for (const o of P) { if (o.allume && o.occupe) { o.charge -= dt; if (o.charge <= 0) { o.charge = 0; o.allume = false; o.tVide = 0; this.dire('eteint', { o, moi: this.moi.abri === o }); } } else if (o.allume) o.charge = Math.min(CHARGE, o.charge + dt * .7); else { o.tVide = o.occupe ? 0 : o.tVide + dt; if (o.tVide > REPOS) { o.allume = true; o.charge = CHARGE; this.dire('allume', { o }); } } }
  }
  /** Vrai si c peut attraper s à cet instant. */
  atteint(c, s) {
    const dx = s.p.x - c.p.x, dy = s.p.y - c.p.y, dz = s.p.z - c.p.z, h = Math.hypot(dx, dz); if (h > 2.6 || Math.abs(dy) > 2.2) return false;
    if (!c.moi) return h < 1.08 && Math.abs(dy) < 1.15; if (h < 1.12 && Math.abs(dy) < 1.05) return true;
    for (const m of this.j.mains) { const y = borne(m.w.y, s.p.y + .15, s.p.y + 1.05); if (Math.hypot(m.w.x - s.p.x, m.w.y - y, m.w.z - s.p.z) < .85) return true; } return false;
  }
  toucher(c) {
    for (const s of this.tous) {
      if (s.chat || s.abri || s === c || (s.sauf === c && this.t - s.tSauf < VIE) || !this.atteint(c, s)) continue; c.prises++; this.tCalme = this.t; if (c.moi) this.touches++; s.tenu = this.t; s.chat = true; s.gel = 2.2; if (!s.moi) s.oublier();
      if (this.mode === 'perche') { c.chat = false; c.sauf = s; c.tSauf = this.t; if (!c.moi) c.oublier(); } else if (!c.moi) c.oublier();
      this.dire('touche', { par: c, qui: s, reste: this.souris.length }); if (this.mode === 'contagion' && !this.souris.length) this.finir(); return;
    }
  }
  cueillir(dt) {
    const { j } = this; for (const b of this.bananes) { if (b.prise) { b.t += dt; continue; } const d = Math.hypot(b.x - j.p.x, b.y - (j.p.y - .3), b.z - j.p.z); if (d > 2.4) continue; if (d < 1.05 || j.mains.some(m => Math.hypot(m.w.x - b.x, m.w.y - b.y, m.w.z - b.z) < .62)) { b.prise = true; this.cueillies++; this.dire('banane', { b, n: this.cueillies }); if (this.cueillies === this.bananes.length) return this.finir(); } }
  }
  /** Qui a gagné, dans quel ordre. */
  finir() {
    this.fini = true; const R = this.resultat = { mode: this.mode, t: Math.min(this.t, DUREE) }; if (this.mode === 'balade') { R.t = this.t; this.dire('fin'); return; }
    if (this.mode === 'contagion') { const l = this.tous.map(q => ({ q, tenu: q.chat ? q.tenu : DUREE, tient: !q.chat })).sort((a, b) => b.tenu - a.tenu || (b.q.moi ? 1 : 0) - (a.q.moi ? 1 : 0)); R.ordre = l; R.libres = this.souris.length; R.rang = 1 + l.filter(x => x.tenu > (this.moi.chat ? this.moi.tenu : DUREE)).length; R.gagne = this.role === 'chat' ? !R.libres : !this.moi.chat || R.rang === 1; }
    else { const l = this.tous.map(q => ({ q, tenu: q.tChat })).sort((a, b) => a.tenu - b.tenu || (b.q.moi ? 1 : 0) - (a.q.moi ? 1 : 0)); R.ordre = l; R.rang = 1 + l.filter(x => x.tenu < this.moi.tChat).length; R.gagne = R.rang === 1; }
    for (const s of this.singes) { s.oublier(); s.joie = this.mode === 'contagion' ? (R.libres ? !s.chat : s.chat) ? 9 : 0 : s === R.ordre[0].q ? 9 : 0; } this.dire('fin');
  }
  /** Le gorille qui compte le plus pour le joueur : le chat le plus proche, ou la souris la plus proche s'il est chat. */
  proche() { const l = this.moi.chat ? this.souris : this.chats; let m = null, s = 1e9; for (const q of l) { if (q.moi) continue; const d = Math.hypot(q.p.x - this.moi.p.x, (q.p.y - this.moi.p.y) * 1.3, q.p.z - this.moi.p.z); if (d < s) { s = d; m = q; } } return m && { q: m, d: s }; }
}
const VIDE = [];

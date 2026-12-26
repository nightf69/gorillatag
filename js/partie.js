// Les trois jeux : la contagion, le chat perché, la balade aux bananes. Des règles et des chronos, aucune image.
//   Partie : celle qui décide. Seul, c'est la tienne ; à plusieurs, c'est celle de l'hôte.
//   Reflet : la même partie, vue depuis le PC d'un invité. Il joue son gorille et suit ce que l'hôte annonce.
import { borne, hasard, dist2 } from './outils.js';
import { Singe, NOMS, NIVEAUX } from './bande.js';
import { Ami } from './ami.js';
import { YEUX } from './monde.js';

export const DUREE = 150, TETE = 5, CHARGE = 5, REPOS = 8, BANANES = 24;
const VIE = 4;                                  // secondes sans pouvoir être repris par celui qu'on vient de toucher

/** Le joueur, vu par les autres gorilles. */
class Moi {
  constructor(j, plus) { Object.assign(this, { j, moi: true, humain: true, nom: 'Toi', p: { x: 0, y: 0, z: 0 }, v: j.v, chat: false, abri: null, tOu: 0, ou: null, dist: 0 }, plus); }
  get support() { return this.j.support; } oublier() { }
  get gel() { return this.j.gel; } set gel(x) { this.j.gel = x; } get cap() { return this.j.cap; }
  /** Agrippé à un mur ou en l'air, là où personne ne marche. */
  get pendu() { return !this.j.sol && this.j.hauteurSol > 1.2; }
  suivre(dt) { const { j } = this; this.p.x = j.p.x; this.p.y = j.p.y - YEUX; this.p.z = j.p.z; this.dist += Math.hypot(j.v.x, j.accroche ? j.v.y : 0, j.v.z) * dt; this.tOu -= dt; if (this.tOu <= 0 || !this.ou) { this.tOu = .12; this.ou = j.monde.proche(j.p, this.p.y); } }
}

/** Ce que la partie de l'hôte et son reflet ont en commun. */
class Jeu {
  /** equipe, à plusieurs : { moi: { id, couleur }, autres: [{ id, nom, couleur, humain }], premier: l'id du chat }. Les id vont de 0 à 7, un par gorille. */
  installer(joueur, singes, equipe) {
    this.multi = !!equipe; this.moi = new Moi(joueur, equipe && { id: equipe.moi.id, couleur: equipe.moi.couleur }); this.singes = singes; this.tous = [this.moi, ...singes]; for (const q of this.tous) Object.assign(q, { chat: false, tenu: null, tChat: 0, prises: 0, sauf: null, tSauf: -9, panier: 0 }); this.tCalme = 0; this.bananes = []; this.cueillies = 0; this.premier = null;
    for (const o of this.monde.perchoirs) Object.assign(o, { charge: this.mode === 'perche' ? CHARGE : 0, allume: this.mode === 'perche', tVide: 0, occupe: false });
  }
  designer(c) { this.premier = c; c.chat = true; c.gel = TETE; c.tenu = 0; }
  get chats() { return this.tous.filter(q => q.chat); } get souris() { return this.tous.filter(q => !q.chat); }
  get reste() { return Math.max(0, this.duree - this.t); }
  dire(t, plus) { this.ev.push({ t, ...plus }); }
  qui(id) { return this.tous.find(q => q.id === id) || null; }

  decompter(dt) { if (this.compte > 0) { this.compte -= dt; const n = Math.ceil(this.compte); if (n !== this.dernierBip && n < TETE) { this.dernierBip = n; this.dire('bip', { n }); } if (this.compte <= 0) this.dire('partez'); } else this.t += dt; }
  /** Qui se tient sur un perchoir, et qui la lanterne protège. */
  poser() {
    if (this.mode !== 'perche') return; for (const o of this.monde.perchoirs) o.occupe = false;
    for (const q of this.tous) { const o = q.geste && !q.humain ? null : q.support, sur = o?.perchoir && Math.abs(q.p.y - o.y) < .5; q.abri = null; if (!sur || q.chat) continue; o.occupe = true; if (o.allume) q.abri = o; if (q.moi && q.surP !== o) { q.surP = o; if (o.allume) this.dire('perche', { o }); } } if (!this.moi.abri && !this.j.support?.perchoir) this.moi.surP = null;
  }
  /** Vrai si c peut attraper s à cet instant. */
  atteint(c, s) {
    const dx = s.p.x - c.p.x, dy = s.p.y - c.p.y, dz = s.p.z - c.p.z, h = Math.hypot(dx, dz); if (h > 2.6 || Math.abs(dy) > 2.2) return false;
    if (!c.moi) return h < 1.08 && Math.abs(dy) < 1.15; if (h < 1.12 && Math.abs(dy) < 1.05) return true;
    for (const m of this.j.mains) { const y = borne(m.w.y, s.p.y + .15, s.p.y + 1.05); if (Math.hypot(m.w.x - s.p.x, m.w.y - y, m.w.z - s.p.z) < .85) return true; } return false;
  }
  /** Vrai si c a le droit de prendre s : ni perché à l'abri, ni celui qui vient de lui passer le rôle. */
  prenable(c, s) { return !s.chat && !s.abri && s !== c && !(s.sauf === c && this.t - s.tSauf < VIE); }
  prendre(c, s) {
    c.prises++; this.tCalme = this.t; if (c.moi) this.touches++; s.tenu = this.t; s.chat = true; s.gel = 2.2; s.oublier(); c.oublier(); if (this.mode === 'perche') { c.chat = false; c.sauf = s; c.tSauf = this.t; }
    this.dire('touche', { par: c, qui: s, reste: this.souris.length });
  }
  /** La banane à portée du joueur, s'il y en a une. */
  aPortee() { const { j } = this; return this.bananes.find(b => { if (b.prise) return false; const d = Math.hypot(b.x - j.p.x, b.y - (j.p.y - .3), b.z - j.p.z); return d < 2.4 && (d < 1.05 || j.mains.some(m => Math.hypot(m.w.x - b.x, m.w.y - b.y, m.w.z - b.z) < .62)); }); }
  cueillie(b, q) { b.prise = true; this.cueillies++; q.panier++; this.dire('banane', { b, n: this.cueillies, par: q }); }

  /** Ce que le joueur assis ici retient du classement : son rang, et s'il a gagné. */
  conclure(R) {
    this.fini = true; this.resultat = R; if (R.mode === 'balade' && !this.multi) return this.dire('fin'); const l = R.ordre, a = l.find(x => x.q.moi), croit = R.mode === 'perche'; R.rang = a ? 1 + l.filter(x => croit ? x.tenu < a.tenu : x.tenu > a.tenu).length : 0;
    R.gagne = R.mode === 'contagion' ? this.role === 'chat' ? !R.libres : !!a?.tient || R.rang === 1 : R.rang === 1; for (const s of this.singes) { s.oublier(); s.joie = R.mode === 'contagion' ? (R.libres ? !s.chat : s.chat) ? 9 : 0 : s === l[0].q ? 9 : 0; } this.dire('fin');
  }
  /** Le gorille qui compte le plus pour le joueur : le chat le plus proche, ou la souris la plus proche s'il est chat. */
  proche() { const l = this.moi.chat ? this.souris : this.chats; let m = null, s = 1e9; for (const q of l) { if (q.moi) continue; const d = Math.hypot(q.p.x - this.moi.p.x, (q.p.y - this.moi.p.y) * 1.3, q.p.z - this.moi.p.z); if (d < s) { s = d; m = q; } } return m && { q: m, d: s }; }
}

export class Partie extends Jeu {
  /** mode : 'contagion', 'perche' ou 'balade'. role : 'souris' ou 'chat', pour la contagion. equipe : voir installer. */
  constructor({ monde, joueur, mode = 'contagion', role = 'souris', niveau = 'normal', graine = 1, autres = 6, equipe = null }) {
    super(); Object.assign(this, { monde, j: joueur, mode, role: equipe ? equipe.premier === equipe.moi.id ? 'chat' : 'souris' : role, niveau, r: hasard(graine * 13 + 5), t: 0, ev: [], fini: false, duree: DUREE, resultat: null, compte: mode === 'balade' && !equipe ? 0 : TETE, dernierBip: 99, touches: 0, tMoi: 0 }); this.N = NIVEAUX[niveau];
    // à plusieurs, le premier chat passe en tête de liste : placer() le met au pied du Vieux
    const l = equipe ? [...equipe.autres].sort((a, b) => (b.id === equipe.premier) - (a.id === equipe.premier)) : [...NOMS].sort(() => this.r() - .5).slice(0, mode === 'balade' ? Math.min(autres, 5) : autres).map(([nom, couleur]) => ({ nom, couleur }));
    this.installer(joueur, l.map((e, i) => e.humain ? new Ami(monde, e) : Object.assign(new Singe(monde, { ...e, niveau, graine: graine + i * 7 }), { id: e.id })), equipe);
    this.placer(); if (mode === 'balade') this.semer(); else this.designer(this.auCentre ? this.moi : this.singes[0]);
    this.moi.suivre(0);
  }
  /** Le joueur est le chat qui compte au pied du Vieux. */
  get auCentre() { return this.role === 'chat' && (this.mode === 'contagion' || this.multi && this.mode === 'perche'); }

  /** Le chat compte au pied du Vieux, les souris attendent autour. */
  placer() {
    const { monde, r } = this, vieux = monde.centre, centre = this.auCentre, pris = [], vers = (q, p) => Math.atan2(p.x - q.x, -(p.z - q.z));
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
    prendre(4, q => q.o?.perchoir, 8); prendre(4, q => q.o?.pont, 6); prendre(5, q => q.o?.genre === 'branche' ? !q.o.couche && q.y - q.o.t.y < 4.4 : q.o?.genre === 'bloc'); prendre(3, q => q.o?.roche || q.o?.genre === 'rocher'); prendre(3, q => q.sorte === 'champignon'); prendre(BANANES - l.length, q => q.sorte === 'sol' && !monde.mouille(q.x, q.z) && dist2(q, this.j.p) > 5, 5); this.bananes = l.map((b, i) => ({ ...b, i, prise: false, t: 0 })); this.cueillies = 0;
  }

  // ------------------------------------------------------------------ un pas de jeu
  /** E : les mains du joueur, voir joueur.js */
  pas(dt, E) {
    const { j, moi } = this; j.pas(dt, E); moi.suivre(dt); if (this.fini) { for (const s of this.singes) s.pas(dt, null); return; }
    this.decompter(dt); this.abriter(dt); const chats = this.chats, souris = this.souris, pris = new Map(); for (const s of this.singes) if (s.chat && s.cible) pris.set(s.cible, (pris.get(s.cible) || 0) + 1);
    const seul = chats.length === 1 && chats[0].humain; for (const s of this.singes) { if (this.fini) break; const moins = s.chat && s.cible ? new Map(pris).set(s.cible, pris.get(s.cible) - 1) : pris; const lasses = 1 - .2 * borne((this.t - this.tCalme - 25) / 50), loin = s.chat && s.cible ? Math.hypot(s.cible.p.x - s.p.x, s.cible.p.z - s.p.z) : 0; s.pas(dt, { tous: this.tous, chats: this.mode === 'balade' ? VIDE : chats, souris, mode: this.mode, pris: moins, elan: s.chat ? loin > 14 ? 1.12 : 1 : lasses * (seul ? .95 : 1), protege: q => q.sauf === s && this.t - q.tSauf < VIE, debut: this.compte > 0 }); }
    if (this.mode === 'balade') return this.cueillir(dt);
    if (this.compte <= 0) { for (const c of chats) { c.tChat += dt; if (c.gel <= 0 && !c.distant) this.toucher(c); } if (this.t >= this.duree) this.finir(); }
  }
  /** Une lanterne allumée protège cinq secondes, puis elle s'éteint le temps qu'on s'en aille. */
  abriter(dt) {
    if (this.mode !== 'perche') return; this.poser();
    for (const o of this.monde.perchoirs) { if (o.allume && o.occupe) { o.charge -= dt; if (o.charge <= 0) { o.charge = 0; o.allume = false; o.tVide = 0; this.dire('eteint', { o, moi: this.moi.abri === o }); } } else if (o.allume) o.charge = Math.min(CHARGE, o.charge + dt * .7); else { o.tVide = o.occupe ? 0 : o.tVide + dt; if (o.tVide > REPOS) { o.allume = true; o.charge = CHARGE; this.dire('allume', { o }); } } }
  }
  toucher(c) { for (const s of this.tous) if (this.prenable(c, s) && this.atteint(c, s)) return this.valider(c, s); }
  valider(c, s) { this.prendre(c, s); if (this.mode === 'contagion' && !this.souris.length) this.finir(); }
  cueillir(dt) { for (const b of this.bananes) if (b.prise) b.t += dt; if (this.compte > 0) return; const b = this.aPortee(); if (b) this.ramasser(b, this.moi); }
  ramasser(b, q) { this.cueillie(b, q); if (this.cueillies === this.bananes.length) this.finir(); }
  /** Qui a gagné, dans quel ordre. */
  finir() {
    const R = { mode: this.mode, t: this.mode === 'balade' ? this.t : Math.min(this.t, DUREE) }, moi = (a, b) => (b.q.moi ? 1 : 0) - (a.q.moi ? 1 : 0);
    if (this.mode === 'balade') R.ordre = this.multi && this.tous.map(q => ({ q, tenu: q.panier })).sort((a, b) => b.tenu - a.tenu || moi(a, b));
    else if (this.mode === 'contagion') { R.ordre = this.tous.map(q => ({ q, tenu: q.chat ? q.tenu : DUREE, tient: !q.chat })).sort((a, b) => b.tenu - a.tenu || moi(a, b)); R.libres = this.souris.length; }
    else R.ordre = this.tous.map(q => ({ q, tenu: q.tChat })).sort((a, b) => a.tenu - b.tenu || moi(a, b)); this.conclure(R);
  }

  // ------------------------------------------------------------------ à plusieurs, chez l'hôte
  /** Un invité dit avoir touché quelqu'un. Il voit les autres avec un temps de retard : on lui laisse de la marge. */
  reclamer(c, s) { if (this.fini || this.compte > 0 || this.mode === 'balade' || !c?.chat || c.gel > 0 || !s || !this.prenable(c, s)) return; if (Math.hypot(s.p.x - c.p.x, s.p.z - c.p.z) < 5 && Math.abs(s.p.y - c.p.y) < 4) this.valider(c, s); }
  /** Un invité dit avoir cueilli une banane. */
  reclamerBanane(q, i) { const b = this.bananes[i]; if (this.fini || this.compte > 0 || !q || !b || b.prise || Math.hypot(b.x - q.p.x, b.y - q.p.y - .55, b.z - q.p.z) > 5) return; this.ramasser(b, q); }
  /** Un joueur s'en va. L'ordinateur reprend son gorille là où il est, ou bien le gorille disparaît. */
  quitter(id, remplacer) {
    const a = this.singes.find(q => q.id === id && q.distant); if (!a) return; const i = this.singes.indexOf(a), parti = a.nom;
    if (remplacer) { const [nom] = NOMS[id], s = new Singe(this.monde, { nom, couleur: a.couleur, niveau: this.niveau, graine: id + 40 }); s.placer(this.monde.proche(a.p), a.cap); for (const k of ['id', 'chat', 'tenu', 'tChat', 'prises', 'sauf', 'tSauf', 'panier']) s[k] = a[k]; s.gel = Math.max(a.gel, .8); this.singes[i] = s; if (this.premier === a) this.premier = s; this.dire('remplace', { qui: s, parti }); } else { this.singes.splice(i, 1); this.dire('retire', { id, parti }); }
    this.tous = [this.moi, ...this.singes]; for (const q of this.tous) { if (q.sauf === a) q.sauf = null; if (q.cible === a || q.direct === a) q.oublier(); } if (this.fini || remplacer || this.mode === 'balade') return;
    if (this.tous.length > 1 && !this.chats.length) { const l = this.souris, c = l[Math.floor(this.r() * l.length)]; c.chat = true; c.gel = Math.max(2.2, this.compte); c.tenu = this.t; c.oublier(); if (this.compte > 0) this.premier = c; this.dire('chat', { qui: c }); } if (this.mode === 'contagion' && !this.souris.length) this.finir();
  }
}

/** La partie de l'hôte, chez un invité. */
export class Reflet extends Jeu {
  /** depart : ce que l'hôte envoie au lancement, voir multi.js. */
  constructor({ monde, joueur, depart, id, couleurs }) {
    super(); Object.assign(this, { monde, j: joueur, mode: depart.mode, role: depart.premier === id ? 'chat' : 'souris', niveau: depart.niveau, t: 0, ev: [], fini: false, duree: DUREE, resultat: null, compte: TETE, dernierBip: 99, touches: 0, tDit: new Map(), demandes: [] });
    const moi = depart.equipe.find(e => e.id === id), autres = depart.equipe.filter(e => e.id !== id), place = q => ({ x: +q.x || 0, y: +q.y || 0, z: +q.z || 0 }); this.installer(joueur, autres.map(e => { const a = new Ami(monde, { ...e, couleur: couleurs[e.id] }); a.placer(place(e), +e.cap || 0); return a; }), { moi: { id, couleur: couleurs[id] } });
    joueur.placer(place(moi).x, place(moi).z, +moi.cap || 0); this.bananes = (depart.bananes || []).map(([x, y, z], i) => ({ x, y, z, i, prise: false, t: 0 })); const c = this.qui(depart.premier); if (c && this.mode !== 'balade') this.designer(c); this.moi.suivre(0);
  }
  /** Un geste réclamé n'est redit à l'hôte qu'au bout d'un dixième de seconde. */
  demander(cle, m) { const t = performance.now(); if (t - (this.tDit.get(cle) ?? -1e9) < 120) return; this.tDit.set(cle, t); this.demandes.push(m); }
  pas(dt, E) {
    const { j, moi } = this; j.pas(dt, E); moi.suivre(dt); for (const s of this.singes) { s.pas(dt); s.cible = this.qui(s.idCible); } if (this.fini) return; this.decompter(dt); this.poser();
    if (this.mode === 'balade') { for (const b of this.bananes) if (b.prise) b.t += dt; const b = this.compte > 0 ? null : this.aPortee(); if (b) this.demander('b' + b.i, { k: 'banane', i: b.i }); return; }
    if (this.compte > 0) return; for (const c of this.chats) c.tChat += dt; if (moi.chat && moi.gel <= 0) for (const s of this.singes) if (this.prenable(moi, s) && this.atteint(moi, s)) { this.demander('t' + s.id, { k: 'touche', qui: s.id }); break; }
  }
  /** L'horloge et les lanternes de l'hôte. */
  caler(jeu) { if (this.compte > 0 && jeu.compte > 0) this.compte += (jeu.compte - this.compte) * .1; else if (jeu.compte <= 0 && this.compte <= 0) this.t += Math.abs(jeu.t - this.t) > 1 ? jeu.t - this.t : (jeu.t - this.t) * .1; if (this.mode === 'perche') this.monde.perchoirs.forEach((o, i) => { if (o.allume) o.charge = jeu.charges[i] ?? o.charge; }); }
  /** Ce que l'hôte annonce. */
  apprendre(e) {
    const q = this.qui(e.qui), par = this.qui(e.par), o = this.monde.perchoirs[e.o]; switch (e.t) {
      case 'touche': if (q && par) this.prendre(par, q); break;
      case 'banane': { const b = this.bananes[e.i]; if (b && par && !b.prise) this.cueillie(b, par); break; }
      case 'eteint': if (o) { const moi = this.moi.abri === o; o.allume = false; o.charge = 0; this.dire('eteint', { o, moi }); } break;
      case 'allume': if (o) { o.allume = true; o.charge = CHARGE; this.dire('allume', { o }); } break;
      case 'chat': if (q) { q.chat = true; q.gel = Math.max(2.2, this.compte); q.tenu = this.t; if (this.compte > 0) this.premier = q; this.dire('chat', { qui: q }); } break;
      case 'remplace': if (q?.distant) { q.changer(e.nom); this.dire('remplace', { qui: q, parti: e.parti }); } break;
      case 'retire': this.singes = this.singes.filter(s => s.id !== e.id); this.tous = [this.moi, ...this.singes]; this.dire('retire', { id: e.id, parti: e.parti }); break;
      case 'fin': { const R = { mode: this.mode, t: e.temps, libres: e.libres, ordre: e.ordre.map(x => ({ q: this.qui(x.id), tenu: x.tenu, tient: x.tient })).filter(x => x.q) }; if (R.ordre.length) this.conclure(R); break; }
    }
  }
}
const VIDE = [];

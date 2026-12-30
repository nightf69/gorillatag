// Le corps du joueur : une tête, deux bras, et rien d'autre pour avancer. Tout mouvement vient d'une main qui pousse ou qui tire.
//   Au sol, une main qui descend frappe et te lance dans la direction du regard. Les deux ensemble : un grand saut.
//   Une main levée près d'une prise s'y accroche. Elle te hisse en descendant, elle lâche quand elle remonte.
//   Contre un mur ou un tronc, les deux mains tirées ensemble d'un coup sec t'éjectent. En l'air, une main rabattue contre la paroi suffit.
import { borne, mel, doux, vers, ecart } from './outils.js';
import { YEUX } from './monde.js';

export const BRAS = 1.12;                       // longueur du bras dans le jeu, en mètres
const G = 11.2, EPAULE = .16, LARGE = .25, VMAX = 8.6;
const TENIR = 7;                                // secondes de prise avant que les mains glissent ; se poser les repose
const EFFORT = .07, PORTEE = .98;               // ce que coûte une éjection aux mains (sur 1), et distance du corps au mur pour s'y éjecter sans l'avoir saisi
const FRAPPE = 1.15, PLEINE = 5.4;              // vitesse de la main, en longueurs de bras par seconde : coup le plus mou, coup à fond

/** Une paroi debout, d'où l'on peut s'éjecter : tronc, mur, rocher, falaise. */
const paroi = q => !!q && Math.hypot(q.nx, q.nz) > .6 && !['branche', 'plancher', 'liane', 'champignon'].includes(q.o?.genre);

const DROITE = { lacet: 0, tangage: 0, roulis: 0 }; // la tête, par rapport au corps

export class Joueur {
  constructor(monde) { this.monde = monde; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.ev = []; this.mains = [0, 1].map(i => ({ i, cote: i ? 1 : -1, o: { x: 0, y: -1, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, etat: 'libre', q: null, repos: 0, armee: false, tF: -9, tT: -9, ferme: 0 })); this.placer(0, 10, 0); }
  placer(x, z, cap, y = null) {
    Object.assign(this.p, { x, z, y: (y ?? this.monde.sol(x, z)) + YEUX }); Object.assign(this.v, { x: 0, y: 0, z: 0 }); this.cap = cap; this.tangage = 0; this.tete = DROITE; this.yVue = this.p.y; this.sol = true; this.support = null; this.t = 0; this.tAir = 0; this.tLache = -9; this.lente = 0; this.gel = 0; this.parcouru = 0; this.hautMax = 0; this.sautMax = 0; this.y0 = this.p.y; this.ev.length = 0; this.liane = null; this.penche = 0; this.force = 1; this.epuise = this.sansPrise = false; this.fuite = null; this.demi = null; this.tHisse = -9; this.vise = null; this.hauteurSol = 0; this.ejections = 0;
    for (const m of this.mains) { m.etat = 'libre'; m.q = null; m.armee = false; m.repos = 0; }
  }
  get f() { return { x: Math.sin(this.cap), z: -Math.cos(this.cap) }; }
  get accroche() { return this.mains.some(m => m.etat === 'prise'); }
  get pieds() { return this.p.y - YEUX; }
  /** Tenu par un mur dont le bord est encore loin : rien à enjamber, on ne peut que monter ou s'éjecter. */
  get auMur() { return this.mains.some(m => m.etat === 'prise' && paroi(m.q) && (m.q.haut === null || m.q.haut + YEUX - this.p.y > 1.7)); }
  get vitesse() { return Math.hypot(this.v.x, this.v.z); }
  dire(t, plus) { this.ev.push({ t, ...plus }); }

  /** Un pas de calcul. E : { mains: [{x,y,z}, {x,y,z}] en longueurs de bras depuis l'épaule, vire: -1..1, lacet, tangage, tete : { lacet, tangage, roulis } ajoutés au regard sans changer la course, dir : direction de la poussée par rapport au regard, mou : les mains se posent sans frapper, prend : faux tant que rien ne doit s'accrocher (clavier) } */
  pas(dt, E) {
    this.t += dt; const { p, v, monde } = this; if (this.gel > 0) this.gel -= dt; const fige = this.gel > 0; this.mou = E.mou; this.tete = E.tete || DROITE; this.coup = E.coup; const passe = this.t - this.tHisse < .55; this.serrees = E.prend === true && !passe; this.ouvertes = E.prend === false || E.prend && passe; // en passant un bord, clic tenu, on ne se raccroche pas au rebord
    if (E.souris) this.demi = null;
    this.cap += (Math.sign(E.vire || 0) * Math.abs(E.vire || 0) ** 1.25 * 2.5 + 0) * dt + (E.lacet || 0); this.penche = vers(this.penche, E.vire || 0, 7, dt);
    if (this.demi !== null) { const e = ecart(this.cap, this.demi); this.cap += borne(e * 9, -7.5, 7.5) * dt; if (Math.abs(e) < .04) this.demi = null; } // après une éjection, le regard suit le vol
    const s = Math.sin(this.cap), c = Math.cos(this.cap), f = { x: s, z: -c }, r = { x: c, z: s }, a = this.cap + (E.dir || 0); this.pf = { x: Math.sin(a), z: -Math.cos(a) }; this.pr = { x: Math.cos(a), z: Math.sin(a) };
    // les mains suivent celles du joueur, avec un amortissement qui gomme les saccades de la caméra
    for (const m of this.mains) { const b = E.mains[m.i]; for (const k of ['x', 'y', 'z']) { const a = 1500 * (b[k] - m.o[k]) - 76 * m.v[k]; m.v[k] += a * dt; m.o[k] += m.v[k] * dt; } this.situer(m, f, r); }
    if (!fige) for (const m of this.mains) this.main(m, dt, f, r);
    if (this.accroche) { this.force = Math.max(0, this.force - dt / TENIR); if (!this.force) { this.epuise = true; for (const m of this.mains) if (m.etat === 'prise') this.lacher(m); this.v.y = Math.min(this.v.y, 0); this.tLache = -9; this.dire('glisse'); } } else if (this.sol) { this.force = Math.min(1, this.force + dt / 1.4); if (this.force > .35) this.epuise = false; }
    const tenues = this.mains.filter(m => m.etat === 'prise'); this.liane = tenues.find(m => m.q.o?.genre === 'liane') || null;
    if (this.liane) this.balancer(dt, f, tenues); else if (tenues.length) this.tenir(dt, tenues, f); else this.voler(dt, f);
    // chocs, puis ce qui porte
    const c0 = { x: p.x, y: p.y - .38, z: p.z }, n = monde.repousser(c0, .42); if (n) { p.x = c0.x; p.z = c0.z; const vn = v.x * n.x + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.z -= n.z * vn; if (vn < -3.4 && !tenues.length) this.dire('choc', { force: borne(-vn / 8) }); } this.mur = { ...n, t: this.t }; }
    if (v.y > 0 && monde.blocs?.length && p.y + .25 > monde.plafond(p.x, p.z, p.y)) { p.y -= v.y * dt; v.y = 0; }
    this.porter(dt, tenues.length > 0);
    const h = Math.hypot(v.x, v.z); if (h > VMAX) { v.x *= VMAX / h; v.z *= VMAX / h; } this.parcouru += h * dt; this.hautMax = Math.max(this.hautMax, this.pieds - monde.sol(p.x, p.z));
    this.yVue = Math.abs(p.y - this.yVue) > 2 ? p.y : vers(this.yVue, p.y, this.sol ? 17 : 30, dt); this.regard(dt, E, tenues);
  }
  /** Place la main dans le monde. */
  situer(m, f, r) { const { p } = this, o = m.o, x = LARGE * m.cote + o.x * BRAS, z = (o.z + (o.y > 0 ? .30 * doux(0, .5, o.y) : 0)) * BRAS; m.w.x = p.x + r.x * x + f.x * z; m.w.y = p.y - EPAULE + o.y * BRAS; m.w.z = p.z + r.z * x + f.z * z; }

  main(m, dt, f, r) {
    const { monde, p } = this, o = m.o, vite = -m.v.y; if (m.repos > 0) m.repos -= dt;
    if (m.etat === 'prise') {
      if (this.ouvertes) { this.lacher(m); return; }
      if (!m.pose) { m.y0 = m.bas = o.y; if (m.v.y < .5) m.pose = true; else if (m.q.o?.genre !== 'branche') m.q = monde.prise(m.w, .62, p) || m.q; return; } // elle montait encore : la prise glisse avec elle
      if (vite > 1.4) m.tT = this.t; m.bas = Math.min(m.bas, o.y); m.pic = Math.max(m.pic, vite); const course = m.y0 - o.y;
      if (o.y > m.bas + .07 && m.v.y > .45) { this.lacher(m); return; }                              // la main remonte : elle lâche
      if (course > .22 && m.pic > 2.3 && vite < m.pic * .55) { this.lancer(m, f); return; }            // un coup sec se termine : il te lance
      if (m.q.haut !== null && course > .12 && vite > .7 && m.q.haut + YEUX - p.y < 1.15) { this.lancer(m, f); return; } // le bord est là : on passe dessus
      return;
    }
    const d = monde.appui(m.w.x, m.w.z, this.pieds, .35);
    // en l'air, une main rabattue contre une paroi la repousse. Au clavier, seul le geste fait exprès compte.
    if (this.coup !== false && !this.sol && !this.epuise && !this.sansPrise && !this.accroche && this.tAir > .10 && this.hauteurSol > .55 && vite > 2.6 && this.t - (this.fuite?.t ?? -9) > .24) { const q = this.murPres(); if (q) { const a = this.mains[1 - m.i], e = borne((vite - 2) / 4); this.ejecter(q, f, -a.v.y > 2 ? e : e * .6); return; } }
    if (!this.coup && !this.ouvertes && !this.epuise && !this.sansPrise && m.repos <= 0 && o.y > -.06 && (m.v.y < 1.2 || (this.tAir > .1 && !this.accroche && o.y > .1))) {
      // la caméra ne donne pas la profondeur : le bras levé attrape ce qui se trouve tout le long, et un peu devant
      const F = this.fuite, bon = q => q && !(F && this.t - F.t < .5 && F.o === q.o && F.nx * q.nx + F.nz * q.nz > .5) ? q : null; // le mur qu'on vient de quitter ne nous rattrape pas
      const q = bon(monde.prise(m.w, .60, p)) || bon(monde.prise({ x: m.w.x + f.x * .42, y: m.w.y, z: m.w.z + f.z * .42 }, .55, p)) || (o.y > .35 ? bon(monde.prise({ x: m.w.x + f.x * .15, y: m.w.y - .55, z: m.w.z + f.z * .15 }, .55, p)) : null) || (this.serrees && (this.accroche || this.tAir > .10) ? bon(this.murPres(PORTEE, m.w.y)) : null); // clic tenu en l'air : le mur d'à côté compte aussi, même dans le dos
      if (q && !(q.haut !== null && this.pieds > q.haut - .3) && q.y > d.y + .7) { m.etat = 'prise'; m.q = q; m.y0 = m.bas = o.y; m.pic = 0; m.pose = m.v.y < .5; m.tP = this.t; m.tT = -9; this.sol = false; this.dire('prise', { main: m.i, matiere: q.matiere }); return; }
    }
    // la main compte comme posée un peu avant de l'être : cela rattrape le retard de la caméra, et les coups donnés juste au-dessus du sol
    m.elan = m.v.y > .3 ? 0 : Math.max(m.elan || 0, vite); const surface = d.y, touche = m.w.y < surface + .05 + borne(vite * .085, 0, .38);
    if (m.etat === 'appui') { if (m.w.y > surface + .14 && m.v.y > 0) { m.etat = 'libre'; m.armee = true; m.tLibre = this.t; } else if (vite > .5) this.pousser(m, vite, dt, this.pf, this.pr, d); }
    else if (touche) { m.etat = 'appui'; m.pic = 0; m.lance = false; if (m.armee && !this.mou && m.elan > FRAPPE && vite > .35) { m.tF = this.t; m.valable = true; this.dire('frappe', { main: m.i, force: borne((m.elan - FRAPPE) / (PLEINE - FRAPPE)), matiere: d.matiere, x: m.w.x, y: surface, z: m.w.z }); this.pousser(m, m.elan, dt, this.pf, this.pr, d); } else m.valable = false; }
    else if (m.w.y > surface + .14) m.armee = true;
  }
  /** Une main qui descend sur le sol : le corps part à l'opposé. */
  pousser(m, vite, dt, f, r, d) {
    if (!m.valable || this.t - m.tF > .24) return; const { v } = this, a = this.mains[1 - m.i], deux = a.etat === 'appui' && a.valable && Math.abs(a.tF - m.tF) < .15; m.pic = Math.max(m.pic, vite);
    const e = borne((Math.max(m.pic, deux ? a.pic : 0) - FRAPPE) / (PLEINE - FRAPPE)), eau = d.matiere === 'eau' ? .62 : 1, F = (deux ? mel(2.2, 5.2, e) : mel(2.7, 6.9, e)) * eau, U = this.t - m.tF > .13 ? 0 : (deux ? mel(3.6, 6.5, e) : mel(.7, 1.7, e)) * eau;
    const av = v.x * f.x + v.z * f.z, la = v.x * r.x + v.z * r.z, k = 1 - Math.exp(-dt * 45), gain = Math.max(0, F - av) * k, large = m.o.x * m.cote, cote = large > .42 ? -m.cote * (large - .42) * 7 : 0, l2 = (cote - la) * (1 - Math.exp(-dt * (cote ? 30 : 9)));
    v.x += f.x * gain + r.x * l2; v.z += f.z * gain + r.z * l2; if (v.y < U) { v.y = U; if (deux && !m.lance) { m.lance = a.lance = true; this.dire('saut', { force: e }); } } this.sol = false;
  }
  lacher(m) { m.etat = 'libre'; m.repos = .10; m.tLibre = this.t; m.armee = false; if (!this.accroche) { this.tLache = this.t; this.v.y = Math.max(this.v.y, 0); if (m.q.o?.genre === 'liane') { this.v.x *= 1.12; this.v.z *= 1.12; this.v.y += 1.6; } } }
  /** La paroi la plus proche du corps, de quelque côté qu'elle soit. */
  murPres(max = PORTEE, y = this.p.y - .3) {
    const { p, monde } = this; let m = null, s = max; for (let i = 0; i < 8; i++) { const a = this.cap + i * .7854, q = monde.prise({ x: p.x + Math.sin(a) * .5, y, z: p.z - Math.cos(a) * .5 }, .55, p); if (!paroi(q) || (q.haut !== null && q.haut < this.pieds + .5)) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < s) { s = d; m = q; } } return m;
  }
  /** Les mains repoussent la paroi q. Le regard rebondit dessus comme une balle ; dos au mur ou de côté, on part où l'on regarde. e : force du coup, de 0 à 1. */
  ejecter(q, f, e) {
    const { v } = this, l = Math.hypot(q.nx, q.nz), nx = q.nx / l, nz = q.nz / l, fn = f.x * nx + f.z * nz; let dx = f.x - 2 * Math.min(0, fn) * nx, dz = f.z - 2 * Math.min(0, fn) * nz; const k = Math.max(0, .6 - dx * nx - dz * nz); dx += nx * k; dz += nz * k; const d = Math.hypot(dx, dz), F = mel(5.2, 7.8, e); // toujours assez loin du mur pour ne pas le racler
    v.x = dx / d * F; v.z = dz / d * F; v.y = borne(v.y * .35, 0, .8) + mel(4.3, 5.9, e); this.sol = false; this.tAir = 0; this.tLache = -9; this.force = Math.max(0, this.force - EFFORT); this.fuite = { o: q.o, nx, nz, t: this.t }; this.ejections++; this.demi = Math.atan2(dx, -dz);
    for (const a of this.mains) { a.etat = 'libre'; a.repos = .10; a.armee = false; a.tLibre = this.t; } if (!this.force) { this.epuise = true; this.dire('glisse'); }
    this.dire('ejecte', { force: e, matiere: q.matiere, x: q.x, y: q.y, z: q.z });
  }
  /** Fin d'une traction : par-dessus le bord, loin du mur, ou plus haut le long du tronc. */
  lancer(m, f) {
    const b = this.mains[1 - m.i], deux = b.etat === 'prise' && b.pic > 1.8 && this.t - b.tT < .14; const { v, p } = this, q = m.q, e = borne((m.pic - 1) / 4.6), manque = q.haut === null ? 9 : q.haut + YEUX + .20 - p.y; for (const a of this.mains) if (a.etat === 'prise') { a.etat = 'libre'; a.repos = .12; a.armee = false; a.tLibre = this.t; } this.tLache = -9;
    if (q.o?.genre === 'liane') { v.x = v.x * 1.15 + f.x * 2.2; v.z = v.z * 1.15 + f.z * 2.2; v.y = Math.max(v.y, 0) + 2.6; this.dire('envol', { force: .7 }); return; }
    if (manque < mel(1.3, 2.5, e)) { // assez haut : on se hisse sur le dessus
      let tx, tz; if (q.o?.genre === 'branche') { tx = q.x; tz = q.z; } else { tx = q.x - q.nx * .75; tz = q.z - q.nz * .75; } const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1; v.y = Math.sqrt(2 * G * Math.max(.12, manque)) + .25; const T = v.y / G + .18, s = Math.min(3.6, d / T); v.x = dx / d * s; v.z = dz / d * s; this.tHisse = this.t; this.vise = { x: tx, z: tz, y: q.haut }; this.dire('hisse', { matiere: q.matiere }); return; }
    const face = -(f.x * q.nx + f.z * q.nz); if (paroi(q) && (deux || face < .35)) return this.ejecter(q, f, deux ? Math.max(.35, e) : e * .7); if (Math.hypot(q.nx, q.nz) > .5 && face < .35) { const F = mel(4.2, 6.9, e); v.x = f.x * F + q.nx * 1.0; v.z = f.z * F + q.nz * 1.0; v.y = mel(3.2, 4.8, e); this.dire('envol', { force: e }); return; }
    v.y = Math.min(6.2, m.pic * BRAS * .95); if (q.ny < -.3 || q.o?.genre === 'branche') { v.x += f.x * mel(1.5, 3.6, e); v.z += f.z * mel(1.5, 3.6, e); } else { v.x = -q.nx * .8; v.z = -q.nz * .8; }
  }
  /** Accroché à un tronc, une branche ou la roche : le corps monte quand les mains descendent. */
  tenir(dt, L, f) {
    const { v, p } = this; let tire = 0, x = 0, z = 0, bas = 9; for (const m of L) { const w = -m.v.y; if (w > tire) tire = w; const q = m.q, debout = Math.hypot(q.nx, q.nz) > .5 && q.o?.genre !== 'branche'; x += (debout ? q.x + q.nx * .72 : q.x - f.x * .22) / L.length; z += (debout ? q.z + q.nz * .72 : q.z - f.z * .22) / L.length; bas = Math.min(bas, q.y + .95 - p.y); }
    const but = bas > 0 ? Math.min(6.2, tire * BRAS * 1.12) : Math.min(0, bas * 6), pend = Math.max(...L.map(m => m.q.y)) + EPAULE - BRAS * .98 - p.y; v.y = vers(v.y, pend > 0 ? Math.max(but, pend * 7) : but, 34, dt); let dx = (x - p.x) * 7, dz = (z - p.z) * 7; const d = Math.hypot(dx, dz); if (d > 4) { dx *= 4 / d; dz *= 4 / d; } v.x = vers(v.x, dx, 14, dt); v.z = vers(v.z, dz, 14, dt); p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; this.tAir = 0; this.y0 = p.y;
  }
  /** Suspendu à une liane : un pendule, qu'on allonge ou raccourcit à la force des bras. */
  balancer(dt, f, L) {
    const { v, p } = this, m = this.liane, o = m.q.o, piv = { x: o.x, y: o.y, z: o.z }; this.corde ??= 0; if (this.lianeT !== o || this.t - (this.tCorde ?? -9) > .1) { this.corde = Math.hypot(p.x - piv.x, p.y - piv.y, p.z - piv.z); this.lianeT = o; } this.tCorde = this.t; let tire = 0; for (const a of L) tire = Math.max(tire, -a.v.y);
    const court = o.y - o.bas - .05; if (this.corde > court) this.corde = Math.max(court, this.corde - dt * 3); this.corde = Math.max(1.6, this.corde - Math.max(0, tire - .4) * BRAS * .8 * dt); const el = tire > 1 ? tire * .9 : 0; v.x += f.x * el * dt * 3; v.z += f.z * el * dt * 3; v.y -= G * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    let dx = p.x - piv.x, dy = p.y - piv.y, dz = p.z - piv.z; const d = Math.hypot(dx, dy, dz) || 1; if (d > this.corde) { dx /= d; dy /= d; dz /= d; p.x = piv.x + dx * this.corde; p.y = piv.y + dy * this.corde; p.z = piv.z + dz * this.corde; const vn = v.x * dx + v.y * dy + v.z * dz; if (vn > 0) { v.x -= dx * vn; v.y -= dy * vn; v.z -= dz * vn; } } const am = Math.exp(-dt * .10); v.x *= am; v.y *= am; v.z *= am; const ym = p.y + .55, k = Math.max(.15, (o.y - ym) / (o.y - o.bas)); o.dx = (p.x + f.x * .3 - o.x) / k; o.dz = (p.z + f.z * .3 - o.z) / k; o.tenue = this.t; for (const a of L) { a.q.x = p.x + f.x * .3; a.q.z = p.z + f.z * .3; a.q.y = ym + (a.i ? .12 : -.12); } this.tAir = 0; this.y0 = p.y;
  }
  voler(dt, f) {
    const { v, p } = this, doucement = this.t - this.tLache < .28 && v.y <= .1 ? .28 : 1; if (!this.sol) { v.y -= G * doucement * dt; this.tAir += dt; } p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    // hissé : le bord a pu arrêter l'élan, on bascule dessus dès que les pieds le dépassent
    const b = this.vise; if (b) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (this.sol || d < .12 || this.t - this.tHisse > 1) this.vise = null; else if (this.pieds > b.y - .05) { v.x = vers(v.x, dx / d * 2.6, 12, dt); v.z = vers(v.z, dz / d * 2.6, 12, dt); } }
    if (!this.sol) { const h = Math.hypot(v.x, v.z), av = v.x * f.x + v.z * f.z; if (h > .5 && av > 0 && this.demi === null) { const k = 1 - Math.exp(-dt * 1.6); v.x += (f.x * h - v.x) * k; v.z += (f.z * h - v.z) * k; } } // en l'air, on suit un peu son regard
  }
  /** Le sol, les branches et les planchers portent par-dessus ; on les traverse en montant. */
  porter(dt, tenu) {
    const { v, p, monde } = this, avant = this.piedsAvant ?? this.pieds, a = monde.appui(p.x, p.z, Math.max(this.pieds, Math.min(avant, this.pieds + .6)), .22), h = this.pieds - a.y; this.piedsAvant = this.pieds; this.matiere = a.matiere; this.dessus = a.o; this.hauteurSol = h;
    if (v.y > .05 && h > -.05) { this.sol = false; return; }
    if (h > (this.sol ? .16 : .015)) { this.sol = false; return; }
    if (tenu && h > -.02) return;
    if (a.o?.genre === 'champignon') { v.y = 8.5; p.y = a.y + YEUX + .01; this.sol = false; a.o.t = this.t; a.o.rebond = true; this.y0 = p.y; this.dire('rebond', { o: a.o }); return; }
    if (!this.sol) { const chute = -v.y; if (chute > 1.6) this.dire(a.matiere === 'eau' ? 'plouf' : 'atterri', { force: borne((chute - 1.6) / 9), matiere: a.matiere }); this.sautMax = Math.max(this.sautMax, this.tAir); this.tAir = 0; }
    this.sol = true; this.support = a.o; v.y = 0; p.y = h < 0 ? vers(p.y, a.y + YEUX, 26, dt) : vers(p.y, a.y + YEUX, 18, dt); if (h < -.5) p.y = a.y + YEUX - .5; this.y0 = p.y;
    const posees = this.mains.filter(m => m.etat === 'appui' && Math.abs(m.v.y) < .7).length, fr = (a.matiere === 'eau' ? 3.2 : 0) + [1.0, 1.7, 4.6][posees], k = Math.exp(-dt * fr); v.x *= k; v.z *= k;
  }
  /** Le regard se lève quand on grimpe et se baisse quand on tombe ; à la souris, c'est le joueur qui choisit. */
  regard(dt, E, tenues) {
    if (E.souris) { this.tangage = borne(this.tangage + (E.tangage || 0), -1.35, 1.35); return; } const hautes = this.mains.filter(m => m.o.y > .25).length, vide = this.sol ? doux(.8, 3, this.pieds - this.monde.sol(this.p.x + this.f.x * 2.6, this.p.z + this.f.z * 2.6)) : 0; let but = -.05 - vide * .17; if (this.liane) but = .02; else if (tenues.length) but = .46; else if (hautes === 2) but = .26; else if (!this.sol && this.v.y < -3) but = -.05 - borne((-this.v.y - 3) / 6) * .38; this.tangage = vers(this.tangage, but, 3.2, dt);
  }
}
/** Écart entre le regard et un point, en radians : négatif à gauche. */
export const versCap = (j, x, z) => ecart(j.cap, Math.atan2(x - j.p.x, -(z - j.p.z)));

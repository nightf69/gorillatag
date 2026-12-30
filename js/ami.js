// Un gorille mené depuis un autre PC : par la personne assise là-bas, ou par l'ordinateur de l'hôte. Il a la même forme qu'un Singe, sans rien décider.
import { doux, hasard } from './outils.js';
import { Fil, RIEN, pasDe } from './etat.js';
import { YEUX } from './monde.js';

export class Ami {
  constructor(monde, { id, nom, couleur, humain = true }) { Object.assign(this, { monde, id, nom, couleur, humain, distant: true, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, chat: false, gel: 0, joie: 0, dist: 0, phase: 0, allure: 'pose', support: null, abri: null, liane: null, mains: null, pendu: false, tangage: 0, cible: null, idCible: RIEN, tOu: 0, ou: null, fil: new Fil(), frais: null }); this.r = hasard(id * 97 + 5); this.placer(monde.points[0]); }
  placer(q, cap = 0) { Object.assign(this.p, { x: q.x, y: q.y, z: q.z }); this.cap = cap; this.v.x = this.v.y = this.v.z = 0; this.allure = 'pose'; this.ou = null; this.tOu = 0; this.distLue = null; }
  /** L'ordinateur de l'hôte prend la suite d'un joueur parti : son horloge n'est plus la même. */
  changer(nom) { this.nom = nom; this.humain = false; this.mains = null; this.liane = null; this.fil = new Fil(); this.distLue = null; }
  oublier() { }
  get geste() { return this.allure === 'saut' || this.allure === 'grimpe'; }
  get vitesse() { return Math.hypot(this.v.x, this.v.z); }
  recevoir(e, ici) { if (this.fil.recevoir(e, ici)) this.frais = e.brut; }
  pas(dt) {
    if (this.gel > 0) this.gel -= dt; const e = this.fil.lire(performance.now() / 1000), { p, v, monde } = this;
    if (e) {
      p.x = e.x; p.y = e.y; p.z = e.z; v.x = e.vx; v.y = e.vy; v.z = e.vz; this.cap = e.cap; this.tangage = e.tangage; this.phase = e.phase; this.pendu = e.pendu; this.mains = this.humain ? e.mains : null; this.idCible = e.cible; this.allure = e.allure; this.liane = monde.lianes[e.liane] || null; this.support = e.appui > 1 ? monde.perchoirs[e.appui - 2] || AUTRE : e.appui ? AUTRE : null;
      if (this.distLue !== null) this.dist += Math.max(0, pasDe(this.distLue, e.dist)); this.distLue = e.dist; if (e.joie && !this.humain) this.joie = Math.max(this.joie, .2);
      // la liane suit celui qui s'y balance
      if (this.liane) { const o = this.liane, y = p.y + YEUX + .55, k = Math.max(.15, (o.y - y) / (o.y - o.bas)); o.dx = (p.x + Math.sin(this.cap) * .3 - o.x) / k; o.dz = (p.z - Math.cos(this.cap) * .3 - o.z) / k; }
    }
    if (this.gel > 0) this.allure = 'gel'; this.tOu -= dt; if (this.tOu <= 0 || !this.ou) { this.tOu = .12; this.ou = monde.proche(p, p.y); }
  }
}
const AUTRE = { genre: 'autre' }, appui = o => !o ? 0 : o.perchoir ? 2 + o.n : 1, horloge = () => Math.round(performance.now());

/** L'état du joueur assis ici. Ses mains partent telles que les autres doivent les voir : libres autour du corps, ou posées sur la prise. */
export function decrireMoi(moi) {
  const j = moi.j, c = Math.cos(j.cap), s = Math.sin(j.cap), pieds = j.pieds, liane = j.liane ? j.monde.lianes.indexOf(j.liane.q.o) : -1;
  const mains = j.mains.map(m => { const { o, q } = m; if (m.etat === 'prise' && q) { const dx = q.x - j.p.x, dz = q.z - j.p.z; return [dx * c + dz * s, (q.o?.genre === 'branche' ? q.haut : q.y) - pieds - .12, dx * s - dz * c]; } return [m.cote * .30 + o.x * .85, Math.max(0, .72 + o.y * .72), .08 + (o.z + (o.y > 0 ? .30 * doux(0, .5, o.y) : 0)) * .80]; });
  return { id: moi.id, ms: horloge(), x: j.p.x, y: pieds, z: j.p.z, vx: j.v.x, vy: j.v.y, vz: j.v.z, cap: j.cap, tangage: j.tangage + j.tete.tangage, dist: moi.dist, allure: j.gel > 0 ? 'gel' : j.accroche ? 'grimpe' : !j.sol && j.hauteurSol > .25 ? 'saut' : j.vitesse > .5 ? 'course' : 'pose', pendu: moi.pendu, joie: false, appui: appui(j.support), phase: j.sol ? 0 : Math.min(1, .5 - j.v.y / 12), cible: RIEN, liane: liane < 0 ? RIEN : liane, mains };
}
/** L'état d'un gorille de l'ordinateur. */
export const decrireSinge = s => ({ id: s.id, ms: horloge(), x: s.p.x, y: s.p.y, z: s.p.z, vx: s.v.x, vy: s.v.y, vz: s.v.z, cap: s.cap, tangage: 0, dist: s.dist, allure: s.allure, pendu: false, joie: s.joie > 0, appui: appui(s.geste ? null : s.support), phase: s.phase || 0, cible: s.cible?.id ?? RIEN, liane: RIEN, mains: null });

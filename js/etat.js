// Ce que chaque PC dit d'un gorille, trente fois par seconde : trente octets. Et de quoi rejouer ces états sans à-coup chez les autres.
import { borne, mel, ecart } from './outils.js';

export const ALLURES = ['pose', 'course', 'saut', 'grimpe', 'gel'], TAILLE = 30, RIEN = 255;
const MAGIE = 71, TOUR = 65536 / 50, i8 = x => Math.round(borne(x, -127, 127)), i16 = x => Math.round(borne(x, -32767, 32767)), droit = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Un état : { id, ms, x, y, z, vx, vy, vz, cap, tangage, dist, allure, appui, pendu, joie, phase, cible, liane, mains }.
 *  appui : 0 au sol, 1 sur une branche ou une roche, 2 + n sur le perchoir n. mains : deux points [droite, haut, devant] depuis les pieds, ou null. */
function ecrire(v, o, e) {
  v.setUint8(o, e.id); v.setUint32(o + 1, e.ms); v.setInt16(o + 5, i16(e.x * 128)); v.setInt16(o + 7, i16(e.y * 128)); v.setInt16(o + 9, i16(e.z * 128)); v.setInt8(o + 11, i8(e.vx * 10)); v.setInt8(o + 12, i8(e.vy * 10)); v.setInt8(o + 13, i8(e.vz * 10));
  v.setInt16(o + 14, i16(droit(e.cap) * 10000)); v.setInt8(o + 16, i8(e.tangage * 80)); v.setUint16(o + 17, Math.floor(e.dist * 50) % 65536); v.setUint8(o + 19, ALLURES.indexOf(e.allure) | (e.pendu ? 8 : 0) | (e.joie ? 16 : 0) | (e.mains ? 32 : 0));
  v.setUint8(o + 20, e.appui); v.setUint8(o + 21, borne(e.phase) * 255); v.setUint8(o + 22, e.cible ?? RIEN); v.setUint8(o + 23, e.liane ?? RIEN); for (let i = 0; i < 6; i++) v.setInt8(o + 24 + i, e.mains ? i8(e.mains[i / 3 | 0][i % 3] * 50) : 0);
}
function lire(v, o) {
  const d = v.getUint8(o + 19), m = i => v.getInt8(o + 24 + i) / 50; return { id: v.getUint8(o), ms: v.getUint32(o + 1), x: v.getInt16(o + 5) / 128, y: v.getInt16(o + 7) / 128, z: v.getInt16(o + 9) / 128, vx: v.getInt8(o + 11) / 10, vy: v.getInt8(o + 12) / 10, vz: v.getInt8(o + 13) / 10,
    cap: v.getInt16(o + 14) / 10000, tangage: v.getInt8(o + 16) / 80, dist: v.getUint16(o + 17) / 50, allure: ALLURES[d & 7] || 'pose', pendu: !!(d & 8), joie: !!(d & 16), appui: v.getUint8(o + 20), phase: v.getUint8(o + 21) / 255, cible: v.getUint8(o + 22), liane: v.getUint8(o + 23), mains: d & 32 ? [[m(0), m(1), m(2)], [m(3), m(4), m(5)]] : null };
}
/** Un envoi : la manche en cours, l'horloge et les lanternes si c'est l'hôte qui parle, puis les gorilles. Un gorille est un état, ou les octets reçus d'un autre joueur. */
export function paquet(manche, gorilles, jeu = null) {
  const n = jeu ? 9 + jeu.charges.length : 0, b = new Uint8Array(4 + n + gorilles.length * TAILLE), v = new DataView(b.buffer); b.set([MAGIE, manche, jeu ? 1 : 0, gorilles.length]);
  if (jeu) { v.setFloat32(4, jeu.t); v.setFloat32(8, jeu.compte); v.setUint8(12, jeu.charges.length); jeu.charges.forEach((c, i) => v.setUint8(13 + i, borne(c * 50, 0, 255))); } gorilles.forEach((g, i) => { const o = 4 + n + i * TAILLE; if (g instanceof Uint8Array) b.set(g, o); else ecrire(v, o, g); }); return b.buffer;
}
/** L'inverse. Rend null si les octets ne tiennent pas debout. */
export function ouvrir(tampon) {
  if (!(tampon instanceof ArrayBuffer) || tampon.byteLength < 4) return null; const b = new Uint8Array(tampon), v = new DataView(tampon); if (b[0] !== MAGIE) return null; let o = 4, jeu = null;
  if (b[2] & 1) { if (b.length < 13 || b.length < 13 + b[12]) return null; jeu = { t: v.getFloat32(4), compte: v.getFloat32(8), charges: Array.from(b.subarray(13, 13 + b[12]), c => c / 50) }; o = 13 + b[12]; if (!Number.isFinite(jeu.t) || !Number.isFinite(jeu.compte)) return null; }
  if (b.length !== o + b[3] * TAILLE) return null; return { manche: b[1], jeu, etats: Array.from({ length: b[3] }, (_, i) => ({ ...lire(v, o + i * TAILLE), brut: b.slice(o + i * TAILLE, o + (i + 1) * TAILLE) })) };
}
/** Écart entre deux distances parcourues, dont le compteur repart à zéro tous les treize cents mètres. */
export const pasDe = (a, b) => { const d = b - a; return d < -TOUR / 2 ? d + TOUR : d > TOUR / 2 ? d - TOUR : d; };

/** Les états reçus d'un gorille, rejoués avec un léger retard : le temps qu'il faut pour que le suivant soit déjà là. */
export class Fil {
  constructor() { this.l = []; this.decalage = null; this.gigue = .02; this.retard = .07; this.lu = -1e9; this.recu = null; }
  /** e : un état. ici : l'heure locale, en secondes. Rend faux s'il arrive après un plus récent. */
  recevoir(e, ici) {
    const l = this.l, t = e.ms / 1000, d = ici - t; this.decalage = this.decalage === null || d < this.decalage ? d : this.decalage + (d - this.decalage) * .01; this.gigue = Math.max(this.gigue * .99, Math.min(.25, d - this.decalage)); this.retard += (borne(.04 + this.gigue, .05, .26) - this.retard) * .08;
    if (l.length && t <= l[l.length - 1].t) return false; l.push({ t, e }); if (l.length > 40) l.shift(); this.recu = ici; return true;
  }
  /** L'état à montrer maintenant. Sans nouvelles, le gorille file tout droit un instant, puis s'arrête. */
  lire(ici) {
    const l = this.l; if (!l.length) return null; const t = this.lu = Math.max(this.lu, ici - this.decalage - this.retard); while (l.length > 2 && l[1].t <= t) l.shift(); const a = l[0], b = l[1]; if (!b || t <= a.t) return file(a.e, t - a.t); if (t >= b.t) return file(b.e, t - b.t);
    const p = a.e, q = b.e, u = (t - a.t) / (b.t - a.t), k = u < .5 ? p : q; if (Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 6) return k; // il a été replacé : on ne glisse pas à travers la forêt
    const e = { ...k, cap: p.cap + ecart(p.cap, q.cap) * u, dist: p.dist + pasDe(p.dist, q.dist) * u }; for (const c of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'tangage']) e[c] = mel(p[c], q[c], u); if (p.allure === q.allure && q.phase >= p.phase) e.phase = mel(p.phase, q.phase, u); if (p.mains && q.mains) e.mains = p.mains.map((m, i) => m.map((x, j) => mel(x, q.mains[i][j], u))); return e;
  }
}
const file = (e, dt) => { const k = borne(dt, 0, .2); return k ? { ...e, x: e.x + e.vx * k, z: e.z + e.vz * k, y: e.y + e.vy * Math.min(k, .1), dist: e.dist + Math.hypot(e.vx, e.vz) * k } : e; };

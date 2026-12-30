// La caméra : dans la tête du gorille pendant le jeu, en promenade autour du Vieux le reste du temps.
import { borne, mel, vers } from './outils.js';

export class Vue {
  constructor(camera, monde) { this.c = camera; this.monde = monde; this.mode = 'titre'; this.t = 40; this.fov = 72; this.roulis = 0; this.net = true; this.tete = { lacet: 0, tangage: 0, roulis: 0 }; }
  aller(m) { if (this.mode !== m) { this.mode = m; this.net = true; } }
  /** Quelque chose entre le gorille en l et un œil posé à l'angle a ? */
  cache(l, a, D, H) {
    const M = this.monde, o = { x: l.x + Math.cos(a) * D, y: l.y + H, z: l.z + Math.sin(a) * D }; if (M.sol(o.x, o.z) > o.y - .5 || !M.voit(o, { x: l.x, y: l.y + .7, z: l.z }, .35)) return true;
    for (let k = .3; k < 1.1; k += .14) { const x = mel(l.x, o.x, k), y = mel(l.y + .7, o.y, k), z = mel(l.z, o.z, k); if (M.appui(x, z, y + .55, .35).y > y - .3) return true; } return false;
  }
  /** j : le joueur ; cible : ce que regarde la caméra à la fin ({x, y, z}) */
  maj(dt, j, cible = null) {
    const c = this.c; this.t += dt; if (this.mode === 'jeu') {
      const k = borne((j.vitesse - 4) / 5), f = mel(72, 80, k); this.fov = vers(this.fov, f, 4, dt); this.roulis = vers(this.roulis, -j.penche * .055, 7, dt); c.position.set(j.p.x, j.yVue, j.p.z);
      // la tête du joueur tourne l'image, le corps garde sa direction
      const t = this.tete; for (const i in t) t[i] = this.net ? j.tete[i] : vers(t[i], j.tete[i], 16, dt); c.rotation.set(borne(j.tangage + t.tangage, -1.35, 1.35), -j.cap - t.lacet, this.roulis - t.roulis, 'YXZ');
    } else {
      // un spectateur : il tourne lentement autour du gorille à suivre, plus près à la fin d'une partie
      const fin = this.mode === 'fin', q = cible || this.monde.centre, D = fin ? 3.6 : 5.2, H = fin ? 1.2 : 1.7, l = this.l ||= { x: q.x, y: q.y, z: q.z }, k = this.net ? 1 : 1 - Math.exp(-dt * (fin ? 2.5 : 2.2)); this.fov = fin ? 50 : 54; for (const i of ['x', 'y', 'z']) l[i] += (q[i] - l[i]) * k;
      this.a = (this.a ?? .8) + dt * (fin ? .16 : .06); this.choix = (this.choix ?? 0) - dt;
      // un tronc ou une branche cache la scène : on prend l'angle libre le plus proche
      if ((this.net || this.choix < 0) && this.cache(l, this.a, D, H)) { this.choix = .8; for (let i = 1; i < 25; i++) { const a = this.a + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * .2618; if (!this.cache(l, a, D, H)) { this.a = a; break; } } }
      const e = this.net ? 1 : 1 - Math.exp(-dt * 2.6); this.b = this.net ? this.a : this.b + (this.a - this.b) * e; const p = { x: l.x + Math.cos(this.b) * D, y: l.y + H, z: l.z + Math.sin(this.b) * D }; this.monde.repousser(p, .6); p.y = Math.max(p.y, this.monde.sol(p.x, p.z) + .7);
      this.h = this.net ? p.y : this.h + (p.y - this.h) * e; c.position.set(p.x, this.h, p.z); c.up.set(0, 1, 0); c.lookAt(l.x, l.y + .7, l.z); this.roulis = 0;
    }
    this.net = false; const cote = this.mode === 'jeu' || innerWidth < 900 ? 0 : -.17; if (Math.abs(c.fov - this.fov) > .02 || this.cote !== cote) { c.fov = this.fov; this.cote = cote; if (cote) c.setViewOffset(1000, 1000, cote * 1000, 0, 1000, 1000); else c.clearViewOffset(); c.updateProjectionMatrix(); } // l'image se décale vers la droite, le texte est à gauche
  }
}

// La caméra : dans la tête du gorille pendant le jeu, en promenade autour du Vieux le reste du temps.
import { borne, mel, vers } from './outils.js';

export class Vue {
  constructor(camera, monde) { this.c = camera; this.monde = monde; this.mode = 'titre'; this.t = 40; this.fov = 72; this.roulis = 0; this.net = true; }
  aller(m) { if (this.mode !== m) { this.mode = m; this.net = true; } }
  /** j : le joueur ; cible : ce que regarde la caméra à la fin ({x, y, z}) */
  maj(dt, j, cible = null) {
    const c = this.c; this.t += dt; if (this.mode === 'jeu') {
      const k = borne((j.vitesse - 4) / 5), f = mel(72, 80, k); this.fov = vers(this.fov, f, 4, dt); this.roulis = vers(this.roulis, -j.penche * .055, 7, dt); c.position.set(j.p.x, j.yVue, j.p.z); c.rotation.set(j.tangage, -j.cap, this.roulis, 'YXZ');
    } else {
      // un spectateur : il tourne lentement autour du gorille à suivre, plus près à la fin d'une partie
      const fin = this.mode === 'fin', q = cible || this.monde.arbres[0], a = this.t * (fin ? .16 : .05), D = fin ? 3.5 : 5.6, k = 1 - Math.exp(-dt * (fin ? 2.5 : .9)), l = this.l ||= { x: q.x, y: q.y, z: q.z }; this.fov = fin ? 50 : 54; if (this.net) Object.assign(l, { x: q.x, y: q.y, z: q.z }); for (const i of ['x', 'y', 'z']) l[i] += (q[i] - l[i]) * k;
      const p = { x: l.x + Math.cos(a) * D, y: l.y + (fin ? 1.3 : 1.9), z: l.z + Math.sin(a) * D }; this.monde.repousser(p, .8); p.y = Math.max(p.y, this.monde.sol(p.x, p.z) + .7); const e = this.net ? 1 : 1 - Math.exp(-dt * 3); c.position.x += (p.x - c.position.x) * e; c.position.y += (p.y - c.position.y) * e; c.position.z += (p.z - c.position.z) * e; c.up.set(0, 1, 0); c.lookAt(l.x, l.y + .7, l.z); this.roulis = 0;
    }
    this.net = false; const cote = this.mode === 'jeu' || innerWidth < 900 ? 0 : -.17; if (Math.abs(c.fov - this.fov) > .02 || this.cote !== cote) { c.fov = this.fov; this.cote = cote; if (cote) c.setViewOffset(1000, 1000, cote * 1000, 0, 1000, 1000); else c.clearViewOffset(); c.updateProjectionMatrix(); } // l'image se décale vers la droite, le texte est à gauche
  }
}

// Le clavier et la souris remuent des mains imaginaires : le jeu, lui, ne connaît que des mains.
//   Espace pousse : sauter, se hisser, s'éjecter. Le clic (ou E) tient : les mains ne s'accrochent que tant qu'il est enfoncé.
import { borne, mel, vers } from './outils.js';

const RYTME = 1.5, HAUT = .92, main = (x, y) => ({ x, y, z: Math.max(0, 1 - x * x - y * y) });
export class Clavier {
  constructor() { this.vider(); }
  vider() { this.ph = 0; this.vire = 0; this.dir = 0; this.y = [-.8, -.8]; this.geste = null; this.tG = 0; this.tenait = false; this.monte = -9; this.dx = this.dy = 0; }
  /** T : { avant, arriere, gauche, droite, tourneG, tourneD, saut, prend }, souris : vrai si le pointeur est capturé. */
  lire(dt, T, J, souris = false) {
    const g = T.gauche, d = T.droite, cote = souris ? (d ? 1 : 0) - (g ? 1 : 0) : 0, tour = (T.tourneD || (!souris && d) ? 1 : 0) - (T.tourneG || (!souris && g) ? 1 : 0), av = (T.avant ? 1 : 0) - (T.arriere ? 1 : 0), va = av || cote;
    this.vire = vers(this.vire, tour * .82, tour ? 6 : 12, dt); if (va) this.dir = Math.atan2(cote, av);
    const E = { mains: null, vire: this.vire, dir: this.dir, lacet: this.dx * .0022, tangage: -this.dy * .0022, souris }, tient = !!T.prend && !T.arriere; this.dx = this.dy = 0;
    if (T.saut && !this.tenait) { this.geste = J.accroche ? J.auMur ? 'pousse' : 'tire' : J.sol || J.hauteurSol < .6 ? 'leve' : !J.epuise && J.murPres() ? 'claque' : null; this.tG = 0; this.yG = [...this.y]; } this.tenait = T.saut; this.tG += dt; const t = this.tG, y = this.y, tous = v => { y[0] = y[1] = v; };
    // au mur, tenu : les deux mains tirent d'un coup sec et t'éjectent. En l'air, tout près : elles claquent la paroi
    E.coup = this.geste === 'claque'; const tire = this.geste === 'pousse' || this.geste === 'tire'; E.prend = tire || (tient && !this.geste); // lâcher le clic en pleine traction ne la coupe pas
    if (this.geste === 'pousse') { for (const i of [0, 1]) y[i] = Math.max(this.yG[i] - .62, -1, y[i] - 7 * dt); if (!J.accroche || t > .3) { this.geste = null; this.ph = 0; } }
    else if (this.geste === 'claque') { if (t < .05) tous(vers(y[0], -.12, 60, dt)); else tous(Math.max(-.95, y[0] - 7 * dt)); if (t > .19 || (J.fuite && J.t - J.fuite.t < .02)) { this.geste = null; this.tG = 0; } }
    // un saut : les deux mains montent, puis frappent
    else if (this.geste === 'leve') { tous(mel(y[0], .12, 1 - Math.exp(-dt * 40))); if (t > .11) { this.geste = 'frappe'; this.tG = 0; this.y0 = y[0]; } }
    else if (this.geste === 'frappe') { tous(Math.max(-1, this.y0 - 6.6 * t)); if (t > .20) { this.geste = null; this.tG = 0; } }
    else if (this.geste === 'tire') { for (const i of [0, 1]) y[i] = Math.max(-1, Math.min(-.7, this.yG[i] - .62), y[i] - 5.2 * dt); if (!J.accroche || t > .5) { this.geste = null; this.ph = 0; } }
    else {
      const f = J.f, p = J.p, q = tient && !J.accroche ? J.monde.prise({ x: p.x + f.x * .8, y: p.y + .35, z: p.z + f.z * .8 }, .62) : null, mur = q && Math.hypot(q.nx, q.nz) > .5 && -(f.x * q.nx + f.z * q.nz) > .3;
      if (tient && av > 0 && !cote && (J.accroche || (mur && Math.abs(J.t - this.monte) < .45))) { // la grimpe : une main tire pendant que l'autre monte
        this.ph += dt / .78; for (const i of [0, 1]) { const u = (this.ph + i / 2) % 1; y[i] = vers(y[i], u < .70 ? mel(HAUT, -.22, u / .70) : mel(-.22, HAUT, (u - .70) / .30), 60, dt); } if (J.accroche) this.monte = J.t; }
      else if (tient && J.accroche) { }
      else if (tient && (mur || J.hauteurSol > .6 || !va)) { this.ph = 0; tous(Math.min(.86, y[0] + 9 * dt)); } // les bras se lèvent et cherchent une prise ; sans rien devant, on continue de courir
      else if (va) { this.ph += dt * RYTME; for (const i of [0, 1]) y[i] = vers(y[i], -.48 + .50 * Math.cos(6.283 * (this.ph + i / 2)), 45, dt); }
      else { E.mou = true; for (const i of [0, 1]) y[i] = vers(y[i], J.sol ? -.8 : -.25, 9, dt); }
    }
    const large = this.geste ? .10 : .06; E.mains = [main(-large, borne(y[0], -1, .95)), main(large, borne(y[1], -1, .95))]; return E;
  }
}

// Du squelette aux bras du gorille. Aucune image ici, seulement des points.
// Ce module sert aussi au téléphone : il ne dépend de rien d'autre.
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), D = 180 / Math.PI;

/** Points envoyés par le téléphone : nez, oreilles, épaules, coudes, poignets, index, hanches. */
export const UTILES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24];
const MORT = 5.5, PLEIN = 17;                   // degrés : buste penché sans effet, puis virage à fond

/** Du mouvement de la tête (degrés) au regard (radians) : rien sous le seuil, puis amplifié, car il faut garder l'écran des yeux. */
const REGARD = { lacet: { seuil: 4, gain: 2, max: 75 }, tangage: { seuil: 4, gain: 1.6, max: 40 }, roulis: { seuil: 5, gain: .7, max: 14 } }, AXES = Object.keys(REGARD);
const amplifier = (a, { seuil, gain, max }) => Math.sign(a) * Math.min(max, Math.max(0, Math.abs(a) - seuil) * gain) / D;

/** Filtre à un euro : doux quand le corps est calme, rapide quand il bouge. */
class Euro {
  constructor(f, b) { this.f = f; this.b = b; this.vider(); }
  vider() { this.x = null; this.d = 0; }
  lire(x, dt) { if (this.x === null) return this.x = x; const a = c => { const r = 6.2832 * c * dt; return r / (r + 1); }; this.d += ((x - this.x) / dt - this.d) * a(1.5); return this.x += (x - this.x) * a(this.f + this.b * Math.abs(this.d)); }
}

export class Corps {
  /** evt('bras') quand les deux bras restent levés. */
  constructor(evt = () => { }) { this.evt = evt; this.f = [0, 1].map(() => [new Euro(3.2, 1.6), new Euro(3.2, 1.6)]); this.fI = new Euro(1.5, .05); this.fT = new Euro(.8, .4); this.fR = AXES.map(() => new Euro(1.2, .05)); this.long = 1.12; this.reset(); }
  reset() { this.vu = false; this.cadre = 'personne'; this.vire = 0; this.incl = 0; this.neutre = null; this.t = null; this.tBras = 0; this.brasDit = false; this.mains = [0, 1].map(() => ({ x: 0, y: -1, z: 0 })); this.T = 0; this.m = null; this.perdu = [0, 0]; for (const p of this.f) p.forEach(e => e.vider()); this.fI.vider(); this.fT.vider(); this.tete = { lacet: 0, tangage: 0, roulis: 0 }; this.brut = this.face = null; this.fR.forEach(e => e.vider()); }
  /** Prend la position actuelle, bras pendants, comme position droite. Mesure aussi la longueur des bras. */
  droit() { if (!this.m) return; this.neutre = this.m.inc; if (this.m.long > .85 && this.m.long < 1.45) this.long = this.m.long; this.fI.vider(); this.face = this.brut && [...this.brut]; this.fR.forEach(e => e.vider()); }
  lire(wl, lm, asp, t) {
    if (!lm) { this.vu = false; this.cadre = 'personne'; this.calme(.1); return; }
    const v = i => lm[i]?.visibility ?? 1, P = i => ({ x: -lm[i].x * asp, y: -lm[i].y }), mil = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), dt = borne(this.t === null ? .033 : t - this.t, .008, .2); this.t = t;
    const E = [P(11), P(12)], ep = mil(...E), ha = mil(P(23), P(24)), nez = P(0), okE = v(11) > .5 && v(12) > .5, okH = v(23) + v(24) > .8 && ha.y > -1.08, W = Math.hypot(E[0].x - E[1].x, E[0].y - E[1].y), tronc = Math.hypot(ep.x - ha.x, ep.y - ha.y), S = Math.max(tronc, W * 1.25);
    this.vu = okE && okH; this.cadre = !okE ? 'personne' : nez.y > -.02 ? 'tete' : !okH ? 'hanches' : S > .47 ? 'pres' : S < .10 ? 'loin' : 'bon'; if (!this.vu) { this.calme(dt); return; }
    const T = this.T = this.fT.lire(S, dt), L = T * this.long;
    // les mains : écart entre l'épaule et le poignet, en longueurs de bras. La profondeur se déduit du bras qui paraît raccourci.
    [[13, 15], [14, 16]].forEach(([c, p], i) => {
      const e = E[i], C = P(c), M = P(p); let x = M.x - e.x, y = M.y - e.y; const cx = C.x - e.x, cy = C.y - e.y;
      if (v(p) < .30 && v(c) > .30) { x = cx * 1.95; y = cy * 1.95; } else if (v(p) < .30) { this.perdu[i] += dt; if (this.perdu[i] < .5) return; } this.perdu[i] = 0;
      // main sortie par le haut : le coude, lui, reste visible
      if (M.y > -.03 && cy > T * .12) y = Math.max(y, cy + Math.hypot(cx, cy) * .92);
      const q = this.mains[i], k = this.f[i]; q.x = k[0].lire(borne(x / L, -1.15, 1.15), dt); q.y = k[1].lire(borne((y / L + 1) * 1.12 - 1, -1.12, 1.08), dt); // les petits gestes comptent un peu plus grand
      q.z = Math.max(0, 1 - q.x * q.x - q.y * q.y);
    });
    // le buste : penché à droite, le gorille tourne à droite
    const inc = Math.atan2(ep.x - ha.x, ep.y - ha.y) * D, bras = [13, 15].map((_, i) => Math.hypot(P(15 + i).x - E[i].x, P(15 + i).y - E[i].y)); this.m = { inc, long: (bras[0] + bras[1]) / 2 / T, T };
    if (this.neutre === null) { this.vire = 0; } else { const b = this.fI.lire(inc - this.neutre, dt); this.incl = b; if (Math.abs(b) < 4) this.neutre += (inc - this.neutre) * dt * .05; const k = borne((Math.abs(b) - MORT) / (PLEIN - MORT)); this.vire = Math.sign(b) * k; }
    this.regarder(P, v, inc, T, dt);
    const haut = i => this.mains[i].y > .42 && P(15 + i).y > nez.y; this.tBras = haut(0) && haut(1) ? this.tBras + dt : 0; if (this.tBras > .6 && !this.brasDit) { this.brasDit = true; this.evt('bras'); } if (!this.tBras) this.brasDit = false;
  }
  /** La tête : le nez s'écarte du milieu des oreilles quand elle tourne ou se lève. Tout est compté le long du buste, car la lecture intervertit parfois les deux oreilles. */
  regarder(P, v, inc, T, dt) {
    if (!(v(0) > .5) || !(T > 0)) { this.recentrer(dt); return; } const n = P(0), g = P(7), d = P(8), a = inc / D, s = Math.sin(a), c = Math.cos(a), x = n.x - (g.x + d.x) / 2, y = n.y - (g.y + d.y) / 2, ex = d.x - g.x, ey = d.y - g.y, angle = r => Math.asin(borne(r, -.95, .95)) * D;
    // les oreilles trop proches à l'image (tête de profil) ne disent plus rien de l'inclinaison
    const sur = borne((Math.hypot(ex, ey) / T - .10) / .08), b = this.brut = [angle((x * c - y * s) / T / .22), angle((x * s + y * c) / T / .11), sur * borne(Math.atan(-ey / (Math.abs(ex) < 1e-4 ? 1e-4 : ex)) * D - inc * 1.3, -30, 30)]; if (!this.face) return;
    AXES.forEach((k, i) => { const e = b[i] - this.face[i]; this.face[i] += e * dt * (Math.abs(e) < 6 ? .15 : .03); this.tete[k] = amplifier(this.fR[i].lire(e, dt), REGARD[k]); }); // le milieu se recale doucement
  }
  recentrer(dt) { for (const k of AXES) this.tete[k] *= Math.exp(-dt * 3); this.fR.forEach(e => e.vider()); }
  calme(dt) { this.recentrer(dt); this.vire *= Math.exp(-dt * 6); this.tBras = 0; for (const m of this.mains) { m.y += (-1 - m.y) * (1 - Math.exp(-dt * 3)); m.x *= Math.exp(-dt * 3); m.z = Math.max(0, 1 - m.x * m.x - m.y * m.y); } }
}

// Avant de jouer : le cadrage, la position droite, puis chaque geste une fois, dans la vraie forêt.
const $ = id => document.getElementById(id);
const CADRE = { personne: ['Place-toi devant la caméra', 'Je dois te voir de la tête aux hanches, les bras compris.'], tete: ['Recule un peu', 'Ta tête sort de l’image.'], pres: ['Recule d’un pas', 'Tu es trop près.'], loin: ['Avance', 'Tu es trop loin pour que je lise bien tes bras.'], hanches: ['Recule encore', 'Tes hanches doivent entrer dans l’image.'], bon: ['Parfait, reste là', ''] }, SAUT = ' Pour passer, lève les deux bras.';
/** court : le nom sous la barre. fois : combien de fois. secours : ce qui s'affiche si le geste tarde à être lu. */
export const PAS = [
  { court: 'Cadrage' },
  { court: 'Droit', titre: 'Tiens-toi droit', aide: 'Bras le long du corps, sans bouger. C’est ta position de départ.', secours: 'Reste immobile une seconde.' },
  { court: 'Courir', titre: 'Frappe le sol, une main après l’autre', aide: 'Monte la main devant toi, puis rabats-la d’un coup. Chaque coup te pousse en avant.', secours: 'Monte la main jusqu’à l’épaule, puis descends-la vite.', fois: 6 },
  { court: 'Sauter', titre: 'Frappe des deux mains ensemble', aide: 'Monte les deux mains, rabats-les en même temps : tu sautes.', secours: 'Les deux mains doivent descendre au même moment, d’un coup sec.', fois: 2 },
  { court: 'Tourner à droite', titre: 'Penche le buste à droite', aide: 'Plus tu te penches, plus ton gorille tourne vite.', secours: 'Penche les épaules : la tête seule tourne le regard, pas le gorille.', dur: .7, lu: C => C.vire > .3 },
  { court: 'Tourner à gauche', titre: 'Penche le buste à gauche', aide: 'La même chose de l’autre côté.', secours: 'Penche les épaules : la tête seule tourne le regard, pas le gorille.', dur: .7, lu: C => C.vire < -.3 },
  { court: 'Grimper', titre: 'Grimpe devant toi', aide: 'Lève une main : elle s’accroche. Tire vers le bas, puis recommence avec l’autre.', secours: 'Lève la main au-dessus de l’épaule, puis descends-la jusqu’à la hanche.' },
  { court: 'S’éjecter', titre: 'Éjecte-toi des deux mains', aide: 'Accroche les deux mains, puis tire-les vers le bas ensemble, d’un coup sec. Tu pars en arrière et ton regard se retourne.', secours: 'Les deux mains doivent être accrochées avant de tirer, et descendre au même moment.', fois: 1 }];
export class Echauffement {
  /** io : { pret(), valider(), place(nom) } ; j : le joueur, dont on lit la hauteur */
  constructor(C, j, io) { Object.assign(this, { C, j, io, n: 0, k: 0, depuis: 0, compte: 0, fini: false, pret: false, passable: false, t: performance.now() }); $('cal-pas').replaceChildren(...PAS.map(p => { const d = document.createElement('span'); d.textContent = p.court; return d; })); $('cal-passer').hidden = true; this.barre(0); }
  get geste() { return this.fini ? '' : PAS[this.n].court; }
  /** Le joueur ne bouge qu'à partir du premier geste. */
  get libre() { return this.n > 1 && !this.fini; }
  /** Lever les deux bras passe à la partie, sauf pendant les gestes où l'on lève justement les bras. */
  get brasLeves() { return this.passable && !this.fini && !['Sauter', 'Grimper', 'S’éjecter'].includes(this.geste); }
  dire(e, t, a = '') { const d = e + t + a; if (d === this._d) return; this._d = d; $('cal-etape').textContent = e; $('cal-titre').textContent = t; $('cal-aide').textContent = a; }
  marquer() { [...$('cal-pas').children].forEach((d, i) => { d.className = i < this.n ? 'fait' : i === this.n ? 'ici' : ''; }); }
  afficher() { this._d = ''; this.pret = true; this.dire('Cadrage', ...CADRE.personne); this.marquer(); }
  barre(k) { $('cal-barre').style.transform = `scaleX(${Math.min(1, k)})`; }
  suite() {
    if (this.n === 1) this.C.droit(); this.n++; this.k = 0; this.depuis = 0; this.compte = 0; this.io.valider(); this.barre(0); if (this.n > 1) { this.passable = true; $('cal-passer').hidden = false; } this.marquer(); if (this.n < PAS.length) { this.io.place(PAS[this.n].court); return this.expliquer(); }
    this.fini = true; this.barre(1); this.dire('Prêt', 'On y va', ''); setTimeout(() => this.io.pret(), 1100);
  }
  expliquer() { const p = PAS[this.n]; this.dire(`Geste ${this.n} sur ${PAS.length - 1}`, p.titre, (this.depuis > 9 ? p.secours : p.aide) + (this.brasLeves ? SAUT : '')); }
  suivre() {
    if (!this.pret || this.fini) return; const C = this.C, t = performance.now(), dt = Math.min(.1, (t - this.t) / 1000), p = PAS[this.n]; this.t = t;
    if (this.n === 0) { this.dire('Cadrage', ...(CADRE[C.cadre] || CADRE.personne)); this.k = C.cadre === 'bon' ? this.k + dt / 1.4 : Math.max(0, this.k - dt * 2); }
    else if (this.n === 1) { this.expliquer(); this.depuis += dt; const m = C.m, a = this.ref, bas = C.mains.every(x => x.y < -.72), calme = C.vu && a && bas && Math.abs(m.inc - a.inc) < 3; if (!calme) { this.ref = m && { ...m }; this.k = 0; } else this.k += dt / 1.1; }
    else { this.depuis += dt; this.expliquer(); if (p.lu) this.k = p.lu(C) ? this.k + dt / p.dur : Math.max(0, this.k - dt * .9); else if (p.fois) this.k = this.compte / p.fois; else this.k = (this.j.pieds - this.j.monde.sol(this.j.p.x, this.j.p.z)) / 2.2; }
    this.barre(this.k); if (this.k >= 1) this.suite();
  }
  /** Ce que fait le gorille : 'frappe' ou 'saut'. */
  evenement(e) { if (this.fini) return; if (this.geste === 'Courir' && e.t === 'frappe') { if (e.main !== this.der) this.compte++; this.der = e.main; } if (this.geste === 'Sauter' && e.t === 'saut' && this.depuis > .5) this.compte++; if (this.geste === 'S’éjecter' && e.t === 'ejecte') this.compte++; }
}

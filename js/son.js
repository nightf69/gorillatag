// Musique, oiseaux, mains sur l'écorce et la terre : des enregistrements CC0 (sons/SOURCES.md). Le cœur, les bips et les notes sont calculés ici.
// Si un fichier manque, le jeu continue sans lui.
const DOSSIER = new URL('../sons/', import.meta.url), VARIANTES = { terre: 2, feuille: 5, bois: 3, pierre: 2, corps: 3, cri: 0 }, BOUCLES = { accueil: 96, chasse: 76.8, foret: 28.08825, vent: 27 };
const G = { maitre: .95, musique: .38 }, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Son {
  constructor() { this.muet = false; this.sansMusique = false; this.t = {}; this.piste = null; this.voulue = null; this.dernier = {}; this.nappes = {}; this.estSourd = false; this.tCoeur = 0; }
  /** À appeler depuis un geste : le navigateur l'exige. */
  demarrer() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhone, iPad : le son sort même avec le bouton silence
    const c = this.c = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g; }; this.g = gain(this.muet ? 0 : G.maitre); const k = c.createDynamicsCompressor(); k.threshold.value = -9; k.knee.value = 6; k.ratio.value = 10; k.attack.value = .002; k.release.value = .16; this.g.connect(k).connect(c.destination);
    const n = c.sampleRate * 3, b = this.bruit = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // une réverbération courte et sombre : la combe et ses falaises
    const L = Math.floor(c.sampleRate * 1.9), ir = c.createBuffer(2, L, c.sampleRate); for (let h = 0; h < 2; h++) { const x = ir.getChannelData(h); let f = 0; for (let i = 0; i < L; i++) { f += ((Math.random() * 2 - 1) - f) * .45; x[i] = f * Math.pow(1 - i / L, 3.4) * (i < 700 ? i / 700 : 1) * 1.6; } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = gain(.20); this.rev.connect(this.revG).connect(this.g);
    this.mus = gain(this.sansMusique ? 0 : G.musique); this.filtre = c.createBiquadFilter(); this.filtre.type = 'lowpass'; this.filtre.frequency.value = this.estSourd ? 480 : 19000; this.filtre.connect(this.mus).connect(this.g); this.amb = gain(1); this.amb.connect(this.g);
    const voie = (type, f, q) => { const s = c.createBufferSource(), e = c.createBiquadFilter(), g = gain(0); s.buffer = b; s.loop = true; e.type = type; e.frequency.value = f; e.Q.value = q; s.connect(e).connect(g).connect(this.amb); s.start(0, Math.random() * 2); return { e, g }; }; this.air = voie('bandpass', 600, .6); this.chute = voie('lowpass', 900, .4); this.charger();
  }
  async lire(nom) { const r = await fetch(new URL(nom + '.mp3', DOSSIER)); if (!r.ok) throw new Error(nom + ' ' + r.status); return this.c.decodeAudioData(await r.arrayBuffer()); }
  async charger() {
    if (this.voulue) this.musique(this.voulue, true);
    await Promise.all(Object.entries(VARIANTES).flatMap(([n, v]) => (v ? Array.from({ length: v }, (_, i) => n + (i + 1)) : [n]).map(async nom => { try { const b = await this.lire(nom), x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .012) i++; (this.t[n] ||= []).push({ b, d: Math.max(0, i / b.sampleRate - .002) }); } catch (e) { console.warn('Son absent :', e.message); } })));
    for (const n of ['foret', 'vent']) try { const b = await this.lire(n), g = this.c.createGain(), s = this.boucler(b, n, g); g.gain.value = 0; g.connect(this.amb); s.start(0, rnd(.2, 10)); this.nappes[n] = g; } catch (e) { console.warn('Ambiance absente :', e.message); }
  }
  boucler(b, nom, vers) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .125; s.loopEnd = .125 + BOUCLES[nom]; s.connect(vers); return s; }
  jouer(nom, vol = 1, vit = 1, rev = 0, pan = 0) {
    if (!this.ok()) return true; const l = this.t[nom]; if (!l?.length || vol < .004) return false; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === this.dernier[nom]) i = (i + 1) % l.length; this.dernier[nom] = i;
    const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[i].b; s.playbackRate.value = vit; g.gain.value = vol; s.connect(g); let o = g; if (pan && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = clamp(pan, -.85, .85); g.connect(o); } o.connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(c.currentTime, l[i].d); return true;
  }
  /** Passe à une musique en fondu : 'accueil' ou 'chasse'. */
  async musique(nom, force) {
    if (this.voulue === nom && !force) return; this.voulue = nom; if (!this.c) return; if (this.piste?.n === nom && !force) { this.enCours = null; return; } if (this.enCours === nom) return; this.enCours = nom;
    try {
      const b = (this.mem ||= {})[nom] ||= await this.lire(nom); if (this.enCours !== nom) return; const c = this.c, t = c.currentTime, g = c.createGain(), s = this.boucler(b, nom, g), a = this.piste, vif = nom !== 'accueil'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (vif ? .35 : 1.8)); g.connect(this.filtre); s.start(t, .13); this.piste = { n: nom, s, g };
      if (a) { a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, vif ? .3 : .9); a.s.stop(t + (vif ? 2 : 5)); }
    } catch (e) { console.warn('Musique absente :', e.message); } if (this.enCours === nom) this.enCours = null;
  }
  /** La musique passe derrière un voile : le compte du chat, le perchoir. */
  sourd(oui) { if (this.estSourd === oui) return; this.estSourd = oui; if (!this.c) return; this.filtre.frequency.setTargetAtTime(oui ? 480 : 19000, this.c.currentTime, oui ? .12 : .15); }
  couper(oui) { this.muet = oui; if (this.g) this.g.gain.setTargetAtTime(oui ? 0 : G.maitre, this.c.currentTime, .02); }
  couperMusique(oui) { this.sansMusique = oui; if (this.mus) this.mus.gain.setTargetAtTime(oui ? 0 : G.musique, this.c.currentTime, .05); }
  /** v : vitesse, chute : vitesse de chute, haut : hauteur sur le sol, eau : distance au ruisseau, peur : 0 à 1, le chat approche, neon : vrai à l'intérieur */
  ambiance({ v = 0, chute = 0, haut = 0, eau = 99, peur = 0, foret = true, neon = false } = {}, marche = true) {
    if (!this.c) return; const t = this.c.currentTime; if (t - (this.ambT || 0) < .05) return; this.ambT = t; const va = marche ? 1 : 0, k = clamp(v / 8.5), p = (q, x, r = .09) => q.setTargetAtTime(x, t, r);
    p(this.air.g.gain, va * k * k * .16); p(this.air.e.frequency, 380 + 700 * k); p(this.chute.g.gain, va * clamp((chute - 3) / 9) * .34); if (this.nappes.foret) p(this.nappes.foret.gain, foret ? va * .55 : 0, .3); if (this.nappes.vent) p(this.nappes.vent.gain, va * (neon ? .04 : .10 + .55 * clamp(haut / 10)), .3);
    if (neon && !this.neon) { const c = this.c, g = c.createGain(), e = c.createBiquadFilter(), o = [[100, 'sawtooth', .5], [100.6, 'square', .25], [50, 'sine', .9]].map(([f, type, v]) => { const s = c.createOscillator(), k = c.createGain(); s.type = type; s.frequency.value = f; k.gain.value = v; s.connect(k); s.start(); return k; }); e.type = 'lowpass'; e.frequency.value = 1500; e.Q.value = 2; g.gain.value = 0; for (const k of o) k.connect(e); e.connect(g).connect(this.amb); this.neon = g; } if (this.neon) p(this.neon.gain, neon ? va * .022 * (haut > 4.5 ? .35 : 1) : 0, .3); // le secteur qui bourdonne dans les tubes
    if (!this.ru) { const s = this.c.createBufferSource(), e = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.bruit; s.loop = true; s.playbackRate.value = .6; e.type = 'bandpass'; e.frequency.value = 900; e.Q.value = .5; g.gain.value = 0; s.connect(e).connect(g).connect(this.amb); s.start(); this.ru = g; } p(this.ru.gain, va * .10 * clamp(1 - eau / 11) ** 2, .2);
    if (peur > .05 && va && t > this.tCoeur) { const d = 1.0 - .58 * peur; this.tCoeur = t + d; if (this.ok()) { this.ton(t, .16, 62, 40, .20 + .42 * peur); this.ton(t + .16, .14, 54, 36, .14 + .30 * peur); } }
  }
  souffler(t, d, f0, f1, vol, type = 'bandpass', q = 1, rev = 0) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruit; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.5, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(t, Math.random() * 2); s.stop(t + d + .05); }
  ton(t, d, f0, f1, vol, type = 'sine', rev = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * .7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } o.start(t); o.stop(t + d + .05); }
  ok() { return this.c && !this.muet && this.c.state === 'running'; } get T() { return this.c.currentTime; }
  /** Une marimba de bois : la voix du jeu. */
  bois(t, f, vol = .2, d = .32) { this.ton(t, d, f, f, vol, 'sine', .5); this.ton(t, d * .3, f * 3.93, f * 3.93, vol * .34, 'sine', .3); }

  frappe(mat, k, pan = 0) { if (!this.ok()) return; const t = this.T, v = .22 + .55 * k; if (mat === 'eau') { this.souffler(t, .30, 1500, 380, .34 * v + .06, 'bandpass', .8, .2); return; } if (mat === 'bois' || mat === 'ecorce') this.jouer('bois', v, rnd(.86, 1.05), .15, pan); else if (mat === 'roche') this.jouer('pierre', v * .8, rnd(.9, 1.1), .25, pan); else if (mat === 'metal') this.metal(v, pan); else if (mat === 'sable') this.jouer('terre', v * .9, rnd(.9, 1.15), .05, pan); else { this.jouer('terre', v, rnd(.78, 1.0), .05, pan); if (Math.random() < .6) this.jouer('feuille', v * .45, rnd(.9, 1.2), 0, pan); } this.ton(t, .11, 92, 48, .16 + .40 * k); }
  /** Une tôle qu'on frappe : la pierre pour l'attaque, deux partiels pour la caisse. */
  metal(v, pan = 0) { const t = this.T, f = rnd(150, 190); this.jouer('pierre', v * .5, rnd(.7, .85), .3, pan); this.ton(t, .42, f, f * .98, v * .20, 'triangle', .5); this.ton(t, .26, f * 2.76, f * 2.7, v * .07, 'sine', .5); }
  /** Le mur repoussé des mains : un coup sourd, puis l'air. */
  ejecte(mat, k) { if (!this.ok()) return; this.frappe(mat, .5 + .5 * k); this.souffler(this.T + .03, .42, 320, 1700, .14 + .18 * k, 'bandpass', 1.0, .15); }
  prise(mat, pan = 0) { if (!this.ok()) return; if (mat === 'metal') this.metal(.28, pan); else if (mat === 'roche') this.jouer('pierre', .30, rnd(1.0, 1.2), .2, pan); else if (mat === 'liane') { this.jouer('feuille', .5, .8, .1, pan); this.ton(this.T, .18, 180, 120, .12, 'triangle', .2); } else { this.jouer('bois', .34, rnd(1.05, 1.25), .1, pan); this.jouer('feuille', .20, rnd(1.0, 1.3), 0, pan); } }
  saut(k) { if (!this.ok()) return; const t = this.T; this.ton(t, .22, 78, 44, .34 + .3 * k); this.souffler(t, .30, 260, 1100, .10 + .16 * k, 'bandpass', 1.0, .1); }
  envol(k) { if (this.ok()) { this.souffler(this.T, .34, 420, 1500, .12 + .14 * k, 'bandpass', 1.0, .1); this.jouer('feuille', .35, .9); } }
  atterri(k, mat) { if (!this.ok()) return; const t = this.T; this.ton(t, .16, 88, 40, .20 + .5 * k); this.jouer(mat === 'bois' || mat === 'ecorce' ? 'bois' : mat === 'roche' || mat === 'metal' ? 'pierre' : 'terre', .3 + .5 * k, .75, .1); }
  plouf(k) { if (this.ok()) { const t = this.T; this.souffler(t, .55, 2200, 300, .30 + .3 * k, 'bandpass', .6, .3); this.ton(t, .2, 160, 60, .25 * k + .05); } }
  choc(k) { if (this.ok()) { this.jouer('corps', .3 + .3 * k, .8); this.jouer('bois', .4, .7, .1); } }
  rebond() { if (this.ok()) { const t = this.T; this.ton(t, .38, 110, 420, .30, 'sine', .3); this.ton(t, .30, 220, 840, .08, 'triangle', .3); } }
  /** Le pas d'un autre gorille, à d mètres, du côté pan. */
  pas(d, pan) { if (this.ok()) this.jouer('terre', .55 * clamp(1 - d / 14) ** 1.6, rnd(.6, .75), .1, pan); }
  touche(moi, chat) { if (!this.ok()) return; const t = this.T; this.jouer('corps', moi ? .9 : .35, .9, .2); if (moi) { this.jouer('cri', chat ? .45 : .75, chat ? 1.25 : 1, .5); (chat ? [392, 523, 659] : [330, 262, 196]).forEach((f, i) => this.bois(t + i * .09, f, .24)); } else this.bois(t, 294, .12); }
  perche() { if (this.ok()) { const t = this.T; [523, 659, 784].forEach((f, i) => this.bois(t + i * .06, f, .18, .5)); } }
  eteint() { if (this.ok()) { const t = this.T; [440, 330].forEach((f, i) => this.bois(t + i * .11, f, .20)); } }
  banane(n) { if (this.ok()) { const t = this.T, g = [0, 2, 4, 7, 9], f = 392 * 2 ** ((g[n % 5] + 12 * Math.floor(n / 5) * .5) / 12); this.bois(t, f, .24, .4); this.bois(t + .08, f * 1.5, .20, .5); } }
  valider() { if (this.ok()) { const t = this.T; this.bois(t, 440, .22); this.bois(t + .09, 660, .22, .4); } }
  bip(n) { if (this.ok()) this.bois(this.T, n ? 392 : 784, .28, n ? .2 : .6); }
  fanfare(g) { if (!this.ok()) return; const t = this.T + .1; (g ? [392, 523, 659, 784, 659, 784, 1047] : [392, 370, 349, 294]).forEach((f, i, l) => { this.bois(t + i * .13, f, .26, i === l.length - 1 ? 1.1 : .3); this.bois(t + i * .13, f / 2, .18, .4); }); if (g) this.jouer('cri', .5, 1.1, .6); }
}

// Chef d'orchestre : chargement, menus, entrées (caméra, téléphone, clavier), boucle de jeu, affichage.
import { borne, vers, doux, dist2, attendre } from './outils.js';
import { V, Rendu, QUALITE, ORDRE } from './rendu.js';
import { YEUX } from './monde.js';
import { CARTES } from './cartes.js';
import { Decor } from './decor.js';
import { DecorBati } from './batis.js';
import { DecorBackrooms } from './backrooms.js';
import { Gorilles, Bras } from './gorille.js';
import { Eclats } from './eclats.js';
import { Joueur } from './joueur.js';
import { Clavier } from './clavier.js';
import { Partie, BANANES } from './partie.js';
import { Vue } from './vue.js';
import { Son } from './son.js';
import { Corps } from './corps.js';
import { Camera, dessiner } from './pose.js';
import { Hote } from './lien.js';
import { Multi } from './multi.js';
import { Echauffement } from './echauffement.js';
import { essai, deviner, Reglage } from './reglage.js';

const $ = id => document.getElementById(id), page = document.body, params = new URLSearchParams(location.search), PAS = 1 / 120;
const memo = { lire: k => { try { return localStorage.getItem('perche-' + k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem('perche-' + k, v); } catch { } } };
const session = { lire: k => { try { return sessionStorage.getItem('perche-' + k); } catch { return '9'; } }, ecrire: (k, v) => { try { sessionStorage.setItem('perche-' + k, v); } catch { } } };
const son = new Son(), C = new Corps(geste), KB = new Clavier(); let R, M, decor, gorilles, bras, eclats, vue, J = null, P = null, mode = 'clavier', cam, hote, ech = null, points = null, enPause = false, verrou = null, dernierPoint = 0, demo = true;
const ou = () => page.dataset.ecran, ecran = n => { if (ou() === n) return; page.dataset.ecran = n; const f = document.querySelector(`#${n} button.grand, #${n} button`); if (f && n !== 'calibrage' && n !== 'jeu') f.focus({ preventScroll: true }); };
const fr = t => t.replace(/ ([:!?»;])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), relancer = (el, cl = 'va') => { el.classList.remove(cl); void el.offsetWidth; el.classList.add(cl); }, filme = () => mode !== 'clavier', choix = n => document.querySelector(`input[name=${n}]:checked`).value, avance = (k, t) => { $('ch-barre').style.transform = `scaleX(${Math.min(1, k)})`; if (t) $('ch-texte').textContent = t; };
const montre = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, duree = t => t < 60 ? `${t.toFixed(1).replace('.', ',')} s` : `${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s`, alea = () => 1 + Math.floor(Math.random() * 99999);

// ------------------------------------------------------------------ chargement
/** Personne ne joue derrière l'accueil : ce joueur-là n'est que la caméra, et les gorilles la regardent. */
const figurant = () => ({ monde: M, p: { x: 0, y: YEUX, z: 0 }, v: { x: 0, y: 0, z: 0 }, cap: 0, gel: 0, mains: [], ev: [], support: null, liane: null, vitesse: 0, placer() { }, pas() { } });
async function charger() {
  if (!document.createElement('canvas').getContext('webgl2')) { $('ch-texte').textContent = 'Ce navigateur ne sait pas afficher de 3D (WebGL 2). Essaie avec une version récente de Chrome, Edge ou Firefox.'; return; }
  try {
    avance(.05, 'Le terrain se monte'); await Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.load('700 20px Atkinson'), document.fonts.load('400 20px Atkinson')]).catch(() => { });
    carte = essai(); const force = params.get('qualite') || memo.lire('image'), auto = !QUALITE[force], su = memo.lire('auto'); qualite = auto ? QUALITE[su] ? su : deviner(carte) : force; R = new Rendu($('scene'), { ...QUALITE[qualite] }); R.taille(innerWidth, innerHeight); avance(.12); await attendre(10);
    await batir(choix('carte'), k => avance(.25 + .5 * (k || 0))); avance(.8, 'Les gorilles se réveillent'); await attendre(10); gorilles = new Gorilles(R, M); bras = new Bras(R, gorilles.G, gorilles.mat); eclats = new Eclats(R); vue = new Vue(R.camera, M); J = new Joueur(M); accueillir(); for (let i = 0; i < 400; i++) P.pas(1 / 60, null); P.ev.length = 0; tour(1 / 60); await prechauffer(); reglage = new Reglage(R, qualite, image);
    if (!carte.logiciel) { avance(.92, 'Réglage de l’image pour ta carte graphique'); await attendre(30); for (let i = 0; i < 6; i++) tour(1 / 60); const ok = reglage.eprouver(), i = ORDRE.indexOf(qualite), autre = !ok ? ORDRE[i - 1] : reglage.mesure.plein < 3.2 && !su ? ORDRE[i + 1] : null, essais = +(session.lire('essais') || 0);
      if (auto) { if (autre && essais < 3 && !('clavier' in page.dataset)) { memo.ecrire('auto', autre); session.ecrire('essais', essais + 1); location.reload(); return; } memo.ecrire('auto', autre && 'clavier' in page.dataset ? autre : qualite); } session.ecrire('essais', 0); } else reglage.taille(.5);
    $('carte').hidden = !carte.logiciel; image(1 / 60); avance(1); await attendre(60); choixImage(); ecran('titre'); if (params.get('salon') && !('clavier' in page.dataset)) multi.montrer(params.get('salon')); requestAnimationFrame(boucle);
  } catch (e) { console.error(e); $('ch-texte').textContent = 'Le chargement a échoué (' + (e.message || e) + '). Recharge la page.'; }
}
/** Monte un terrain. Rien ne bouge tant que ce n'est pas fini. */
async function batir(nom, pas) {
  const c = CARTES[nom]; P = null; demo = true; piste = null; decor?.oter(); R.ambiance(c.ambiance); M = new c.Monde(); M.nom = nom; decor = new (nom === 'backrooms' ? DecorBackrooms : M.bati ? DecorBati : Decor)(R, M, nom); await attendre(10); await decor.construire(pas); for (const o of [gorilles, vue, J]) if (o) o.monde = M;
}
let chantier = null, carteVoulue = 'combe';
/** Passe sur un autre terrain, et rend la main quand il est prêt. Deux demandes à la suite ne gardent que la dernière. */
function terrain(nom) {
  carteVoulue = CARTES[nom] ? nom : 'combe'; if (chantier || M.nom === carteVoulue) return chantier || Promise.resolve(); page.classList.add('chantier');
  return chantier = (async () => { try { while (M.nom !== carteVoulue) { $('ct-nom').textContent = CARTES[carteVoulue].nom; await attendre(30); await batir(carteVoulue); } } finally { chantier = null; } accueillir(); vue.net = true; vue.l = null; for (let i = 0; i < 200; i++) P.pas(1 / 60, null); P.ev.length = 0; tour(1 / 60); await prechauffer(); page.classList.remove('chantier'); })();
}
/** Compile les matières avant de jouer, pas en pleine course. */
async function prechauffer() { const g = bras.g.visible; bras.g.visible = true; if (R.composer) R.renderer.setRenderTarget(R.composer.renderTarget1); try { await R.renderer.compileAsync(R.scene, R.camera); } catch { } R.renderer.setRenderTarget(null); image(1 / 60); bras.g.visible = g; image(1 / 60); }
/** Derrière l'accueil, sept gorilles jouent tout seuls. */
function accueillir() { if (chantier) return; demo = true; P = new Partie({ monde: M, joueur: figurant(), mode: 'perche', niveau: 'normal', graine: alea(), autres: 6 }); P.tous = P.singes; P.cacheMoi = true; P.duree = Infinity; heros = P.singes[0]; bras.voir = false; vue.aller('titre'); }

// ------------------------------------------------------------------ boucle
let t0 = 0, qualite = 'moyenne', carte = null, reglage = null, calcul = 0, reste = 0, ralenti = 1;
/** Un temps de jeu : les corps avancent par pas de 1/120 s, l'image suit une fois. */
function tour(dt) {
  if (!P || chantier) return; if (!enPause) {
    reste += dt * ralenti; let n = 0; const e = ou(), joue = e === 'jeu' || e === 'calibrage'; if (demo) { const c = R.camera.position; Object.assign(P.j.p, { x: c.x, y: c.y, z: c.z }); heros = P.chats[0] || heros; }
    while (reste >= PAS) { if (n++ > 24) { reste = 0; break; } reste -= PAS; if (e === 'calibrage' && !ech?.libre) J.gel = Math.max(J.gel, .05); P.pas(PAS, demo ? null : joue ? entrees(PAS) : REPOS); if (!demo) { for (const q of J.ev) mouvement(q); J.ev.length = 0; } for (const q of P.ev) { multi.relayer(q); evenement(q); } P.ev.length = 0; }
  }
  const o = R.camera.position; vue.maj(enPause ? 0 : dt, J, vue.mode === 'jeu' ? null : heros?.p); bras.maj(dt, J, o, P.moi.chat); gorilles.maj(enPause ? 0 : dt, P.t, P, o); decor.maj(enPause ? 0 : dt, P.t, o, demo ? null : P); if (!enPause) { eclats.maj(dt * ralenti); R.maj(dt * ralenti); }
  R.fx.vitesse.value = vers(R.fx.vitesse.value, vue.mode === 'jeu' ? doux(5.5, 9, J.vitesse) : 0, 3, dt);
}
const REPOS = { mains: [{ x: 0, y: -1, z: 0 }, { x: 0, y: -1, z: 0 }], vire: 0, mou: true };
function image(dt) { R.dessiner(dt); }
function boucle(t) { requestAnimationFrame(boucle); pulser(t, true); }
/** voir : faux quand l'onglet est caché. À plusieurs, la partie avance quand même, sans image. */
function pulser(t, voir) {
  const brut = (t - t0) / 1000; t0 = t; if (brut <= 0) return; const d0 = performance.now(), dt = Math.min(brut, .12); if (filme() && ou() === 'jeu') surveiller(); tour(dt); multi.battre(t); if (!voir) return; image(dt); if (ou() === 'jeu' || multi.enPartie && ou() === 'pause') tableau(dt); else voiles(0, 0); bruits(); vues(t); calcul += (performance.now() - d0 - calcul) * .05; if (brut < 1) adapter(brut * 1000, t);
}
function adapter(ms, t) { reglage.suivre(ms, t); if (reglage.lent > 6 && qualite !== ORDRE[0]) { reglage.lent = 0; if (QUALITE[memo.lire('image')]) return; memo.ecrire('auto', ORDRE[ORDRE.indexOf(qualite) - 1]); alerte('Ton PC peine. Image plus légère au prochain lancement, ou tout de suite dans le menu pause.', 7000); } }
const NOMS = { legere: 'légère', basse: 'simple', moyenne: 'belle', haute: 'maximale' };
function mesures() { const d = R.renderer.domElement, i = reglage; return `Image ${NOMS[qualite]}, ${d.width} × ${d.height}, ${Math.round(i.fps)} par seconde (calcul ${calcul.toFixed(0)} ms, pires ${Math.round(i.pire)} ms). ` + (mode === 'pc' && cam?.ips ? `Caméra lue ${Math.round(cam.ips)} fois par seconde (${cam.sorte || '?'}, ${Math.round(cam.ms)} ms). ` : '') + `Carte : ${carte.nom || 'inconnue'}.`; }
function choixImage() { const v = memo.lire('image') || 'auto'; for (const x of document.querySelectorAll('input[name=image]')) { x.checked = x.value === v; x.onchange = () => { memo.ecrire('image', x.value); if (x.value === 'auto') memo.ecrire('auto', ''); session.ecrire('essais', 0); if (params.has('qualite')) { params.delete('qualite'); location.search = params; } else location.reload(); }; } }

// ------------------------------------------------------------------ affichage pendant la partie
const ecrire = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } }, H = Object.fromEntries(['h-gros', 'h-role', 'h-petit', 'h-etat', 'h-temps', 'h-bande', 'h-buste', 'h-prise', 'repere', 'rp-nom', 'alerte-chat', 'alerte-perche'].map(i => [i, $(i)])); let tetes = [];
const TETE = '<path class="or" d="M5 18 6 2 18 8zM35 18 34 2 22 8z"/><circle class="corps" cx="20" cy="21" r="15"/><path d="M9 24a11 9 0 0 1 22 0c0 6-5 10-11 10S9 30 9 24z" fill="#10261f" opacity=".72"/><circle cx="15" cy="20" r="4" fill="#fff"/><circle cx="25" cy="20" r="4" fill="#fff"/><circle cx="15.600" cy="20.500" r="1.900"/><circle cx="24.400" cy="20.500" r="1.900"/><path d="M16 29h8" stroke="#f7efd9" stroke-width="1.800" stroke-linecap="round"/>';
function preparerTableau() { H['h-bande'].replaceChildren(); tetes = P.mode === 'balade' ? [] : P.tous.map(q => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 40 40'); s.style.setProperty('--c', q.couleur || '#8d7664'); s.innerHTML = TETE + (q.moi ? '<circle class="tour" cx="20" cy="21" r="17.500"/>' : ''); s.classList.toggle('moi', !!q.moi); H['h-bande'].append(s); return [q, s, null]; }); for (const e of ['h-gros', 'h-role', 'h-petit']) H[e]._t = null; }
const voiles = (c, p) => { if (H['alerte-chat']._o !== c) H['alerte-chat'].style.opacity = H['alerte-chat']._o = c; if (H['alerte-perche']._o !== p) H['alerte-perche'].style.opacity = H['alerte-perche']._o = p; };
let peur = 0;
function tableau(dt) {
  const { moi } = P, b = P.mode === 'balade', n = P.souris.length - (moi.chat ? 0 : 1); ecrire(H['h-gros'], b ? montre(P.t) : montre(Math.ceil(P.reste))); H['h-temps'].classList.toggle('presse', !b && P.reste < 20); H['h-etat'].classList.toggle('chat', moi.chat); H['h-etat'].classList.toggle('perche', !!moi.abri);
  ecrire(H['h-role'], b ? 'Bananes' : moi.chat ? 'Chat' : moi.abri ? 'Perché' : 'Souris'); ecrire(H['h-petit'], b ? `${P.cueillies} sur ${P.bananes.length}${P.multi ? `, ${moi.panier} à toi` : ''}` : moi.abri ? `encore ${Math.max(1, Math.ceil(moi.abri.charge))} s` : P.mode === 'perche' ? `chat ${Math.round(moi.tChat)} s` : moi.chat ? n ? `${n} à attraper` : 'tous attrapés' : n ? `et ${n} ${n > 1 ? 'autres libres' : 'autre libre'}` : 'la dernière'); for (const l of tetes) if (l[2] !== l[0].chat) { l[2] = l[0].chat; l[1].classList.toggle('chat', l[2]); }
  const q = b ? null : P.proche(), danger = q && !moi.chat && !moi.abri && P.compte <= 0 && !P.fini ? borne(1 - (q.d - 1.5) / 11) : 0; peur = vers(peur, danger, 6, dt); voiles(+(peur ** 1.6 * .85).toFixed(3), moi.abri ? .6 : 0); reperer(q); if (P.multi) { const c = H.repere.classList; multi.nommer(R.camera, c.contains('va') && c.contains('vu') ? q?.q : null); } const las = J.force < .98 && (J.accroche || J.epuise || J.force < .6); H['h-prise'].classList.toggle('va', las); if (las) { H['h-prise'].firstElementChild.style.transform = `scaleX(${J.force.toFixed(3)})`; H['h-prise'].classList.toggle('bas', J.force < .35); } if (filme()) H['h-buste'].firstElementChild.style.transform = `translateX(${(C.vire * 4.6).toFixed(2)}rem)`;
}
const pt = V();
/** La flèche au bord de l'écran : le chat qui arrive, la souris à attraper ou la banane la plus proche. */
function reperer(q) {
  const el = H.repere; let c = null, nom = '', d = 0; if (P.mode === 'balade') { let s = 1e9; for (const o of P.bananes) { if (o.prise) continue; const e = Math.hypot(o.x - J.p.x, (o.y - J.p.y) * 1.3, o.z - J.p.z); if (e < s) { s = e; c = o; } } d = s; nom = `${Math.round(d)} m`; if (c) pt.set(c.x, c.y, c.z); } else if (q && !P.fini && (P.moi.chat ? P.compte <= 0 : q.d < 18)) { c = q.q; d = q.d; nom = P.moi.chat ? `${c.nom}, ${Math.round(d)} m` : c.nom; pt.set(c.p.x, c.p.y + .9, c.p.z); }
  el.classList.toggle('va', !!c); if (!c) return; el.classList.toggle('chat', !!c.chat); ecrire(H['rp-nom'], nom); const w = innerWidth, h = innerHeight; pt.applyMatrix4(R.camera.matrixWorldInverse); const derriere = pt.z > -.1, x = pt.x, y = pt.y; pt.applyMatrix4(R.camera.projectionMatrix); let u = pt.x, v = pt.y; const dedans = !derriere && Math.abs(u) < .94 && Math.abs(v) < .90; el.classList.toggle('vu', dedans);
  if (dedans) { el.style.transform = `translate(${((u * .5 + .5) * w).toFixed(1)}px,${((.5 - v * .5) * h - Math.min(70, h * .55 / Math.max(d, 1))).toFixed(1)}px)`; return; } const a = derriere ? Math.atan2(x, Math.max(-.6, Math.min(.6, y)) * .4) : Math.atan2(u, v); u = Math.sin(a) * .80; v = Math.cos(a) * .62; el.style.transform = `translate(${((u * .5 + .5) * w).toFixed(1)}px,${((.5 - v * .5) * h).toFixed(1)}px)`; el.firstElementChild.style.transform = `rotate(${a.toFixed(3)}rad)`;
}
let dernierPas = new Map();
function bruits() {
  const e = ou(), va = !enPause && (e === 'jeu' || e === 'fin' || e === 'calibrage'); son.ambiance(va ? { v: demo || vue.mode !== 'jeu' ? 0 : Math.hypot(J.v.x, J.v.y * .6, J.v.z), chute: -J.v.y, haut: J.pieds - M.sol(J.p.x, J.p.z), eau: M.ru(J.p.x, J.p.z), peur: e === 'jeu' ? peur : 0, foret: M.nature, neon: !!M.interieur } : {}, va); if (!va || demo) return; const oreille = J.cap + vue.tete.lacet;
  for (const s of P.singes) { const n = Math.floor(s.dist / .95); if (dernierPas.get(s) === n) continue; dernierPas.set(s, n); if (s.allure !== 'course') continue; const dx = s.p.x - J.p.x, dz = s.p.z - J.p.z, d = Math.hypot(dx, s.p.y - J.p.y, dz); if (d < 14) son.pas(d, (dx * Math.cos(oreille) + dz * Math.sin(oreille)) / Math.max(1, d)); }
}
let al = '', alT = 0; function alerte(m, d = 5000) { $('h-alerte').textContent = al = fr(m); clearTimeout(alT); alT = setTimeout(() => { if (al) $('h-alerte').textContent = al = ''; }, d); }
const mot = $('mot'), grand = $('grand'), poser = (el, t, s) => { el.textContent = fr(t); if (s) { const x = document.createElement('small'); x.textContent = fr(s); el.append(x); } relancer(el); }, dire = (t, d = 1.5, s = '', cl = '') => { if (isNaN(t)) $('lieu').classList.remove('va'); grand.className = cl; grand.style.setProperty('--d', d + 's'); poser(grand, t, s); }, lancerMot = (t, s = '') => poser(mot, t, s);
let lieuT = 0; function lieu(nom, aide = '', d = 6500) { $('l-nom').textContent = fr(nom); $('l-aide').textContent = fr(aide); $('lieu').classList.add('va'); clearTimeout(lieuT); lieuT = setTimeout(() => $('lieu').classList.remove('va'), d); }

/** Ce que font les mains et le corps du joueur. */
function mouvement(e) {
  const m = J.mains[e.main ?? 0], cote = e.main === undefined ? 0 : m.cote * .5, mat = e.matiere || 'terre'; ech?.evenement(e);
  switch (e.t) {
    case 'frappe': son.frappe(mat, e.force, cote); eclats.jeter(mat, e.x + J.f.x * .3, e.y + .05, e.z + J.f.z * .3, 3 + Math.round(e.force * 6), 1.4 + 2.2 * e.force); R.secousse = Math.max(R.secousse, .25 + .5 * e.force); break;
    case 'saut': son.saut(e.force); break;
    case 'prise': son.prise(mat, cote); { const q = m.q; if (q) eclats.jeter(mat, q.x, q.y, q.z, 5, 1.1, { haut: .3 }); } break;
    case 'hisse': case 'envol': son.envol(e.force ?? .4); break;
    case 'ejecte': son.ejecte(mat, e.force); eclats.jeter(mat, e.x, e.y, e.z, 6 + Math.round(e.force * 8), 2 + 2 * e.force, { haut: .5 }); R.secousse = Math.max(R.secousse, .5 + e.force); hote?.dire('bip'); break;
    case 'glisse': son.eteint(); lancerMot('Tes mains glissent', 'pose-toi pour reprendre des forces'); break;
    case 'choc': son.choc(e.force); R.secousse = Math.max(R.secousse, 1.6 * e.force); break;
    case 'rebond': son.rebond(); eclats.jeter('champignon', J.p.x, J.pieds, J.p.z, 8, 2.4); break;
    case 'atterri': son.atterri(e.force, mat); if (e.force > .15) eclats.jeter(mat, J.p.x + J.f.x * .7, J.pieds + .05, J.p.z + J.f.z * .7, Math.round(4 + e.force * 12), 1.5 + 2 * e.force); R.secousse = Math.max(R.secousse, 2.2 * e.force); break;
    case 'plouf': son.plouf(e.force); eclats.jeter('eau', J.p.x + J.f.x * .6, J.pieds + .2, J.p.z + J.f.z * .6, 16, 3, { haut: 1.4 }); break;
  }
}
/** Ce qui arrive dans la partie. */
function evenement(e) {
  if (e.t === 'touche') { const q = e.qui; eclats.jeter('chat', q.p.x, q.p.y + .7, q.p.z, 26, 4, { taille: .09, g: 5, large: .5 }); } if (demo || ech) return;
  switch (e.t) {
    case 'bip': son.bip(e.n); hote?.dire('bip'); dire(String(e.n), .9, e.n === 5 ? P.moi.chat ? 'Tu comptes, ils filent' : `${P.premier.nom} compte, file` : '', P.moi.chat ? 'chat' : ''); break;
    case 'partez': son.bip(0); son.sourd(false); if (P.mode === 'balade') { dire('Cueille', 1.3); break; } dire(P.moi.chat ? 'Attrape-les' : 'Le chat arrive', 1.3, '', 'chat'); son.musique('chasse'); break;
    case 'touche': {
      const n = e.reste, moi = e.qui.moi; son.touche(moi || e.par.moi, !moi);
      if (moi) { hote?.dire('jeu'); R.secousse = 3; dire('Tu es chat', 2, P.mode === 'perche' ? `${e.par.nom} t’attrape. Touche quelqu’un pour lui passer le rôle.` : `${e.par.nom} t’attrape. Chasse avec les autres.`, 'chat'); eclats.jeter('chat', J.p.x + J.f.x, J.p.y - .1, J.p.z + J.f.z, 24, 3, { taille: .06, g: 4, large: .8 }); }
      else if (e.par.moi) { hote?.dire('bip'); R.secousse = 1; lancerMot(`${e.qui.nom} est chat`, P.mode === 'perche' ? 'Sauve-toi' : n ? `encore ${n} à attraper` : ''); }
      else lancerMot(`${e.par.nom} touche ${e.qui.nom}`, P.mode === 'contagion' && !P.moi.chat ? n > 1 ? `vous êtes encore ${n}` : 'il ne reste que toi' : ''); break;
    }
    case 'perche': son.perche(); lancerMot('Perché', 'cinq secondes'); break;
    case 'eteint': if (e.moi) { son.eteint(); lancerMot('La lanterne s’éteint', 'change de perchoir'); } break;
    case 'banane': if (!e.par.moi) { eclats.jeter('banane', e.b.x, e.b.y, e.b.z, 14, 2.4, { g: 4 }); lancerMot(`${e.par.nom} en cueille une`, `${e.n} sur ${P.bananes.length}`); break; } son.banane(e.n); hote?.dire('bip'); eclats.jeter('banane', e.b.x, e.b.y, e.b.z, 14, 2.4, { g: 4 }); lancerMot(`${e.n} sur ${P.bananes.length}`); break;
    case 'chat': son.touche(e.qui.moi, !e.qui.moi); if (e.qui.moi) dire('Tu es chat', 2, 'Le chat est parti, tu prends sa place.', 'chat'); else lancerMot(`${e.qui.nom} devient chat`, 'le chat est parti'); break;
    case 'remplace': preparerTableau(); multi.oter(); lancerMot(`${e.parti} s’en va`, `${e.qui.nom} prend sa place`); break;
    case 'retire': preparerTableau(); multi.oter(); lancerMot(`${e.parti} s’en va`, P.tous.length > 1 ? '' : 'il ne reste que toi'); if (P.tous.length < 2 && !P.fini) setTimeout(() => { if (multi.enPartie && P.tous.length < 2 && !P.fini) auSalon(); }, 2200); break;
    case 'fin': finir(P.resultat); break;
  }
}

// ------------------------------------------------------------------ fin de partie
const stats = l => { const z = $('f-stats'); z.replaceChildren(); for (const [a, b] of l) for (const [t, k] of [[a, ''], [b, 'n']]) { const x = document.createElement('span'); x.textContent = fr(String(t)); x.className = k; z.append(x); } }; let suite = () => partir(), heros = null, tardif = 0;
/** Garde le meilleur résultat. Rend l'ancien record, et vrai s'il est battu. */
function record(cle, v, petit) { if (M.nom !== 'combe') cle = M.nom + '-' + cle; const a = memo.lire('record-' + cle), m = a === null || a === '' ? null : +a, bat = m === null || (petit ? v < m : v > m); if (bat) memo.ecrire('record-' + cle, v); return [m, bat]; }
function finir(r) {
  const { moi } = P, niveau = choix('niveau'), touche = [['Distance', `${Math.round(J.parcouru)} m`], ['Point le plus haut', `${J.hautMax.toFixed(1).replace('.', ',')} m`], ['Plus long saut', `${J.sautMax.toFixed(1).replace('.', ',')} s en l’air`]]; let titre, texte, plus = []; ecrire($('f-quand'), { contagion: 'Contagion', perche: 'Chat perché', balade: 'Balade' }[r.mode] + (r.mode === 'balade' ? '' : P.multi ? `, ${P.tous.length} gorilles` : `, ${niveau}`) + `, ${CARTES[M.nom].nom.toLowerCase()}`);
  const suit = (m, bat, dit) => m === null ? 'Premier résultat enregistré.' : bat ? `Record battu : il était à ${dit(m)}.` : `Ton record tient : ${dit(m)}.`;
  if (P.multi) [titre, texte, plus] = verdict(r);
  else if (r.mode === 'balade') { const [m, b] = record('balade', r.t, true); titre = duree(r.t); texte = `Les ${P.bananes.length} bananes sont cueillies. ` + suit(m, b, duree); }
  else if (r.mode === 'perche') { const [m, b] = record('perche-' + niveau, moi.tChat, true); titre = r.gagne ? 'Tu gagnes' : `${r.rang}e sur ${P.tous.length}`; texte = (moi.tChat ? `Tu as été chat ${duree(moi.tChat)}. ` : 'Personne ne t’a mis la main dessus. ') + suit(m, b, d => d ? duree(d) : 'zéro seconde'); plus = [['Gorilles touchés', P.touches]]; }
  else if (P.role === 'chat') { const n = P.singes.length - r.libres; if (r.gagne) { const [m, b] = record('chat-' + niveau, r.t, true); titre = 'Tous attrapés'; texte = `En ${duree(r.t)}. ` + suit(m, b, duree); } else { titre = r.libres > 1 ? `${r.libres} souris t’échappent` : 'Une souris t’échappe'; texte = `${n} sur ${P.singes.length} attrapées en deux minutes trente.`; } plus = [['Touchées de ta main', P.touches]]; }
  else { const v = moi.chat ? moi.tenu : r.t, [m, b] = record('souris-' + niveau, v, false); titre = !moi.chat ? r.libres > 1 ? 'Toujours libre' : 'Dernière souris' : r.rang === 1 ? 'Dernière souris' : `${r.rang}e sur ${P.tous.length}`; texte = `Tu as tenu ${duree(v)}. ` + suit(m, b, duree); plus = [['Gorilles touchés ensuite', P.touches]]; }
  $('f-titre').textContent = fr(titre); $('f-texte').textContent = fr(texte); stats([...plus, ...touche]); $('b-suite').textContent = 'Rejouer'; suite = () => partir(); const autre = P.multi ? null : r.mode === 'contagion' ? P.role === 'chat' ? 'souris' : 'chat' : null; $('b-autre').hidden = !autre; if (autre) { $('b-autre').textContent = autre === 'chat' ? 'Jouer le chat' : 'Jouer la souris'; $('b-autre').onclick = () => { son.valider(); cocher('role', autre); partir(); }; } $('f-bras').textContent = filme() && (!P.multi || multi.hote) ? 'Lève les deux bras pour rejouer.' : '';
  if (P.multi) { if (multi.hote) { suite = () => multi.lancer(); $('b-autre').hidden = false; $('b-autre').textContent = 'Retour au salon'; $('b-autre').onclick = () => { son.valider(); auSalon(); }; } else { suite = auSalon; $('b-suite').textContent = 'Retour au salon'; $('f-bras').textContent = fr(`${multi.nomHote} peut relancer la partie.`); } }
  const l = r.ordre && (P.multi || !(r.mode === 'contagion' && P.role === 'chat')) ? r.ordre : null; $('f-ordre').hidden = !l; if (l) $('f-ordre').replaceChildren(...l.map((x, i) => { const li = document.createElement('li'); li.className = x.q.moi ? 'moi' : ''; for (const [tag, txt, c] of [['b', i + 1, ''], ['i', '', ''], ['span', x.q.nom, ''], ['span', r.mode === 'balade' ? `${x.tenu} ${x.tenu > 1 ? 'bananes' : 'banane'}` : r.mode === 'perche' ? `chat ${Math.round(x.tenu)} s` : x.tient ? 'libre' : P.multi && x.q === P.premier ? 'premier chat' : montre(x.tenu), 't']]) { const y = document.createElement(tag); y.textContent = txt; y.className = c; if (tag === 'i') y.style.setProperty('--c', x.q.couleur || '#8d7664'); li.append(y); } return li; }));
  const bien = r.mode === 'balade' || r.gagne; dire(r.mode === 'balade' ? 'Tout est cueilli' : r.reste === 0 || P.t < P.duree ? 'Partie finie' : 'Temps écoulé', 2); son.fanfare(bien); ralenti = .35; const p = P; tardif = setTimeout(() => { ralenti = 1; if (P !== p || !(ou() === 'jeu' || P.multi && ou() === 'pause')) return; liberer(); multi.oter(); bras.voir = false; P.cacheMoi = true; heros = [...P.singes].sort((a, b) => b.joie - a.joie || dist2(a.p, J.p) - dist2(b.p, J.p))[0] || null; if (heros) heros.joie = 99; vue.aller('fin'); page.classList.remove('souris'); son.musique('accueil'); ecran('fin'); }, 2300);
}

/** Le titre et le texte de fin, quand on joue à plusieurs. Pas de record : les adversaires changent à chaque fois. */
function verdict(r) {
  const { moi } = P, a = r.ordre.find(x => x.q.moi), exaequo = r.ordre.filter(x => x.tenu === a.tenu).length > 1, place = r.gagne ? exaequo ? 'Premier ex æquo' : 'Tu gagnes' : `${r.rang}e sur ${r.ordre.length}`, touches = [['Gorilles touchés', P.touches]];
  if (r.mode === 'balade') return [place, `Les ${P.bananes.length} bananes sont cueillies en ${duree(r.t)}.`, [['Dans ton panier', a.tenu]]];
  if (r.mode === 'perche') return [place, a.tenu ? `Tu as été chat ${duree(a.tenu)}.` : 'Personne ne t’a mis la main dessus.', touches];
  if (P.role === 'chat') return r.gagne ? ['Tous attrapés', `Il ne reste aucune souris au bout de ${duree(r.t)}.`, touches] : [r.libres > 1 ? `${r.libres} souris t’échappent` : 'Une souris t’échappe', `${r.ordre.length - 1 - r.libres} sur ${r.ordre.length - 1} attrapées en deux minutes trente.`, touches];
  return [!moi.chat ? r.libres > 1 ? 'Toujours libre' : 'Dernière souris' : r.rang === 1 ? 'Dernière souris' : place, `Tu as tenu ${duree(a.tenu)}.`, touches];
}

// ------------------------------------------------------------------ entrées
const touches = {}, T = {}; let capture = false, clic = false;
/** Les mains à cet instant : celles que lit la caméra, ou celles que le clavier remue. */
function entrees(dt) {
  if (P.fini) return REPOS; if (filme()) return { mains: C.mains, vire: C.vire, tete: C.tete }; const k = (...l) => l.some(c => touches[c]); T.avant = k('ArrowUp', 'KeyW', 'KeyZ'); T.arriere = k('ArrowDown', 'KeyS'); T.gauche = k('KeyA', 'KeyQ'); T.droite = k('KeyD'); T.tourneG = k('ArrowLeft'); T.tourneD = k('ArrowRight'); T.saut = k('Space'); T.prend = clic || k('KeyE'); return KB.lire(dt, T, J, capture);
}
let vuAl = ''; function surveiller() {
  const vieux = performance.now() - dernierPoint; if (vieux > 600) C.calme(1 / 60); const m = vieux > 1500 ? (mode === 'telephone' ? 'Le téléphone n’envoie plus rien' : 'La caméra ne répond plus') : !C.vu ? 'Je ne te vois plus' : C.cadre === 'pres' ? 'Tu es trop près de la caméra' : C.cadre === 'tete' ? 'Ta tête sort de l’image' : ''; if (m !== vuAl) { vuAl = m; $('h-alerte').textContent = m; }
}
function lirePoints(d) { points = d; dernierPoint = performance.now(); C.lire(d.wl, d.lm, d.asp, d.t); if (ou() === 'calibrage') ech?.suivre(); }
function geste(e) { const s = ou(); if (e !== 'bras') return; if (s === 'calibrage' && ech?.brasLeves) apresGestes(); else if (s === 'salon' && filme() && multi.hote && multi.tousPrets) $('s-lancer').click(); else if (s === 'pause') pause(false); else if (s === 'fin' && performance.now() - tFin > 1500) $('b-suite').click(); }
let tFin = 0; new MutationObserver(() => { if (ou() === 'fin') tFin = performance.now(); }).observe(page, { attributes: true, attributeFilter: ['data-ecran'] });
addEventListener('keydown', e => {
  if (e.target.matches?.('input:not([type=radio])')) { if (e.code === 'Escape') e.target.blur(); return; } if (e.repeat) { if (touches[e.code]) e.preventDefault(); return; } if (chantier) return; const s = ou(); if (e.key.toLowerCase() === 'm') { muet(); return; } if (e.code === 'Escape' || (e.key.toLowerCase() === 'p' && ['jeu', 'pause'].includes(s))) { if (s === 'jeu') pause(true); else if (s === 'pause') pause(false); else if (['regles', 'telephone', 'calibrage'].includes(s) || (['fin', 'salon'].includes(s) && !multi.actif)) revenir(); return; }
  if (s !== 'jeu' || filme()) return; touches[e.code] = true; if (/Arrow|Space|Key[WASDQZ]/.test(e.code)) e.preventDefault();
});
const relacher = () => { for (const k in touches) touches[k] = false; clic = false; }; addEventListener('keyup', e => { touches[e.code] = false; }); addEventListener('blur', relacher);
// la souris, une fois prise par le jeu, tourne la tête ; son bouton tenu, les mains s'accrochent
const saisir = () => { if (filme() || capture || !matchMedia('(pointer:fine)').matches) return; try { $('scene').requestPointerLock?.()?.catch?.(() => { }); } catch { } }, liberer = () => { if (capture) { voulu = true; document.exitPointerLock(); } }; let voulu = false;
document.addEventListener('pointerlockchange', () => { const a = capture; capture = document.pointerLockElement === $('scene'); if (a && !capture && !voulu && ou() === 'jeu') pause(true); voulu = false; }); $('scene').addEventListener('pointerdown', e => { if (ou() !== 'jeu' || filme()) return; clic = true; saisir(); }); $('scene').addEventListener('contextmenu', e => e.preventDefault()); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { clic = false; });
addEventListener('mousemove', e => { if (capture && ou() === 'jeu' && Math.abs(e.movementX) < 400) { KB.dx += e.movementX; KB.dy += e.movementY; } });
let souris = 0; addEventListener('pointermove', () => { if (capture) return; page.classList.add('souris'); clearTimeout(souris); souris = setTimeout(() => page.classList.remove('souris'), 2200); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ou() === 'jeu') pause(true); if (son.c && !enPause) document.hidden ? son.c.suspend() : son.c.resume(); if (!document.hidden && filme() && ou() !== 'titre') veiller(); });
son.musique('accueil'); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!enPause) son.demarrer(); }, { capture: true });

// ------------------------------------------------------------------ vignettes caméra
const pip = $('pip'), pipX = pip.getContext('2d'), cal = $('cal-vue'), calX = cal.getContext('2d'); let vT = 0;
function vues(t) { if (t - vT < 32 || !filme()) return; vT = t; const s = ou(), v = mode === 'pc' ? $('video') : null, vieux = performance.now() - dernierPoint > 700, o = { axe: '#5ff2c8' }; if (s === 'calibrage') { dessiner(calX, cal.width, cal.height, v, vieux ? null : points, o); $('cal-info').textContent = mode === 'pc' ? (cam?.ips ? `${Math.round(cam.ips)} lectures par seconde${cam.ips < 14 && ech?.n ? '. C’est peu : ferme les autres onglets, ou passe par le téléphone.' : ''}` : 'Démarrage de la lecture du corps') : 'Points reçus du téléphone'; } else if (s === 'jeu') dessiner(pipX, pip.width, pip.height, v, vieux ? null : points, o); }

// ------------------------------------------------------------------ parcours
async function veiller() { try { verrou = await navigator.wakeLock?.request('screen'); } catch { } }
const AIDES = { souris: 'Un gorille est chat, et chaque souris touchée chasse avec lui. Reste libre le plus longtemps possible.', chat: 'Tu es chat. Touche les six souris en deux minutes trente : chacune chasse ensuite avec toi.', perche: 'Un seul chat à la fois. Un perchoir allumé te protège cinq secondes, puis sa lanterne s’éteint.', balade: `${BANANES} bananes à cueillir, du sol aux passerelles. Personne ne te poursuit.` };
function presenter() { const m = choix('mode'); $('c-role').hidden = m !== 'contagion'; $('c-niveau').hidden = m === 'balade'; $('c-aide').textContent = fr(AIDES[m === 'contagion' ? choix('role') : m] + ' ' + CARTES[choix('carte')].aide); }
const cocher = (n, v) => { const r = document.querySelector(`input[name=${n}][value="${v}"]`); if (r) { r.checked = true; memo.ecrire(n, v); } presenter(); };
function nettoyer() { clearTimeout(tardif); multi.oter(); ralenti = 1; enPause = false; relacher(); KB.vider(); reste = 0; peur = 0; vuAl = al = ''; $('h-alerte').textContent = ''; mot.classList.remove('va'); grand.classList.remove('va'); $('lieu').classList.remove('va'); dernierPas = new Map(); voiles(0, 0); }
/** Lance la partie choisie. */
function partir() {
  if (chantier || M.nom !== choix('carte')) return void terrain(choix('carte')).then(partir); nettoyer(); ech = null; demo = false; page.classList.toggle('filme', filme()); const m = choix('mode'); bras.teindre(null); P = new Partie({ monde: M, joueur: J, mode: m, role: choix('role'), niveau: choix('niveau'), graine: +(params.get('graine') || 0) || alea() }); bras.voir = true; hote?.dire('jeu'); veiller(); preparerTableau(); vue.aller('jeu'); vue.net = true; ecran('jeu'); saisir();
  const comment = filme() ? 'Frappe le sol d’une main puis de l’autre pour courir. Au mur, tire des deux mains pour t’éjecter.' : 'Z pour courir, souris pour regarder, Espace pour sauter. Garde le clic enfoncé pour t’accrocher, puis Espace pour t’éjecter.';
  if (m === 'balade') { son.musique('accueil'); son.sourd(false); lieu('Balade', `La flèche montre la banane la plus proche. ${comment}`); } else { son.musique('accueil'); son.sourd(true); lieu(m === 'perche' ? 'Chat perché' : 'Contagion', (P.moi.chat ? 'Tu comptes jusqu’à cinq, puis tu touches les autres de la main. ' : m === 'perche' ? 'Quand le chat arrive, monte sur un perchoir à la lanterne allumée. ' : 'Éloigne-toi du chat, prends de la hauteur. ') + comment, 5200); }
}
/** Lâche la caméra et le téléphone : retour au clavier. */
function debrancher() { cam?.fermer(); hote?.fermer(); hote = null; points = null; mode = 'clavier'; page.classList.remove('filme'); verrou?.release?.().catch(() => { }); verrou = null; }
function accueil() { multi.quitter(); nettoyer(); liberer(); son.c?.resume(); son.musique('accueil'); son.sourd(false); ech = null; debrancher(); accueillir(); poserTextes(); ecran('titre'); terrain(choix('carte')); }
/** Les gestes sont appris : la partie commence, ou le salon attend. */
function apresGestes() { if (!multi.actif) return partir(); multi.dire({ pret: true, moyen: mode }); auSalon(); }
/** Un pas en arrière : le salon si on y est entré, l'accueil sinon. */
function revenir() { if (!multi.actif) return accueil(); if (ou() !== 'regles') debrancher(); multi.dire({ pret: true, moyen: mode }); auSalon(); }

// ------------------------------------------------------------------ à plusieurs
let battement = null; const poserTextes = () => { const a = multi.actif; $('p-titre').textContent = a ? 'La partie continue' : 'Pause'; $('p-note').hidden = !a; $('b-recommencer').hidden = a && !multi.hote; $('b-recommencer').textContent = a ? 'Arrêter la partie' : 'Recommencer la partie'; document.querySelectorAll('[data-accueil]').forEach(b => { b.textContent = b.closest('#salon') ? 'Quitter le salon' : !a ? 'Retour à l’accueil' : b.closest('#erreur') ? 'Retour au salon' : 'Quitter le salon'; }); };
function auSalon() { nettoyer(); liberer(); son.c?.resume(); son.musique('accueil'); son.sourd(false); ech = null; if (!demo) accueillir(); page.classList.remove('filme'); poserTextes(); ecran('salon'); multi.afficher(); }
/** Une manche commence, lancée ici ou par l'hôte. */
function jouerMulti(p) {
  nettoyer(); ech = null; demo = false; page.classList.toggle('filme', filme()); P = p; bras.teindre(P.moi.couleur); bras.voir = true; hote?.dire('jeu'); veiller(); poserTextes(); preparerTableau(); vue.aller('jeu'); vue.net = true; ecran('jeu'); saisir();
  if (!battement) try { battement = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }))); battement.onmessage = () => { if (document.hidden && multi.enPartie) pulser(performance.now(), false); }; } catch { } // un onglet caché n'a plus d'images : ce métronome prend le relais
  const m = P.mode, comment = filme() ? '' : `${multi.hote ? '' : 'Clique dans l’image pour regarder à la souris. '}Z pour courir, Espace pour sauter. Garde le clic enfoncé pour t’accrocher, puis Espace pour t’éjecter.`; son.musique('accueil'); son.sourd(m !== 'balade');
  lieu({ contagion: 'Contagion', perche: 'Chat perché', balade: 'Balade' }[m], (m === 'balade' ? 'Celui qui cueille le plus de bananes gagne. ' : P.moi.chat ? 'Tu comptes jusqu’à cinq, puis tu touches les autres de la main. ' : `${P.premier.nom} est chat. ${m === 'perche' ? 'Monte sur un perchoir à la lanterne allumée quand il arrive. ' : 'Prends de la hauteur. '}`) + comment, 6500);
}
const multi = new Multi({ son, memo, fr, alerte, monde: () => M, joueur: () => J, partie: () => P, graine: () => +(params.get('graine') || 0) || alea(), jouer: jouerMulti, salon: auSalon, auSalon: () => ou() === 'salon', terrain,
  moyen: m => { if (m === 'clavier') { debrancher(); auSalon(); } else { debrancher(); poserTextes(); m === 'pc' ? jouerPC() : jouerTel(); } },
  perdu: (texte, encore) => { nettoyer(); liberer(); debrancher(); ech = null; accueillir(); poserTextes(); erreur('La liaison est coupée', fr(texte), encore); } });
function pause(oui) { if (multi.enPartie) { if (oui === (ou() === 'pause')) return; relacher(); if (oui) { liberer(); $('mesures').textContent = mesures(); } ecran(oui ? 'pause' : 'jeu'); if (!oui) saisir(); return; } if (oui === enPause) return; enPause = oui; relacher(); if (oui) { liberer(); $('mesures').textContent = mesures(); } ecran(oui ? 'pause' : 'jeu'); if (!oui) saisir(); t0 = performance.now(); if (son.c) oui ? son.c.suspend() : son.c.resume(); }
function erreur(titre, texte, encore) { $('e-titre').textContent = titre; $('e-texte').textContent = texte; $('e-encore').onclick = encore; ecran('erreur'); }
const CAUSES = { NotAllowedError: ['La caméra est bloquée', 'Le navigateur a refusé l’accès. Clique sur l’icône de caméra ou de cadenas dans la barre d’adresse, autorise la caméra, puis réessaie.'], NotFoundError: ['Aucune caméra trouvée', 'Branche une webcam, ou joue avec le téléphone comme caméra.'], NotReadableError: ['La caméra est déjà prise', 'Une autre application l’utilise (visioconférence, enregistrement). Ferme-la, puis réessaie.'] };
let cameras = [], iCam = -1, piste = null;
async function jouerPC(id) {
  son.demarrer(); mode = 'pc'; C.reset(); calibrer(); $('cal-titre').textContent = 'Ouverture de la caméra'; $('cal-aide').textContent = 'Le navigateur te demande l’autorisation.';
  try { cam = cam || new Camera($('video'), lirePoints); cam.essais = params.get('lecture') ? [params.get('lecture').split('-')] : R.q.direct ? [['CPU', 'lite'], ['GPU', 'lite']] : null; await cam.ouvrir({ id: id || memo.lire('camera') || undefined }); if (mode !== 'pc') return cam.fermer(); cameras = await Camera.liste(); $('cal-camera').hidden = cameras.length < 2; const act = cam.flux.getVideoTracks()[0]?.getSettings?.().deviceId; iCam = cameras.findIndex(c => c.deviceId === act); $('cal-titre').textContent = 'Préparation de la lecture du corps'; $('cal-aide').textContent = 'Quelques secondes la première fois.'; await cam.demarrer(params.get('lecteur') || 'full'); if (mode === 'pc') ech?.afficher(); }
  catch (e) { console.error(e); cam?.fermer(); if (mode !== 'pc') return; const c = CAUSES[e.name] || (e.message === 'camera-absente' ? ['Caméra indisponible ici', 'Ce navigateur ne donne pas accès à la caméra. Il faut une adresse en https et un navigateur récent.'] : ['La lecture du corps n’a pas démarré', String(e.message || e)]); erreur(...c, () => jouerPC(id)); }
}
function jouerTel() {
  son.demarrer(); mode = 'telephone'; C.reset(); ecran('telephone'); $('tel-etat').textContent = 'Ouverture de la liaison'; hote?.fermer();
  hote = new Hote(async (e, d) => {
    if (e === 'ouvert') { $('tel-code').textContent = d; const u = new URL('telephone.html', location.href); u.search = ''; u.searchParams.set('c', d); if (params.get('relais')) u.searchParams.set('relais', params.get('relais')); window.adresseTel = u.href; const { default: qr } = await import('../vendor/qrcode.mjs'), q = qr(0, 'M'); q.addData(u.href); q.make(); $('tel-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('tel-etat').textContent = 'En attente du téléphone'; }
    else if (e === 'relie') { $('tel-etat').textContent = 'Téléphone relié'; son.valider(); if (ou() === 'telephone') { calibrer(); ech?.afficher(); } } else if (e === 'points') lirePoints(d);
    else if (e === 'perdu') { if (ou() === 'calibrage') ecran('telephone'); $('tel-etat').textContent = 'Téléphone déconnecté, il va réessayer'; } else if (e === 'erreur' && ou() === 'telephone') $('tel-etat').textContent = d + ' Vérifie la connexion, ou joue avec la caméra du PC.';
  }); hote.ouvrir();
}
/** Un pied d'arbre dégagé, sans branche au-dessus, pour apprendre à grimper. Sans arbre, un mur avec du champ derrière soi. */
function piedArbre() { const l = []; if (M.bati) { for (const o of M.blocs) if (o.y > (M.interieur ? 4.5 : 5) && o.bas < 0) for (let k = 0; k < 4; k++) for (let c = -.6; c < .7; c += .3) { const p = M.contre(o, k, .75, c * (k & 1 ? o.lx : o.lz)), n = { x: Math.cos(p.a), z: Math.sin(p.a) }, y = M.sol(p.x, p.z); if (M.mouille(p.x, p.z) || M.interieur && M.plafond(p.x, p.z, y + 1) < 6 || !M.degage(p, { x: p.x + n.x * 6, z: p.z + n.z * 6 }, .5) || M.appui(p.x, p.z, y + 5, .7).y > y + .3) continue; l.push({ x: p.x, z: p.z, cap: Math.atan2(-n.x, n.z), n: Math.hypot(p.x, p.z) }); } return l.sort((a, b) => a.n - b.n)[0]; }
  for (const t of M.arbres) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, d = M.rTronc(t, t.y + 1) + .75, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, y = M.sol(x, z); if (M.mouille(x, z) || M.appui(x, z, y + 5, .7).y > y + .3) continue; l.push({ x, z, cap: Math.atan2(t.x - x, -(t.z - z)), n: Math.hypot(x, z) + Math.abs(y - M.sol(x + Math.cos(a), z + Math.sin(a))) * 20 }); } return l.sort((a, b) => a.n - b.n)[0]; }
/** La plus longue ligne droite sans arbre ni eau, pour apprendre à courir. */
function allee() { let m = null; for (const p of M.sols) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = Math.sin(a), z = -Math.cos(a); let d = 0; while (d < 24 && !M.mouille(p.x + x * (d + 2), p.z + z * (d + 2)) && M.degage({ x: p.x + x * d, z: p.z + z * d }, { x: p.x + x * (d + 2), z: p.z + z * (d + 2) }, .7)) d += 2; if (!m || d > m.d) m = { x: p.x, z: p.z, cap: a, d }; if (d >= 24) return m; } return m; }
/** Les gestes s'apprennent dans la forêt, devant quatre gorilles qui regardent. */
function calibrer() {
  if (chantier) return void chantier.then(calibrer); nettoyer(); demo = false; bras.teindre(null); son.musique('accueil'); son.sourd(false); P = new Partie({ monde: M, joueur: J, mode: 'balade', graine: alea(), autres: 4 }); P.bananes = []; bras.voir = true; vue.aller('jeu'); vue.net = true; ecran('calibrage'); const d = piste ||= allee();
  ech = new Echauffement(C, J, { pret: () => { if (ou() === 'calibrage') apresGestes(); }, valider: () => { son.valider(); hote?.dire('bip'); }, place: n => { const a = n === 'Grimper' || n === 'S’éjecter' ? piedArbre() : null; if (a) J.placer(a.x, a.z, a.cap); else if (n === 'Courir') J.placer(d.x, d.z, d.cap); J.sansPrise = !a; vue.net = true; } });
}

if (!('clavier' in page.dataset)) { $('b-pc').onclick = () => jouerPC(); $('b-tel').onclick = jouerTel; $('b-multi').onclick = () => { son.demarrer(); multi.montrer(); }; } $('b-clavier').onclick = () => { son.demarrer(); mode = 'clavier'; partir(); }; $('b-regles').onclick = $('s-regles').onclick = () => ecran('regles'); $('b-suite').onclick = () => { son.valider(); suite(); }; $('cal-passer').onclick = () => apresGestes(); $('b-reprendre').onclick = () => pause(false); $('b-pause').onclick = () => pause(true); $('b-recommencer').onclick = () => { if (multi.actif) return multi.arreter(); son.c?.resume(); partir(); };
$('cal-camera').onclick = () => { iCam = (iCam + 1) % cameras.length; memo.ecrire('camera', cameras[iCam].deviceId); jouerPC(cameras[iCam].deviceId); };
const texteSon = () => { $('b-son').textContent = son.muet ? 'Remettre le son' : 'Couper le son'; $('b-musique').textContent = son.sansMusique ? 'Remettre la musique' : 'Couper la musique'; $('b-muet').classList.toggle('non', son.muet); $('b-muet').title = son.muet ? 'Remettre le son (M)' : 'Couper le son (M)'; $('b-muet').setAttribute('aria-pressed', son.muet); };
const muet = () => { son.couper(!son.muet); texteSon(); }; $('b-son').onclick = $('b-muet').onclick = muet; $('b-musique').onclick = () => { son.couperMusique(!son.sansMusique); memo.ecrire('musique', son.sansMusique ? 'non' : 'oui'); texteSon(); }; if (memo.lire('musique') === 'non') son.couperMusique(true); texteSon();
$('b-plein').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
document.querySelectorAll('[data-retour]').forEach(b => b.onclick = revenir); document.querySelectorAll('[data-accueil]').forEach(b => b.onclick = () => b.closest('#erreur') ? revenir() : accueil()); for (const n of ['carte', 'niveau', 'mode', 'role']) { const v = params.get(n) || memo.lire(n), r = v && document.querySelector(`input[name=${n}][value="${v}"]`); if (r) r.checked = true; document.querySelectorAll(`input[name=${n}]`).forEach(i => i.addEventListener('change', () => { cocher(n, i.value); if (n === 'carte' && M) terrain(i.value); })); } presenter();
let rT = 0; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => R?.taille(innerWidth, innerHeight), 120); });
window.jeu = { get J() { return J; }, get P() { return P; }, get R() { return R; }, get monde() { return M; }, get vue() { return vue; }, get C() { return C; }, get cam() { return cam; }, get ech() { return ech; }, get son() { return son; }, get bras() { return bras; }, get reglage() { return reglage; }, get mode() { return mode; }, set mode(v) { mode = v; }, get demo() { return demo; }, get heros() { return heros; }, get KB() { return KB; }, get multi() { return multi; }, set capture(v) { capture = v; }, terrain, tour, image, tableau, lirePoints, partir, accueil, calibrer, pause, touches };
charger();

// Jouer à plusieurs : l'écran du salon, le lancement d'une manche, et ce qui circule pendant qu'on joue.
import { borne } from './outils.js';
import { NOMS } from './bande.js';
import { Partie, Reflet } from './partie.js';
import { SalonHote, SalonInvite, PLACES, propre, lireCode } from './salon.js';
import { paquet, ouvrir } from './etat.js';
import { CARTES } from './cartes.js';
import { decrireMoi, decrireSinge } from './ami.js';
import { V } from './rendu.js';

const $ = id => document.getElementById(id), COULEURS = NOMS.map(n => n[1]), CADENCE = 1000 / 31, choix = n => document.querySelector(`input[name=${n}]:checked`)?.value;
const JEUX = { contagion: 'Contagion', perche: 'Chat perché', balade: 'Balade' }, MOYENS = { clavier: 'clavier', telephone: 'téléphone', pc: 'caméra' }, REFUS = { plein: 'Ce salon est complet.', version: 'Vous n’avez pas la même version du jeu. Rechargez la page tous les deux.' };

export class Multi {
  /** io : ce que main.js prête. monde(), joueur(), partie(), jouer(partie, premiereFois), salon(), perdu(texte, revenir), moyen(m), terrain(nom), son, memo, fr, alerte */
  constructor(io) { this.io = io; this.S = null; this.manche = 0; this.foisChat = new Map(); this.tEnvoi = 0; this.attente = null; this.noms = new Map(); this.brancher(); }
  get actif() { return !!this.S; } get hote() { return !!this.S?.hote; }
  /** Une manche se joue sur ce PC. */
  get enPartie() { return !!this.S && !!this.io.partie()?.multi; }
  get nomHote() { return this.S?.joueurs.find(j => j.id === 0)?.nom || 'l’hôte'; }

  // ------------------------------------------------------------------ l'écran
  brancher() {
    const { memo } = this.io; $('s-nom').value = memo.lire('nom') || ''; $('s-nom').onchange = () => { const n = propre($('s-nom').value); $('s-nom').value = n; memo.ecrire('nom', n); }; $('s-code').oninput = () => { $('s-code').value = lireCode($('s-code').value); };
    $('s-ouvrir').onclick = () => this.ouvrir(); $('s-rejoindre').onsubmit = e => { e.preventDefault(); this.rejoindre($('s-code').value); }; $('s-lancer').onclick = () => { if (this.hote) this.lancer(); };
    $('s-copier').onclick = async () => { try { await navigator.clipboard.writeText(this.lien); $('s-copier').textContent = 'Lien copié'; } catch { $('s-lien').hidden = false; $('s-lien').value = this.lien; $('s-lien').select(); } setTimeout(() => { $('s-copier').textContent = 'Copier le lien'; }, 2500); };
    for (const n of ['s-carte', 's-mode', 's-taille', 's-vides', 's-niveau', 's-premier']) { const v = memo.lire(n), r = v && document.querySelector(`input[name=${n}][value="${v}"]`); if (r) r.checked = true; document.querySelectorAll(`input[name=${n}]`).forEach(i => i.addEventListener('change', () => { memo.ecrire(n, i.value); this.afficher(); this.annoncer(); if (n === 's-carte') this.io.terrain(i.value); })); }
    addEventListener('pagehide', () => this.quitter()); // on ferme l'onglet : les autres le savent tout de suite
    document.querySelectorAll('input[name=s-moyen]').forEach(i => i.addEventListener('change', () => { this.dire({ pret: i.value === 'clavier', moyen: i.value }); this.io.moyen(i.value); }));
  }
  get lien() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('salon', this.S.code); const r = new URLSearchParams(location.search).get('relais'); if (r) u.searchParams.set('relais', r); return u.href; }
  dire(plus) { this.S?.moi(plus); }
  etat(t, mal = false) { $('s-etat').textContent = this.io.fr(t); $('s-etat').classList.toggle('mal', mal); }
  occuper(oui) { for (const i of ['s-ouvrir', 's-entrer', 's-nom', 's-code']) $(i).disabled = oui; }
  /** Ouvre l'écran, avec le code d'une invitation s'il y en a un. */
  montrer(code = '') { this.etat(''); this.occuper(false); if (code) $('s-code').value = lireCode(code); this.afficher(); this.io.salon(); (code ? $('s-nom').value ? $('s-entrer') : $('s-nom') : $('s-nom').value ? $('s-ouvrir') : $('s-nom')).focus({ preventScroll: true }); }

  get reglages() { const n = +(this.recus?.taille ?? choix('s-taille')) || 7; return this.recus || { carte: choix('s-carte'), mode: choix('s-mode'), taille: n, vides: choix('s-vides'), niveau: choix('s-niveau'), premier: choix('s-premier') }; }
  afficher() {
    const S = this.S, dedans = !!S && S.id !== null && S.joueurs.length > 0; $('s-entree').hidden = dedans; $('s-dedans').hidden = !dedans; if (!dedans) return; const { fr } = this.io, h = S.hote, r = this.reglages, L = S.joueurs, prets = L.filter(j => j.pret), ordis = r.vides === 'ordi' ? Math.max(0, r.taille - prets.length) : 0, total = prets.length + ordis;
    $('s-lecode').textContent = S.code; if (h) { S.places = r.taille; document.querySelectorAll('input[name=s-taille]').forEach(i => { i.disabled = +i.value < L.length; }); }
    const place = (id, nom, note, c) => { const li = document.createElement('li'), p = document.createElement('i'), n = document.createElement('span'), t = document.createElement('small'); li.className = c; if (id !== null) p.style.setProperty('--c', COULEURS[id]); n.textContent = nom; t.textContent = note; li.append(p, n, t); return li; };
    const l = L.map(j => place(j.id, j.nom + (j.id === S.id ? ' (toi)' : ''), [!j.pret ? `règle ${j.moyen === 'telephone' ? 'son téléphone' : 'sa caméra'}` : j.enJeu ? 'en pleine partie' : MOYENS[j.moyen], j.id === 0 ? 'hôte' : j.ms != null ? `${j.ms} ms` : ''].filter(Boolean).join(', '), j.pret ? '' : 'attend')), libres = NOMS.map((_, i) => i).filter(i => !L.some(j => j.id === i));
    for (let i = L.length; i < r.taille; i++) { const id = libres[i - L.length]; l.push(r.vides === 'ordi' ? place(id, NOMS[id][0], 'ordinateur', 'libre') : place(null, 'Place libre', '', 'libre')); } $('s-places').replaceChildren(...l); $('s-compte').textContent = fr(`${L.length} ${L.length > 1 ? 'joueurs' : 'joueur'}, ${r.taille} places`);
    $('s-reglages').hidden = !h; $('s-resume').hidden = h; $('s-c-niveau').hidden = !ordis; $('s-c-premier').hidden = r.mode === 'balade' || !ordis; if (!h) $('s-resume').textContent = fr([JEUX[r.mode], CARTES[r.carte].nom.toLowerCase(), r.vides === 'ordi' ? `places vides tenues par l’ordinateur, niveau ${r.niveau}` : 'places vides laissées libres'].join(', ') + '.');
    const absents = L.filter(j => !j.pret), b = $('s-lancer'), seul = total < 2; b.hidden = !h; b.disabled = seul || !L[0].pret; b.textContent = fr(absents.length && !seul ? `Lancer sans ${absents.map(j => j.nom).join(' ni ')}` : 'Lancer la partie');
    $('s-info').textContent = fr(h ? seul ? 'Il faut au moins deux gorilles. Donne le code à quelqu’un, ou laisse l’ordinateur prendre les places vides.' : L.length < 2 ? 'Donne ce code aux autres joueurs, ou envoie-leur le lien.' : '' : this.enJeu ? `Une partie est en cours. Tu entres à la prochaine.` : `${this.nomHote} lance la partie quand tout le monde est là.`);
    document.querySelectorAll('input[name=s-moyen]').forEach(i => { i.checked = i.value === (S.joueur(S.id)?.moyen || 'clavier'); });
  }
  /** L'hôte tient la liste, tout le monde l'affiche. */
  annoncer() { if (!this.hote) return; for (const j of this.S.joueurs) j.ms = this.S.liens.get(j.id)?.ms ?? null; this.S.dire({ k: 'salon', joueurs: this.S.joueurs, reglages: this.reglages, enJeu: this.enPartie && !this.io.partie().fini }); }

  // ------------------------------------------------------------------ entrer, sortir
  ouvrir() {
    this.io.son.demarrer(); this.quitter(); this.recus = null; this.etat('Ouverture du salon'); this.occuper(true); $('s-nom').onchange();
    const S = this.S = new SalonHote($('s-nom').value, this.reglages.taille, (quoi, v) => {
      if (this.S !== S) return; switch (quoi) {
        case 'ouvert': this.occuper(false); this.etat(''); this.ouvert = true; this.afficher(); this.io.terrain(this.reglages.carte); break;
        case 'erreur': if (!this.ouvert) { this.quitter(); this.occuper(false); this.afficher(); this.etat(v, true); } break;
        case 'liste': if (v.arrive) { this.io.son.valider(); if (this.enPartie) this.io.alerte(`${v.arrive.nom} attend dans le salon`, 4000); } this.afficher(); this.annoncer(); break;
        case 'parti': { const P = this.io.partie(); if (this.enPartie && !P.fini) P.quitter(v.id, this.jeu.vides === 'ordi'); this.afficher(); this.annoncer(); break; }
        case 'ordre': this.ecouter(v.id, v.m); break;
        case 'octets': this.suivre(v.b, v.id); break;
      }
    }); this.ouvert = false; S.ouvrir(); clearInterval(this.tic); this.tic = setInterval(() => { this.annoncer(); if (this.io.auSalon()) this.afficher(); }, 3000);
  }
  rejoindre(code) {
    code = lireCode(code); if (code.length !== 5) { this.etat('Le code a cinq caractères.', true); $('s-code').focus(); return; } this.io.son.demarrer(); this.quitter(); this.etat('Recherche du salon'); this.occuper(true); $('s-nom').onchange(); this.enJeu = false;
    const S = this.S = new SalonInvite($('s-nom').value, code, (quoi, v) => {
      if (this.S !== S) return; const rater = t => { this.S = null; this.recus = null; this.occuper(false); this.afficher(); this.etat(t, true); }; switch (quoi) {
        case 'entre': this.occuper(false); this.etat(''); this.io.son.valider(); break;
        case 'erreur': rater(v); break; case 'refus': rater(REFUS[v] || 'L’entrée est refusée.'); break;
        case 'perdu': { const n = this.nomHote; this.S = null; this.recus = null; this.oter(); this.io.perdu(`${n} a fermé le salon, ou la liaison est coupée.`, () => { this.montrer(code); this.rejoindre(code); }); break; }
        case 'ordre': this.obeir(v); break;
        case 'octets': this.suivre(v, null); break;
      }
    }); S.ouvrir();
  }
  quitter() { clearInterval(this.tic); const S = this.S; this.S = null; this.recus = null; this.enJeu = false; this.oter(); S?.fermer(); }

  // ------------------------------------------------------------------ une manche
  /** L'hôte compose la bande et donne le départ à ceux qui sont prêts. */
  async lancer() {
    const S = this.S; await this.io.terrain(this.reglages.carte); if (this.S !== S || !S) return; const r = this.jeu = { ...this.reglages }, L = S.joueurs.filter(j => j.pret), pris = i => L.some(j => j.id === i), libres = NOMS.map((_, i) => i).filter(i => !pris(i)).sort((a, b) => !!S.joueur(a) - !!S.joueur(b) || a - b), ordis = r.vides === 'ordi' ? libres.slice(0, Math.max(0, r.taille - L.length)) : []; if (L.length + ordis.length < 2 || !pris(0)) return this.io.salon();
    // le premier chat change à chaque manche : celui qui l'a été le moins souvent, au hasard s'ils sont plusieurs
    const sort = l => l[Math.floor(Math.random() * l.length)], n = j => this.foisChat.get(j) || 0; let premier = null; if (r.mode !== 'balade') { if (r.premier === 'ordi' && ordis.length) premier = sort(ordis); else { const m = Math.min(...L.map(n)); const j = sort(L.filter(j => n(j) === m)); this.foisChat.set(j, m + 1); premier = j.id; } }
    const fiche = (id, nom, humain) => ({ id, nom, couleur: COULEURS[id], humain }), equipe = [...L.map(j => fiche(j.id, j.nom, true)), ...ordis.map(i => fiche(i, NOMS[i][0], false))]; this.manche = (this.manche + 1) & 255; for (const j of S.joueurs) j.enJeu = j.pret; this.envoyes = new Map();
    const P = new Partie({ monde: this.io.monde(), joueur: this.io.joueur(), mode: r.mode, niveau: r.niveau, graine: this.io.graine(), equipe: { moi: equipe.find(e => e.id === 0), autres: equipe.filter(e => e.id !== 0), premier } }), J = P.j, ou = q => q.moi ? { x: J.p.x, y: J.pieds, z: J.p.z, cap: J.cap } : { ...q.p, cap: q.cap };
    const m = { k: 'depart', manche: this.manche, carte: r.carte, mode: r.mode, niveau: r.niveau, premier, equipe: P.tous.map(q => { const e = equipe.find(e => e.id === q.id); return { id: e.id, nom: e.nom, humain: e.humain, ...ou(q) }; }), bananes: P.bananes.map(b => [b.x, b.y, b.z]) }; for (const j of L) if (j.id) S.dire(m, j.id); this.io.jouer(P); this.annoncer();
  }
  /** L'hôte arrête tout et ramène chacun au salon. */
  arreter() { if (!this.hote) return; for (const j of this.S.joueurs) j.enJeu = false; this.S.dire({ k: 'arret' }); this.io.salon(); this.annoncer(); }
  get tousPrets() { return !!this.S && this.S.joueurs.every(j => j.pret); }
  /** Ce qu'un invité demande à l'hôte. */
  ecouter(id, m) { const P = this.io.partie(); if (!this.enPartie) return; const q = P.qui(id); if (!q?.distant || !q.humain) return; if (m.k === 'touche') P.reclamer(q, P.qui(m.qui)); else if (m.k === 'banane') P.reclamerBanane(q, m.i); }
  /** Ce que l'hôte annonce à un invité. */
  obeir(m) {
    const S = this.S; switch (m.k) {
      case 'salon': if (!Array.isArray(m.joueurs) || !m.reglages) return; S.joueurs = m.joueurs.filter(j => NOMS[j?.id]).map(j => ({ ...j, nom: propre(j.nom) })); this.recus = { carte: CARTES[m.reglages.carte] ? m.reglages.carte : 'combe', mode: JEUX[m.reglages.mode] ? m.reglages.mode : 'contagion', taille: borne(Math.round(+m.reglages.taille) || 7, 2, PLACES), vides: m.reglages.vides === 'ordi' ? 'ordi' : 'rien', niveau: ['facile', 'normal', 'difficile'].includes(m.reglages.niveau) ? m.reglages.niveau : 'normal' }; this.enJeu = !!m.enJeu; this.afficher(); if (this.io.auSalon()) this.io.terrain(this.recus.carte); break;
      case 'depart': if (!JEUX[m.mode] || !Array.isArray(m.equipe)) return; m.equipe = m.equipe.filter(e => NOMS[e?.id]).map(e => ({ ...e, nom: propre(e.nom), humain: !!e.humain })); if (!m.equipe.some(e => e.id === S.id)) return; this.manche = m.manche; this.io.terrain(m.carte).then(() => { if (this.S === S && this.manche === m.manche) this.io.jouer(new Reflet({ monde: this.io.monde(), joueur: this.io.joueur(), depart: m, id: S.id, couleurs: COULEURS })); }); break;
      case 'arret': if (!this.enPartie) this.manche = -1; else { this.io.salon(); this.io.son.eteint(); } break;
      case 'ev': { const P = this.io.partie(); if (this.enPartie && m.manche === this.manche) P.apprendre({ ...m.e, nom: m.e.nom && propre(m.e.nom), parti: m.e.parti && propre(m.e.parti) }); break; }
    }
  }
  /** Des positions arrivent. L'hôte sait de qui, et n'accepte d'un invité que son propre gorille. */
  suivre(tampon, de) {
    const P = this.io.partie(), d = this.enPartie && ouvrir(tampon); if (!d || d.manche !== this.manche) return; const t = performance.now() / 1000;
    if (de !== null) { const e = d.etats[0], q = P.qui(de); if (e && q?.distant) { e.brut[0] = de; q.recevoir(e, t); } return; } if (d.jeu) P.caler(d.jeu); for (const e of d.etats) { const q = P.qui(e.id); if (q?.distant) q.recevoir(e, t); }
  }
  /** Envoie les positions, une trentaine de fois par seconde. t : l'heure en millisecondes. */
  battre(t) {
    if (!this.enPartie || t - this.tEnvoi < CADENCE) return; this.tEnvoi = Math.max(this.tEnvoi + CADENCE, t - CADENCE); const S = this.S, P = this.io.partie(); if (!S.hote) { for (const m of P.demandes) S.dire(m); P.demandes.length = 0; S.envoyer(paquet(this.manche, [decrireMoi(P.moi)])); return; }
    const jeu = { t: P.t, compte: P.compte, charges: P.mode === 'perche' ? P.monde.perchoirs.map(o => o.charge) : [] }, miens = [decrireMoi(P.moi), ...P.singes.filter(s => !s.distant).map(decrireSinge)], amis = P.singes.filter(s => s.distant && s.frais);
    for (const [id, l] of S.liens) { if (!S.joueur(id)?.enJeu) continue; const vus = this.envoyes.get(id) || this.envoyes.set(id, new Map()).get(id), neufs = amis.filter(a => a.id !== id && vus.get(a) !== a.frais); for (const a of neufs) vus.set(a, a.frais); l.envoyer(paquet(this.manche, [...miens, ...neufs.map(a => a.frais)], jeu)); }
  }
  /** L'hôte répète à tous ce qui vient de se passer chez lui. */
  relayer(e) {
    if (!this.hote || !this.enPartie) return; let m = null; switch (e.t) {
      case 'touche': m = { par: e.par.id, qui: e.qui.id }; break; case 'banane': m = { i: e.b.i, par: e.par.id }; break; case 'eteint': case 'allume': m = { o: e.o.n }; break; case 'chat': m = { qui: e.qui.id }; break; case 'remplace': m = { qui: e.qui.id, nom: e.qui.nom, parti: e.parti }; break; case 'retire': m = { id: e.id, parti: e.parti }; break;
      case 'fin': { const R = this.io.partie().resultat; for (const j of this.S.joueurs) j.enJeu = false; m = { temps: R.t, libres: R.libres, ordre: R.ordre.map(x => ({ id: x.q.id, tenu: x.tenu, tient: x.tient })) }; break; }
    } if (m) { this.S.dire({ k: 'ev', manche: this.manche, e: { t: e.t, ...m } }); if (e.t === 'fin') this.annoncer(); }
  }

  // ------------------------------------------------------------------ les noms au-dessus des têtes
  /** montre : le gorille déjà nommé par la flèche, qu'on ne nomme pas deux fois. */
  nommer(camera, montre) {
    const P = this.io.partie(), M = this.io.monde(), t = performance.now(), vus = new Set(); if (this.enPartie) for (const q of P.singes) {
      if (!q.humain) continue; vus.add(q); let n = this.noms.get(q); if (!n) { const el = document.createElement('b'); el.textContent = q.nom; el.style.setProperty('--c', q.couleur); $('noms').append(el); n = { el, t: 0, voit: false }; this.noms.set(q, n); }
      const d = camera.position.distanceTo(p.set(q.p.x, q.p.y + 1.45, q.p.z)); if (t > n.t) { n.t = t + 150 + Math.random() * 50; n.voit = d < 32 && M.voit(camera.position, p); } p.applyMatrix4(camera.matrixWorldInverse); const devant = p.z < -.4; p.applyMatrix4(camera.projectionMatrix); const va = devant && n.voit && q !== montre && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05;
      n.el.classList.toggle('va', va); n.el.classList.toggle('chat', q.chat); if (va) n.el.style.transform = `translate(${((p.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - p.y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${borne(1.15 - d / 45, .62, 1).toFixed(2)})`;
    } for (const [q, n] of this.noms) if (!vus.has(q)) { n.el.remove(); this.noms.delete(q); }
  }
  oter() { for (const n of this.noms.values()) n.el.remove(); this.noms.clear(); }
}
const p = V();

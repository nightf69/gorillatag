// Le salon : une étoile de liaisons directes. L'hôte est au centre, chaque invité n'est relié qu'à lui.
//   Deux voies par invité. Les ordres (JSON) arrivent tous, dans l'ordre. Les positions (octets) partent à la volée : un paquet perdu est oublié.
import { conf, nouveauCode, texteErreur } from './lien.js';
import { NOMS } from './bande.js';

const PRE = 'perche-salon-', SILENCE = 6, ATTENTE = 14;          // secondes sans nouvelles avant de couper ; secondes pour entrer
export const VERSION = 1, PLACES = NOMS.length, LONG = 12;       // une place par gorille de la bande : son nom, sa couleur
export const propre = n => Array.from(String(n ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, LONG).join('');
export const lireCode = t => { const m = String(t).match(/salon=([a-z0-9]{5})/i); return (m ? m[1] : String(t).replace(/[^a-z0-9]/gi, '')).toUpperCase().slice(0, 5); };
/** Le relais de PeerJS sert quand deux box refusent de se parler directement. */
const reglage = () => { const o = conf(); if (o.config.iceServers.length) o.config.iceServers.push({ urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }); return o; };
const ici = () => performance.now() / 1000;

class Liaison {
  /** on(quoi, valeur) : 'ouverte', 'ordre', 'octets' ou 'close' */
  constructor(c, on) {
    this.c = c; this.vu = ici(); this.ms = null; this.finie = false; const fin = () => { if (this.finie) return; this.finie = true; on('close'); };
    c.on('open', () => { const v = this.v = c.peerConnection.createDataChannel('positions', { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); v.binaryType = 'arraybuffer'; v.onmessage = e => { this.vu = ici(); on('octets', e.data); }; on('ouverte'); });
    c.on('data', m => { this.vu = ici(); if (!m || typeof m !== 'object') return; if (m.k === 'ping') this.dire({ k: 'pong', t: m.t }); else if (m.k === 'pong') this.ms = Math.round((ici() - m.t) * 1000); else on('ordre', m); }); c.on('close', fin); c.on('error', fin);
  }
  dire(m) { if (this.c.open) try { this.c.send(m); } catch (e) { console.error(e); } }
  envoyer(b) { const v = this.v; if (v?.readyState === 'open' && v.bufferedAmount < 30000) v.send(b); }
  fermer() { this.finie = true; try { this.c.close({ flush: true }); } catch { } setTimeout(() => this.c.close(), 300); }
}

/** Chez celui qui ouvre le salon. on : 'ouvert', 'liste', 'ordre' (id, message), 'octets' (id, tampon), 'parti' (joueur), 'erreur' (texte) */
export class SalonHote {
  constructor(nom, places, on) { this.hote = true; this.id = 0; this.on = on; this.places = places; this.code = nouveauCode(); this.liens = new Map(); this.joueurs = [{ id: 0, nom: propre(nom) || NOMS[0][0], pret: true, moyen: 'clavier', enJeu: false }]; }
  ouvrir() {
    const p = this.p = new window.Peer(PRE + this.code, reglage()); p.on('open', () => this.on('ouvert')); p.on('connection', c => this.accueillir(c)); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { if (this.p === p) p.reconnect(); } catch { } }, 1500); });
    p.on('error', e => { if (e.type === 'unavailable-id') { this.code = nouveauCode(); p.destroy(); this.ouvrir(); } else if (e.type !== 'peer-unavailable') this.on('erreur', texteErreur(e)); }); clearInterval(this.tic); this.tic = setInterval(() => this.veiller(), 1000);
  }
  joueur(id) { return this.joueurs.find(j => j.id === id); }
  accueillir(c) {
    let j = null; const l = new Liaison(c, (quoi, v) => {
      if (quoi === 'ouverte') {
        const refus = c.metadata?.v !== VERSION ? 'version' : this.joueurs.length >= this.places ? 'plein' : null, id = Array.from({ length: PLACES }, (_, i) => i).find(i => !this.joueur(i)); if (refus || id === undefined) { l.dire({ k: 'refus', motif: refus || 'plein' }); setTimeout(() => l.fermer(), 400); return; }
        j = { id, nom: propre(c.metadata?.nom) || NOMS[id][0], pret: true, moyen: 'clavier', enJeu: false }; this.joueurs.push(j); this.joueurs.sort((a, b) => a.id - b.id); this.liens.set(id, l); l.dire({ k: 'bienvenue', id }); this.on('liste', { arrive: j });
      } else if (!j) return;
      else if (quoi === 'ordre') { if (v.k === 'moi') { if (v.nom !== undefined) j.nom = propre(v.nom) || NOMS[j.id][0]; j.pret = !!v.pret; j.moyen = ['clavier', 'telephone', 'pc'].includes(v.moyen) ? v.moyen : 'clavier'; this.on('liste', {}); } else this.on('ordre', { id: j.id, m: v }); }
      else if (quoi === 'octets') this.on('octets', { id: j.id, b: v });
      else if (quoi === 'close') this.oter(j);
    });
  }
  oter(j) { if (this.joueur(j.id) !== j) return; this.liens.get(j.id)?.fermer(); this.liens.delete(j.id); this.joueurs = this.joueurs.filter(x => x !== j); this.on('parti', j); }
  veiller() { for (const [id, l] of [...this.liens]) { if (ici() - l.vu > SILENCE) this.oter(this.joueur(id)); else l.dire({ k: 'ping', t: ici() }); } }
  /** Change quelque chose chez l'hôte lui-même. */
  moi(plus) { Object.assign(this.joueurs[0], plus); if ('nom' in plus) this.joueurs[0].nom = propre(plus.nom) || NOMS[0][0]; this.on('liste', {}); }
  dire(m, id = null) { for (const [i, l] of this.liens) if (id === null || i === id) l.dire(m); }
  fermer() { clearInterval(this.tic); this.dire({ k: 'ferme' }); const p = this.p; this.p = null; for (const l of this.liens.values()) l.fermer(); this.liens.clear(); setTimeout(() => p?.destroy(), 600); }
}

/** Chez un invité. on : 'entre', 'ordre' (message), 'octets' (tampon), 'refus' (motif), 'perdu', 'erreur' (texte, sorte) */
export class SalonInvite {
  constructor(nom, code, on) { this.hote = false; this.id = null; this.on = on; this.nom = propre(nom); this.code = code; this.joueurs = []; }
  ouvrir() {
    const p = this.p = new window.Peer(reglage()); let fini = false; const rater = (t, s) => { if (fini || !this.p) return; fini = true; this.fermer(); this.on('erreur', t, s); }; this.delai = setTimeout(() => rater('Le salon ne répond pas. Le réseau de l’un de vous bloque peut-être la liaison directe.', 'delai'), ATTENTE * 1000);
    p.on('error', e => { if (this.id === null) rater(e.type === 'peer-unavailable' ? 'Aucun salon ouvert avec ce code.' : texteErreur(e), e.type); });
    p.on('open', () => {
      if (this.l) return; const l = this.l = new Liaison(p.connect(PRE + this.code, { reliable: true, serialization: 'json', metadata: { v: VERSION, nom: this.nom } }), (quoi, v) => {
        if (quoi === 'ordre') { if (v.k === 'bienvenue') { this.id = v.id; fini = true; clearTimeout(this.delai); this.on('entre'); } else if (v.k === 'refus') { fini = true; this.fermer(); this.on('refus', v.motif); } else if (v.k === 'ferme') this.perdre(); else this.on('ordre', v); }
        else if (quoi === 'octets') this.on('octets', v); else if (quoi === 'close') { if (this.id === null) rater('Le salon n’a pas voulu ouvrir la liaison.', 'close'); else this.perdre(); }
      }); this.tic = setInterval(() => { if (this.id !== null && ici() - l.vu > SILENCE) this.perdre(); }, 1000);
    });
  }
  perdre() { if (!this.p) return; this.fermer(); this.on('perdu'); }
  joueur(id) { return this.joueurs.find(j => j.id === id); }
  dire(m) { this.l?.dire(m); } envoyer(b) { this.l?.envoyer(b); }
  moi(plus) { const j = this.joueur(this.id); this.dire({ k: 'moi', pret: j?.pret ?? true, moyen: j?.moyen ?? 'clavier', ...plus }); if (j) Object.assign(j, plus); }
  fermer() { clearInterval(this.tic); clearTimeout(this.delai); const p = this.p; this.p = null; this.l?.fermer(); setTimeout(() => p?.destroy(), 600); }
}

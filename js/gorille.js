// Les gorilles : ceux qu'on voit autour de soi, faits de quelques morceaux articulés, et les deux bras du joueur devant l'œil.
import * as THREE from 'three';
import { borne, mel, vers, ecart, doux, hasard } from './outils.js';
import { V, matiere, AMB } from './rendu.js';
import { Tas, T, fois, GRAIN as K, GLSL_GRAIN } from './tas.js';

const POIL = 0, PEAU = 1, BLANC = 2, NOIR = 3, ROSE = 4, VENTRE = 5;      // ce que porte chaque facette
const CHAT = T('#ff7414'), MOI = T('#463d39');
const r0 = hasard(77), lum = (k = .10) => 1 + (r0() - .5) * 2 * k, teinte = (sorte, l = 1, k = .10) => () => [l * lum(k), sorte, 0];

/** La matière commune : pelage teinté par gorille, rayures orange quand il est chat. aF : couleur du poil et part de chat. */
function pelage() {
  return matiere(new THREE.MeshLambertMaterial(), { cle: 'pelage', sommet: v => v.replace('#include <common>', '#include <common>\nattribute vec3 aG, color; attribute vec4 aF; varying vec3 vG, vK, vP; varying vec4 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG; vK = color; vF = aF; vP = position;'),
    point: f => f.replace('#include <common>', '#include <common>\nuniform float uT; varying vec3 vG, vK, vP; varying vec4 vF;' + GLSL_GRAIN).replace('#include <color_fragment>', `#include <color_fragment>
      float s = floor( vK.y + .5 ), chat = vF.w, bande = step( .52, fract( vG.y * 3.6 + .20 * sin( vG.x * 9. ) + .10 * hg( floor( vG.xy * 12. ) ) ) ); vec3 poil = mix( vF.rgb, mix( vec3( 1., .26, .02 ), vec3( .42, .075, .005 ), bande * .85 ), chat ), c = poil;
      if ( s > .5 && s < 1.5 ) c = mix( mix( vec3( .105, .066, .056 ), vF.rgb, .08 ), vec3( .30, .125, .07 ), chat ); else if ( s > 1.5 && s < 2.5 ) c = mix( vec3( .92, .90, .82 ), vec3( 1., .95, .20 ), chat ); else if ( s > 2.5 && s < 3.5 ) c = vec3( .012 ); else if ( s > 3.5 && s < 4.5 ) c = vec3( .95, .40, .36 ); else if ( s > 4.5 ) c = mix( mix( vF.rgb, vec3( .5, .45, .38 ), .45 ), vec3( 1., .72, .42 ), chat );
      diffuseColor.rgb = grain( c * vK.x, vec3( vG.xy, s < .5 || s > 4.5 ? 5. : 6. ) ); float lueur = s > 1.5 && s < 2.5 ? .25 + chat * .9 : chat * .30;`).replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * lueur + diffuseColor.rgb * vec3( 1., .8, .5 ) * pow( 1. - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3. ) * .5;\n#include <opaque_fragment>') });
}
const membre = (r0, r1, r2, sorte = POIL, n = 7) => { const t = new Tas(); t.tube([{ x: 0, y: .04, z: 0, r: r0 * .6 }, { x: 0, y: 0, z: 0, r: r0 }, { x: 0, y: -.45, z: 0, r: r1 }, { x: 0, y: -.92, z: 0, r: r2 }, { x: 0, y: -1.02, z: 0, r: r2 * .6 }], n, teinte(sorte), K.poil, { bouts: 3, forme: (a, i, j) => 1 + ((j * 7 + i * 3) % 5 - 2) * .03 }); return t.geo(); };

/** Les morceaux d'un gorille. Il regarde vers -z. */
function morceaux() {
  const torse = new Tas(); torse.tube([{ x: 0, y: -.06, z: .02, r: .12 }, { x: 0, y: .00, z: .02, r: .24 }, { x: 0, y: .16, z: .01, r: .30 }, { x: 0, y: .34, z: .00, r: .345 }, { x: 0, y: .50, z: .01, r: .335 }, { x: 0, y: .60, z: .02, r: .22 }, { x: 0, y: .64, z: .02, r: .06 }], 10, (p, n) => [lum(), n[2] < -.72 && p[1] > .06 && p[1] < .52 ? VENTRE : POIL, 0], K.poil, { bouts: 3, serre: [1.14, .82], tourne: .314 });
  torse.boule(0, .50, .15, .26, .15, .15, teinte(POIL, .86), { detail: 1, k: K.poil }); // le dos bossu
  const tete = new Tas(); tete.boule(0, .13, .02, .205, .20, .20, teinte(POIL), { detail: 1, bosse: .05, k: K.poil }); tete.boule(0, .29, .05, .09, .09, .15, teinte(POIL, .9), { detail: 0, k: K.poil }); tete.boule(0, .115, -.10, .165, .135, .11, teinte(PEAU, 1.1, .05), { detail: 1, k: K.lisse }); tete.boule(0, .045, -.17, .115, .085, .095, teinte(PEAU, 1.35, .05), { detail: 1, k: K.lisse }); tete.boite(0, .205, -.175, .155, .026, .045, 0, teinte(POIL, .72, .04), { k: K.poil });
  for (const s of [-1, 1]) { tete.boule(s * .068, .150, -.185, .050, .054, .032, [1, BLANC, 0], { detail: 1, k: K.lisse }); tete.boule(s * .060, .148, -.212, .024, .028, .014, [1, NOIR, 0], { detail: 0, k: K.lisse }); tete.boule(s * .035, .070, -.262, .016, .012, .010, [1, NOIR, 0], { detail: 0, k: K.lisse }); tete.boule(s * .212, .125, .02, .030, .060, .050, teinte(PEAU, 1.2), { detail: 0, k: K.lisse }); } tete.boite(0, .000, -.245, .055, .007, .012, 0, [1, NOIR, 0], { k: K.lisse });
  // la panoplie du chat : oreilles pointues, moustaches, queue
  const chat = new Tas(); for (const s of [-1, 1]) { const a = [s * .05, .27, .03], b = [s * .20, .21, .03], c = [s * .175, .47, .00], d = [s * .13, .24, -.06], e = [s * .13, .24, .10]; const o = (p, q, m, k) => { s > 0 ? chat.tri(p, q, m, k, null, null, null, K.poil) : chat.tri(p, m, q, k, null, null, null, K.poil); }; o(a, d, c, teinte(ROSE, .9)); o(d, b, c, teinte(ROSE, .75)); o(b, e, c, teinte(POIL)); o(e, a, c, teinte(POIL)); for (let i = -1; i < 2; i++) { const x = s * .09, y = .05 + i * .022, z = -.225, X = s * .33, Y = .06 + i * .075, Z = -.20; chat.tri([x, y - .006, z], [X, Y, Z], [x, y + .006, z], [1, BLANC, 0], null, null, null, K.lisse); chat.tri([x, y + .006, z], [X, Y, Z], [x, y - .006, z], [1, BLANC, 0], null, null, null, K.lisse); } }
  const queue = new Tas(); queue.tube(Array.from({ length: 9 }, (_, i) => { const u = i / 8; return { x: Math.sin(u * 4) * .05, y: .02 + .72 * u * u + .06 * Math.sin(u * 6), z: .22 + .42 * Math.sin(u * 2.0), r: .046 - .012 * u }; }), 6, teinte(POIL), K.poil);
  const main = new Tas(); main.boite(0, -.05, 0, .062, .068, .034, 0, teinte(PEAU, 1.0, .06), { k: K.lisse, bouge: .012 }); for (let i = 0; i < 4; i++) main.boite(-.047 + i * .031, -.155, -.012, .0135, .050, .017, 0, teinte(PEAU, .9, .08), { k: K.lisse, graine: i }); main.boite(.075, -.06, -.03, .016, .045, .017, -.5, teinte(PEAU, .9), { k: K.lisse });
  const pied = new Tas(); pied.boite(0, .035, -.07, .058, .036, .125, 0, teinte(PEAU, 1, .08), { k: K.lisse, bouge: .02 });
  const phalange = new Tas(); phalange.tube([{ x: 0, y: .01, z: 0, r: .40 }, { x: 0, y: -.12, z: 0, r: .52 }, { x: 0, y: -.85, z: 0, r: .46 }, { x: 0, y: -1.06, z: 0, r: .28 }], 6, teinte(PEAU, .95, .07), K.lisse, { bouts: 3 }); const paume = new Tas(); paume.tube([{ x: 0, y: .02, z: 0, r: .050 }, { x: 0, y: -.03, z: 0, r: .070 }, { x: 0, y: -.11, z: 0, r: .092 }, { x: 0, y: -.17, z: 0, r: .088 }, { x: 0, y: -.19, z: 0, r: .05 }], 8, teinte(PEAU, 1, .06), K.lisse, { bouts: 3, serre: [.52, 1.0] });
  return { torse: torse.geo(), tete: tete.geo(), chat: chat.geo(), queue: queue.geo(), bras: membre(.105, .098, .082), avant: membre(.080, .108, .080), cuisse: membre(.12, .10, .07), main: main.geo(), pied: pied.geo(), phalange: phalange.geo(), paume: paume.geo() };
}

const X = V(1), HAUT = V(0, 1, 0), m4 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), q1 = new THREE.Quaternion(), un = V(1, 1, 1), dehors = V();
class Lot { // un morceau, en autant d'exemplaires qu'il en faut
  constructor(g, geo, mat, n, ombre = false) { const o = this.o = new THREE.InstancedMesh(geo.clone(), mat, n); this.f = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); o.geometry.setAttribute('aF', this.f); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = ombre; g.add(o); this.i = 0; }
  poser(m, c, k) { this.o.setMatrixAt(this.i, m); this.f.setXYZW(this.i++, c[0], c[1], c[2], k); }
  finir() { this.o.count = this.i; this.i = 0; this.o.instanceMatrix.needsUpdate = true; this.f.needsUpdate = true; }
}
/** Membre tendu de A vers B : la géométrie descend le long de -y sur une unité. */
const tendre = (A, B, gros, avant, L = A.distanceTo(B)) => { a1.subVectors(A, B).normalize(); a2.copy(avant).addScaledVector(a1, -avant.dot(a1)); if (a2.lengthSq() < 1e-4) a2.set(a1.y, a1.z, a1.x); a2.normalize(); a3.crossVectors(a1, a2); return m4.makeBasis(a3.multiplyScalar(gros), a1.multiplyScalar(L), a2.multiplyScalar(gros)).setPosition(A); };
/** Le coude : à l1 de l'épaule, à l2 du poignet, du côté de pole. Les bras s'étirent un peu s'il le faut. */
const coude = (S, H, l1, l2, pole, sortie) => { a4.subVectors(H, S); let d = a4.length(); const e = Math.max(1, d / ((l1 + l2) * .995)); l1 *= e; l2 *= e; d = Math.max(d, Math.abs(l1 - l2) + .01); a4.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); a5.copy(pole).addScaledVector(a4, -pole.dot(a4)).normalize(); return sortie.copy(S).addScaledVector(a4, x).addScaledVector(a5, h); };

export class Gorilles {
  constructor(R, monde, max = 7) {
    this.R = R; this.monde = monde; this.g = new THREE.Group(); R.scene.add(this.g); this.mat = pelage(); const G = this.G = morceaux(); this.lots = {}; for (const [n, k] of [['torse', 1], ['tete', 1], ['chat', 1], ['queue', 1], ['bras', 2], ['avant', 2], ['cuisse', 2], ['main', 2], ['pied', 2]]) this.lots[n] = new Lot(this.g, G[n], this.mat, max * k);
    // l'ombre au sol de chacun, une tache douce
    const p = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.taches = new THREE.InstancedMesh(p, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 u; void main() { u = uv - .5; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; void main() { float d = length( u ) * 2.; gl_FragColor = vec4( .01, .03, .03, .62 * smoothstep( 1., .15, d ) ); }' }), max + 1); this.taches.frustumCulled = false; this.taches.renderOrder = 2; this.g.add(this.taches); this.c = {};
  }
  couleur(h) { return this.c[h] ||= T(h); }
  /** Pose et dessine les gorilles d'une partie. */
  maj(dt, t, partie, oeil) {
    const L = this.lots; let n = 0; if (partie) for (const s of partie.singes) { this.dessiner(dt, t, s, partie, oeil); this.tache(n++, s.p, .95); } if (partie && !partie.cacheMoi) { this.tache(n++, partie.moi.p, .9); } this.taches.count = n; this.taches.instanceMatrix.needsUpdate = true; for (const k in L) L[k].finir();
  }
  tache(i, p, taille) { const y = this.monde.appui(p.x, p.z, p.y, .3).y, h = p.y - y, k = taille * (1 + h * .15) * (h > 5 ? .001 : 1), e = .4, nx = (this.monde.appui(p.x - e, p.z, p.y, .3).y - this.monde.appui(p.x + e, p.z, p.y, .3).y) / (2 * e), nz = (this.monde.appui(p.x, p.z - e, p.y, .3).y - this.monde.appui(p.x, p.z + e, p.y, .3).y) / (2 * e); q1.setFromUnitVectors(HAUT, a1.set(borne(nx, -1, 1), 1, borne(nz, -1, 1)).normalize()); this.taches.setMatrixAt(i, m4.compose(a2.set(p.x, y + .035, p.z), q1, a3.set(k * 1.3, 1, k * 1.3))); }

  dessiner(dt, t, s, partie, oeil) {
    const A = s.anim ||= { m: [V(-.36, 0, .4), V(.36, 0, .4)], b: { h: .34, tp: .5, ly: 0, lp: 0, ro: 0 }, chat: 0, ph: s.r() * 9, y: s.p.y }, L = this.lots, c = this.couleur(s.couleur), M = this.monde; A.chat = vers(A.chat, s.chat ? 1 : 0, 7, dt); s.joie = Math.max(0, s.joie - dt); A.ph += dt;
    A.y = Math.abs(A.y - s.p.y) > 1 ? s.p.y : s.geste ? s.p.y : vers(A.y, s.p.y, 25, dt); const sc = Math.sin(s.cap), cc = Math.cos(s.cap), P = (x, y, z, o) => o.set(s.p.x + cc * x + sc * z, A.y + y, s.p.z + sc * x - cc * z), v = Math.hypot(s.v.x, s.v.z), ph = s.dist / 1.9, B = { h: .36 + Math.sin(A.ph * 1.8) * .008, tp: .50, ro: 0 }, but = [a1, a2], pieds = [[-.16, 0, -.06], [.16, 0, -.06]]; let al = s.allure, taux = 16;
    const m = [[-.34, 0, .44], [.34, 0, .44]], regard = s.cible || partie.moi; let pt = 0;
    if (al === 'course' && v < .5) al = 'pose'; const compte = al === 'gel' && partie.compte > 0;
    if (al === 'course') { taux = 40; const k = borne(v / 4.5, .3, 1); B.h = .40 + .10 * k * Math.abs(Math.sin(ph * 6.283)); B.tp = .72 + .10 * Math.sin(ph * 12.57); B.ro = Math.sin(ph * 6.283) * .10; for (const i of [0, 1]) { const u = (((ph + i / 2) % 1) + 1) % 1, z = u < .5 ? mel(.78, -.30, u * 2) : mel(-.30, .78, doux(0, 1, u * 2 - 1)), y = u < .5 ? 0 : Math.sin((u - .5) * 6.283) * .40 * k; m[i] = [(i ? 1 : -1) * .30, y, z]; const w = (u + .5) % 1; pieds[i] = [(i ? 1 : -1) * .15, w < .5 ? 0 : Math.sin((w - .5) * 6.283) * .16 * k, (w < .5 ? mel(.28, -.34, w * 2) : mel(-.34, .28, w * 2 - 1)) - .08]; } }
    else if (al === 'saut') { taux = 18; const u = s.phase || 0; B.h = .46; B.tp = mel(.25, .85, u); const h = u < .45 ? mel(.35, 1.25, u / .45) : mel(1.25, .15, (u - .45) / .55); for (const i of [0, 1]) { m[i] = [(i ? 1 : -1) * .34, h, .62]; pieds[i] = [(i ? 1 : -1) * .17, .14 + .1 * Math.sin(u * 3.14), -.22]; } }
    else if (al === 'grimpe') { taux = 26; B.h = .36; B.tp = .06; pt = .45; const q = s.dist * .8; for (const i of [0, 1]) { const u = (((q + i / 2) % 1) + 1) % 1, y = u < .7 ? mel(1.36, .55, u / .7) : mel(.55, 1.36, (u - .7) / .3); m[i] = [(i ? 1 : -1) * .26, y, .46 - (u > .7 ? .10 : 0)]; pieds[i] = [(i ? 1 : -1) * .20, mel(.0, .24, i ? u : 1 - u), .26]; } }
    else if (al === 'gel') { B.h = .30; B.tp = compte ? .20 : .12; if (compte) { m[0] = [-.09, .86, .30]; m[1] = [.09, .86, .30]; pt = -.25; } else { const w = Math.sin(A.ph * 9) * .05; m[0] = [-.22 + w, .98, .10]; m[1] = [.22 + w, .98, .10]; B.ro = Math.sin(A.ph * 7) * .16; } }
    else if (s.joie > 0) { taux = 34; B.h = .44; B.tp = -.02; pt = .15; for (const i of [0, 1]) { const w = Math.sin(A.ph * 21 + i * Math.PI); m[i] = [(i ? 1 : -1) * .13, .72, .30 + .13 * w]; } }
    // une personne le mène : ses mains sont là où elle les met
    if (s.mains && al !== 'gel' && !(partie.fini && s.joie > 0)) { taux = 40; if (al === 'pose') B.tp = mel(.50, .08, doux(.6, 1.2, Math.max(s.mains[0][1], s.mains[1][1]))); m[0] = s.mains[0]; m[1] = s.mains[1]; }
    for (const k of ['h', 'tp', 'ro']) A.b[k] = vers(A.b[k], B[k], 14, dt); const b = A.b;
    // le regard suit la proie, le chat ou le joueur
    const rx = regard.p.x - s.p.x, rz = regard.p.z - s.p.z, dl = s.humain || al === 'course' || al === 'gel' ? 0 : borne(ecart(s.cap, Math.atan2(rx, -rz)), -1, 1); A.b.ly = vers(A.b.ly, dl, 6, dt); A.b.lp = vers(A.b.lp, s.humain && al !== 'gel' ? borne(s.tangage, -.6, .7) : pt + borne((regard.p.y - s.p.y) / (Math.hypot(rx, rz) + 1), -.5, .6) * (al === 'gel' ? 0 : 1), 6, dt);
    const base = new THREE.Matrix4().makeRotationFromEuler(EU.set(-b.tp, -s.cap, b.ro, 'YXZ')).setPosition(P(0, b.h, -.14, a3)), col = c; L.torse.poser(base, col, A.chat); const cou = a3.set(0, .575, -.03).applyMatrix4(base); m4.makeRotationFromEuler(EU.set(borne(b.lp, -.6, .8), -s.cap - b.ly, b.ro * .5, 'YXZ')).setPosition(cou); L.tete.poser(m4, col, A.chat); if (A.chat > .03) { m4.scale(a4.setScalar(A.chat)); L.chat.poser(m4, col, A.chat); m4.makeRotationFromEuler(EU.set(-b.tp * .3, -s.cap + Math.sin(A.ph * 4) * .25, Math.sin(A.ph * 5) * .15, 'YXZ')).setPosition(P(0, b.h + .06, -.14, a5)).scale(a4.setScalar(A.chat)); L.queue.poser(m4, col, A.chat); }
    const av = AV.set(sc, 0, -cc), S = this._S ||= V(), H = this._H ||= V(), E = this._E ||= V(), F = this._F ||= V(), po = this._po ||= V(), sol = !['saut', 'grimpe'].includes(al);
    for (const i of [0, 1]) { const w = A.m[i], cote = i ? 1 : -1, k = 1 - Math.exp(-taux * dt); w.x += (m[i][0] - w.x) * k; w.y += (m[i][1] - w.y) * k; w.z += (m[i][2] - w.z) * k; P(w.x, w.y, w.z, H); if (sol && w.y < .3 && !s.support) H.y += (M.sol(H.x, H.z) - M.sol(s.p.x, s.p.z)) * (1 - w.y / .3); H.y += .15; S.set(cote * .33, .47, .0).applyMatrix4(base);
      po.set(cc * cote * .9 - sc * .5, -.15 + (al === 'grimpe' ? -.7 : .1), sc * cote * .9 + cc * .5); coude(S, H, .40, .40, po, E); L.bras.poser(tendre(S, E, 1, av), col, A.chat); L.avant.poser(tendre(E, H, 1, av), col, A.chat);
      const doigts = al === 'grimpe' || s.mains && w.y > .9 || compte || s.joie > 0 && al === 'pose' || al === 'gel' ? F.set(H.x, H.y + 1, H.z).addScaledVector(av, .15) : F.copy(H).addScaledVector(av, w.y < .2 ? .75 : .4).setY(H.y - .9); L.main.poser(tendre(H, doigts, 1, av, 1), col, A.chat);
      P(pieds[i][0], pieds[i][1], pieds[i][2], F); if (sol && !s.support) F.y += M.sol(F.x, F.z) - M.sol(s.p.x, s.p.z); S.set(cote * .15, .05, .02).applyMatrix4(base); E.copy(F); E.y += .05; L.cuisse.poser(tendre(S, E, 1, av), col, A.chat); L.pied.poser(m4.makeRotationY(-s.cap - cote * .3).setPosition(F), col, A.chat); }
  }
}
const EU = new THREE.Euler(), AV = V();

/** Les bras du joueur. Chaque main a une position, une orientation, et des doigts qui se ferment. */
export class Bras {
  constructor(R, G, mat) {
    this.g = new THREE.Group(); R.scene.add(this.g); this.lots = { bras: new Lot(this.g, G.bras, mat, 2), avant: new Lot(this.g, G.avant, mat, 2), paume: new Lot(this.g, G.paume, mat, 2), phalange: new Lot(this.g, G.phalange, mat, 20) }; this.m = [0, 1].map(i => ({ i, cote: i ? 1 : -1, p: V(), q: new THREE.Quaternion(), ferme: .3, plante: null, vu: false })); this.chat = 0; this.voir = true; this.poil = MOI;
  }
  /** À plusieurs, tes bras prennent la couleur de ton gorille. */
  teindre(h) { this.poil = h ? T(h) : MOI; }
  /** j : le joueur ; oeil : position de la caméra ; chat : vrai si le joueur est chat. */
  maj(dt, j, oeil, chat) {
    this.g.visible = this.voir; if (!this.voir) return; this.chat = vers(this.chat, chat ? 1 : 0, 6, dt); const L = this.lots, s = Math.sin(j.cap), c = Math.cos(j.cap), f = this._f ||= V(), r = this._r ||= V(), n = this._n ||= V(), d = this._d ||= V(), S = this._S ||= V(), E = this._E ||= V(), W = this._W ||= V(), po = this._po ||= V(), A = this._A ||= V(), B = this._B ||= V(), Q = this._Q ||= new THREE.Quaternion(); f.set(s, 0, -c); r.set(c, 0, s);
    for (const h of this.m) {
      const m = j.mains[h.i], o = m.o; let ferme = .30, vite = 26; const bas = doux(-.1, -.55, o.y), av = Math.max(o.z + (o.y > 0 ? .30 * doux(0, .5, o.y) : 0), mel(.50, .80, bas)) * 1.10; W.copy(oeil).addScaledVector(r, .25 * h.cote + o.x * 1.12 + .05 * h.cote).addScaledVector(f, av); W.y = oeil.y - .16 + Math.max(o.y, -.62) * 1.12;
      if (m.etat === 'prise' && m.q) { const q = m.q, br = q.o?.genre === 'branche', li = q.o?.genre === 'liane'; n.set(-q.nx, -q.ny, -q.nz); if (n.lengthSq() < .1) n.copy(f); if (br || (q.o?.genre === 'plancher')) { W.set(q.x, (q.haut ?? q.y) + .05, q.z).addScaledVector(f, -.02); n.set(0, -1, 0); d.copy(f).addScaledVector(HAUT, -.12); ferme = br ? .95 : .5; } else if (li) { W.set(q.x, q.y, q.z).addScaledVector(f, -.07); n.copy(f); d.set(-r.x * h.cote, .25, -r.z * h.cote); ferme = 1.45; } else { W.set(q.x, q.y, q.z).addScaledVector(n, -.05).addScaledVector(r, h.cote * .10); d.set(0, 1, 0).addScaledVector(r, -h.cote * .25); ferme = .42; } h.plante = null; vite = 34; }
      else if (m.etat === 'appui') { if (!h.plante || Math.hypot(h.plante.x - j.p.x, h.plante.z - j.p.z) > 1.25 || (j.vitesse < .5 && Math.hypot(h.plante.x - W.x, h.plante.z - W.z) > .35)) { h.plante = (h.P ||= V()).set(W.x, 0, W.z); h.plante.y = j.monde.appui(W.x, W.z, j.pieds, .45).y; if (Math.abs(h.plante.y - j.pieds) > .7) h.plante.y = j.pieds; } W.copy(h.plante); W.y += .055; n.set(0, -1, 0); d.copy(f).addScaledVector(r, h.cote * .12); ferme = .06; vite = 40; }
      else { h.plante = null; const haut = doux(.0, .6, o.y); n.set(-r.x * h.cote * .55, -1 + haut * .8, -r.z * h.cote * .55).addScaledVector(f, haut * .9); d.copy(f).multiplyScalar(1 - haut * .55).addScaledVector(HAUT, haut * 1.1 - .15); ferme = mel(.34, .22, haut); }
      // repère de la main : y du poignet vers l'arrière, x face à la paume
      d.normalize(); n.addScaledVector(d, -n.dot(d)).normalize(); a1.copy(d).negate(); a2.copy(n); a3.crossVectors(a2, a1).normalize(); Q.setFromRotationMatrix(m4.makeBasis(a2, a1, a3)); if (!h.vu) { h.vu = true; h.p.copy(W); h.q.copy(Q); } const k = 1 - Math.exp(-dt * vite); if (h.p.distanceTo(W) > 2.2) h.p.copy(W); h.p.addScaledVector(V1.set(j.v.x, j.v.y, j.v.z), m.etat === 'libre' ? dt : 0); h.p.lerp(W, m.etat === 'libre' ? 1 - Math.exp(-dt * 45) : k); h.q.slerp(Q, 1 - Math.exp(-dt * 24)); h.ferme = vers(h.ferme, ferme, 22, dt);
      // du poignet à l'épaule
      const base = m4.compose(h.p, h.q, GROS); L.paume.poser(base, this.poil, this.chat); S.copy(oeil).addScaledVector(r, .27 * h.cote).addScaledVector(f, -.10); S.y -= .34; po.set(0, -.8, 0).addScaledVector(r, h.cote * .75).addScaledVector(f, -.15); const poignet = A.set(0, .03, 0).applyMatrix4(base); coude(S, poignet, .50, .54, po, E); const M0 = this._M0 ||= new THREE.Matrix4(); M0.compose(h.p, h.q, GROS); L.bras.poser(tendre(S, E, .92, f), this.poil, this.chat); L.avant.poser(tendre(E, poignet, .84, f), this.poil, this.chat);
      // quatre doigts et un pouce, deux phalanges chacun : x vers la paume, z en travers
      for (let i = 0; i < 5; i++) { const pouce = i === 4, tr = pouce ? h.cote * -.078 : (-.060 + i * .040), l1 = pouce ? .085 : .100 - Math.abs(i - 1.4) * .008, l2 = l1 * .82, g0 = pouce ? .035 : .0385, e = h.ferme * (pouce ? .7 : 1) + i * .015; A.set(pouce ? .012 : 0, pouce ? -.055 : -.168, tr); q1.setFromEuler(EU.set(pouce ? h.cote * -.85 : (i - 1.5) * .06, 0, e * .8, 'XYZ')); this.os(L, M0, A, q1, l1, g0); B.set(0, -l1, 0).applyQuaternion(q1).add(A); q1.multiply(Q2.setFromAxisAngle(Z, e * 1.05)); this.os(L, M0, B, q1, l2, g0 * .9); }
    }
    for (const k in L) L[k].finir();
  }
  os(L, M0, p, q, l, g) { L.phalange.poser(M1.compose(p, q, V1.set(g, l, g)).premultiply(M0), this.poil, this.chat); }
}
const GROS = V(1.32, 1.32, 1.32), V1 = V(), Z = V(0, 0, 1), Q2 = new THREE.Quaternion(), M1 = new THREE.Matrix4();

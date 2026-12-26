// L'image : le ciel du soir, la brume, la lumière basse, puis la chaîne finale (halo, rayons, étalonnage).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { borne } from './outils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** direct : l'image va droit à l'écran, sans halo ni rayons. px : points calculés au plus. maille : côté d'une facette du sol, en mètres. verdure : part des plantes au sol. */
export const QUALITE = {
  haute: { ombre: 4096, msaa: 4, pr: 1.5, px: 3.2e6, maille: .85, verdure: 1, rais: 26, pollen: 700, nuages: 4, lampes: 3, feuillage: 2 },
  moyenne: { ombre: 4096, msaa: 4, pr: 1, px: 2.2e6, maille: 1.0, verdure: .75, rais: 20, pollen: 450, nuages: 4, lampes: 3, feuillage: 1 },
  basse: { ombre: 2048, direct: true, pr: 1, px: 1.5e6, maille: 1.2, verdure: .5, rais: 14, pollen: 260, nuages: 3, lampes: 2, feuillage: 1 },
  legere: { ombre: 2048, direct: true, pr: 1, px: 9.3e5, maille: 1.5, verdure: .28, rais: 8, pollen: 120, nuages: 2, lampes: 1, feuillage: 1, simple: true } };
export const ORDRE = ['legere', 'basse', 'moyenne', 'haute'];

/** Fin d'après-midi dans une forêt humide : soleil bas et doré, ombres bleu-vert. */
const SOIR = { azimut: .62, hauteur: .60, zen: [.10, .28, .40], mil: [.38, .62, .60], hor: [.84, .80, .56], halo: [1, .68, .30], soleil: [1, .80, .50], force: 6.2, ciel: [.42, .74, .78], sol: [.34, .30, .16], amb: 2.15, brume: .0165, expo: .92, halo2: 1.7, fond: [.30, .46, .40], nuage: [1.12, 1.0, .80], disque: 1 };

/** Réglages de lumière partagés par toutes les matières. */
export const AMB = { uZen: { value: new THREE.Color() }, uMil: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHalo: { value: new THREE.Color() }, uSol: { value: V(0, 1, 0) }, uBrume: { value: .001 }, uT: { value: 0 }, uOeil: { value: V() }, uFond: { value: new THREE.Color() }, uNuage: { value: new THREE.Color() }, uDisque: { value: 1 } };
const U_CIEL = 'uniform vec3 uZen, uMil, uHor, uHalo, uSol;';
export const GLSL_CIEL = `
vec3 cielBase( vec3 d ) { float h = max( d.y, 0. ), s = max( dot( normalize( vec3( d.x, max( d.y, .0 ), d.z ) ), uSol ), 0. );
  vec3 c = mix( uHor, uMil, smoothstep( 0., .30, h ) ); c = mix( c, uZen, smoothstep( .20, .90, h ) );
  return c + uHalo * ( pow( s, 5. ) * .40 * ( 1. - smoothstep( 0., .9, h ) * .4 ) + pow( s, 40. ) * .55 ); }`;
// La brume prend la couleur du ciel dans la direction regardée, plus verte vers le bas. Elle se mélange juste avant la courbe de lumière.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vBr;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vBr = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform float uBrume; uniform vec3 uFond; varying vec3 vBr; ${U_CIEL}\n${GLSL_CIEL}\n vec3 teinteBrume( vec3 d ) { return cielBase( vec3( d.x, abs( d.y ) * .30, d.z ) ) * mix( uFond, uFond + vec3( .52, .38, .34 ), smoothstep( -.25, .45, d.y + .35 * max( dot( d, uSol ), 0. ) ) ); }\n#endif`;
THREE.ShaderChunk.fog_fragment = '';
const BRUME = `#ifdef USE_FOG
 { float D = length( vBr ); vec3 d = vBr / max( D, 1e-3 ); float f = 1. - exp( -pow( D * uBrume, 1.35 ) ); gl_FragColor.rgb = mix( gl_FragColor.rgb, teinteBrume( d ), f * .94 ); }
#endif
`;
/** Courbe de lumière et étalonnage, communs au rendu direct et à la passe finale. Rend une couleur sRGB. */
const TON = `
vec3 courbe( vec3 x ) { x *= 1.02; vec3 a = x * ( x * 2.43 + .035 ), b = x * ( x * 2.36 + .66 ) + .15; return clamp( a / b, 0., 1. ); }
vec3 ton( vec3 c ) { float p = max( c.r, max( c.g, c.b ) ); vec3 r = courbe( c ), q = c / max( p, 1e-4 ) * courbe( vec3( p ) ).r; c = mix( r, q, .42 );
  c = mix( c * 12.92, 1.055 * pow( max( c, 0. ), vec3( .41667 ) ) - .055, step( .0031308, c ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( mix( vec3( l ), c, 1.14 ), 0. ); return c + vec3( .020, .008, -.022 ) * l + vec3( -.012, .006, .012 ) * ( 1. - l ); }`;
THREE.ShaderChunk.tonemapping_fragment = BRUME + THREE.ShaderChunk.tonemapping_fragment;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TON + '\nvec3 CustomToneMapping( vec3 color ) { return ton( color * toneMappingExposure ); }');
export const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Toute matière du jeu passe ici : elle reçoit les réglages de lumière, et les retouches de shader qu'on lui donne. */
export function matiere(m, { cle = 'nue', u = {}, sommet = v => v, point = f => f } = {}) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, AMB, u); s.vertexShader = sommet(s.vertexShader); s.fragmentShader = point(s.fragmentShader); }; m.customProgramCacheKey = () => cle; return m;
}

export class Rendu {
  constructor(canvas, q) {
    this.q = q; const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !!q.direct && !q.simple, alpha: false, stencil: false, powerPreference: 'high-performance' }); this.ech = 1; this.temps = 0; this.secousse = 0;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = q.direct ? THREE.CustomToneMapping : THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xffffff, .001); this.camera = new THREE.PerspectiveCamera(72, 16 / 9, .06, 420); this.fx = { vitesse: { value: 0 }, choc: { value: 0 }, expo: { value: SOIR.expo } };
    this.A = SOIR; this.ciel(); this.lumieres(); this.ambiance();
  }
  /** La lumière d'un terrain : ce que A ne dit pas reste comme dans la combe. */
  ambiance(A) {
    A = this.A = { ...SOIR, ...A }; const S = AMB.uSol.value.set(Math.sin(A.azimut) * Math.cos(A.hauteur), Math.sin(A.hauteur), -Math.cos(A.azimut) * Math.cos(A.hauteur)).normalize(), l = this.soleil; for (const [k, v] of [['uZen', 'zen'], ['uMil', 'mil'], ['uHor', 'hor'], ['uHalo', 'halo'], ['uFond', 'fond'], ['uNuage', 'nuage']]) AMB[k].value.setRGB(...A[v]);
    AMB.uBrume.value = A.brume; AMB.uDisque.value = A.disque; this.renderer.toneMappingExposure = this.fx.expo.value = A.expo; if (this.halo) this.halo.threshold = A.halo2; l.color.setRGB(...A.soleil); l.intensity = A.force; l.position.copy(S).multiplyScalar(95); l.position.y += 4; this.hemi.color.setRGB(...A.ciel); this.hemi.groundColor.setRGB(...A.sol); this.hemi.intensity = A.amb; this.ombrer();
  }
  ciel() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...AMB }, defines: { OCT: this.q.nuages },
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }',
      fragmentShader: `uniform float uT, uDisque; uniform vec3 uNuage; varying vec3 d; ${U_CIEL}\n${GLSL_CIEL}
        float h2( vec2 p ) { p = fract( p * vec2( .1031, .1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); } float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float fb( vec2 p ) { float a = .5, s = 0.; for ( int i = 0; i < OCT; i++ ) { s += a * n2( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= .5; } return s; }
        void main() { vec3 v = normalize( d ); vec3 c = cielBase( v ); float s = max( dot( v, uSol ), 0. );
          if ( v.y > .02 ) { vec2 p = v.xz / ( v.y + .16 ) * 1.1 + vec2( uT * .006, 0. ); float n = fb( p + fb( p * .7 ) * 1.2 ), a = smoothstep( .44, .74, n ) * smoothstep( .02, .25, v.y ) * .75; c = mix( c, uNuage + uHalo * pow( s, 6. ) * .8, a ); }
          c += uDisque * vec3( 1., .84, .60 ) * ( smoothstep( .9990, .9996, s ) * 14. + pow( s, 420. ) * 3. + pow( s, 60. ) * .5 ); gl_FragColor = vec4( c, 1. ); ${FIN} }` });
    const o = this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), m); o.frustumCulled = false; o.renderOrder = 5; this.scene.add(o); // après le reste : seul le ciel visible est calculé
  }
  /** Le soleil ne bouge pas, la forêt non plus : son ombre est calculée une seule fois, pour toute la combe. */
  lumieres() {
    const A = this.A, l = this.soleil = new THREE.DirectionalLight(new THREE.Color(...A.soleil), A.force), c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(this.q.ombre, this.q.ombre); c.left = c.bottom = -46; c.right = c.top = 46; c.near = 1; c.far = 190; l.shadow.bias = -.0006; l.shadow.normalBias = .035; l.shadow.radius = this.q.ombre > 3000 ? 2.2 : 1.3; l.target.position.set(0, 4, 0); this.scene.add(l, l.target);
    this.hemi = new THREE.HemisphereLight(new THREE.Color(...A.ciel), new THREE.Color(...A.sol), A.amb); this.scene.add(this.hemi); this.lampes = Array.from({ length: this.q.lampes }, () => { const p = new THREE.PointLight(0x6dffd0, 0, 9, 1.7); this.scene.add(p); return p; });
  }
  ombrer() { this.renderer.shadowMap.needsUpdate = true; }
  /** Les lampes suivent les lanternes les plus proches. L : [{x, y, z, force}] */
  eclairer(L, p) { const l = L.filter(o => o.force > .01).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z)); this.lampes.forEach((q, i) => { const o = l[i]; q.intensity = o ? o.force * 9 : 0; if (o) q.position.set(o.x, o.y, o.z); }); }
  composeur(w, h) {
    const q = this.q, c = this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa })); c.addPass(new RenderPass(this.scene, this.camera)); this.halo = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), .22, .62, this.A.halo2); c.addPass(this.halo);
    this.finale = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, sol: { value: V() }, ...this.fx }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float t, vitesse, choc, expo; uniform vec3 sol; varying vec2 u; ${TON} float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
        void main() { vec2 d = u - vec2( .5, .52 ); float b = dot( d, d ), n = h( u * 713. + fract( t ) ), k = vitesse * .09 * smoothstep( .06, .42, b ) + choc * .03; vec3 c = vec3( 0. );
          if ( k > .001 ) { for ( int i = 0; i < 8; i++ ) c += min( texture2D( tDiffuse, u - d * k * ( float( i ) + n ) / 8. ).rgb, 12. ); c /= 8.; } else c = texture2D( tDiffuse, u ).rgb;
          if ( sol.z > .01 ) { vec2 v = ( sol.xy - u ) * .052, q = u + v * n; vec3 g = vec3( 0. ); for ( int i = 0; i < 14; i++ ) { g += min( max( texture2D( tDiffuse, clamp( q, .002, .998 ) ).rgb - .95, 0. ), 1.6 ) * ( 1. - float( i ) / 14. ); q += v; } c += g * vec3( 1., .82, .50 ) * .060 * sol.z; }
          c = ton( c * expo ); c *= 1. - b * .46; gl_FragColor = vec4( c + ( n - .5 ) * .014, 1. ); }` }); this.finale.material.uniforms = this.finale.uniforms; for (const k in this.fx) this.finale.uniforms[k] = this.fx[k]; c.addPass(this.finale);
  }
  taille(w, h) {
    const r = this.renderer, pr = Math.min(devicePixelRatio || 1, this.q.pr, Math.sqrt(this.q.px / (w * h))) * this.ech, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); r.setPixelRatio(1); r.setSize(W, H, false); this.H = H; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.q.direct) return; if (!this.composer) this.composeur(W, H); else { this.composer.setPixelRatio(1); this.composer.setSize(W, H); }
  }
  maj(dt) { this.temps += dt; AMB.uT.value = this.temps; }
  dessiner(dt) {
    const c = this.camera; this.secousse *= Math.exp(-dt * 7); if (this.secousse > .002) { const s = this.secousse, r = () => Math.random() * 2 - 1; c.position.x += r() * s * .035; c.position.y += r() * s * .035; c.rotateZ(r() * s * .010); } c.updateMatrixWorld(); AMB.uOeil.value.copy(c.position); this.dome.position.copy(c.position); this.dome.updateMatrixWorld();
    if (this.q.direct) { this.renderer.render(this.scene, c); return; }
    const s = this._s ||= V(); s.copy(AMB.uSol.value).multiplyScalar(300).add(c.position).project(c); const f = c.getWorldDirection(this._d ||= V()).dot(AMB.uSol.value); this.finale.uniforms.sol.value.set(s.x * .5 + .5, s.y * .5 + .5, f > 0 ? borne(1.15 - Math.max(Math.abs(s.x), Math.abs(s.y)) * .5) : 0); this.finale.uniforms.t.value = this.temps % 100; this.composer.render(dt);
  }
}

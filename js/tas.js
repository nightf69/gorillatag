// Fabrique de facettes : on empile des triangles colorés, on en tire une seule géométrie.
// Chaque triangle porte une couleur, une position sur la matière (en mètres) et une sorte de grain.
import * as THREE from 'three';
import { matiere } from './rendu.js';

const c0 = new THREE.Color();
/** Couleur écrite comme sur le web, rendue en lumière linéaire. */
export const T = h => { c0.set(h); return [c0.r, c0.g, c0.b]; };
export const melC = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const GRAIN = { terre: 0, ecorce: 1, planche: 2, roche: 3, feuille: 4, poil: 5, lisse: 6, papier: 7, dalle: 8, moquette: 9 };

export class Tas {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
  /** a, b, c : [x, y, z] ; col : couleur, ou fonction (centre, normale) ; ua, ub, uc : [u, v] en mètres */
  tri(a, b, c, col, ua, ub, uc, k = 6) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    if (!ua) { const [i, j] = Math.abs(ny) > .6 ? [0, 2] : Math.abs(nx) > Math.abs(nz) ? [2, 1] : [0, 1]; ua = [a[i], a[j]]; ub = [b[i], b[j]]; uc = [c[i], c[j]]; }
    const q = typeof col === 'function' ? col([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], [nx, ny, nz]) : col;
    this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); this.c.push(...q, ...q, ...q); this.g.push(ua[0], ua[1], k, ub[0], ub[1], k, uc[0], uc[1], k);
  }
  quad(a, b, c, d, col, u, k) { this.tri(a, b, c, col, u?.[0], u?.[1], u?.[2], k); this.tri(a, c, d, col, u?.[0], u?.[2], u?.[3], k); }
  /** Un tube le long de pts : [{x, y, z, r}]. forme(angle, i) multiplie le rayon. */
  tube(pts, cotes, col, k = 1, { forme = () => 1, bouts = 3, tourne = 0, serre = null } = {}) {
    const A = []; let ex = null, lon = 0; pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize(); if (!ex) ex = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); ex = ex.clone().addScaledVector(d, -ex.dot(d)).normalize(); const ey = d.clone().cross(ex); if (i) lon += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y, p.z - pts[i - 1].z);
      A.push(Array.from({ length: cotes + 1 }, (_, j) => { const t = j / cotes * Math.PI * 2 + tourne, r = p.r * forme(t, i, j % cotes); const c = Math.cos(t) * r * (serre?.[0] ?? 1), s = Math.sin(t) * r * (serre?.[1] ?? 1); return { p: [p.x + ex.x * c + ey.x * s, p.y + ex.y * c + ey.y * s, p.z + ex.z * c + ey.z * s], u: [j / cotes * 6.283 * p.r, lon] }; })); });
    for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < cotes; j++) { const a = A[i][j], b = A[i][j + 1], c = A[i + 1][j + 1], d = A[i + 1][j]; this.quad(a.p, b.p, c.p, d.p, col, [a.u, b.u, c.u, d.u], k); }
    const bouche = (l, inv) => { const m = [0, 1, 2].map(q => l.slice(0, cotes).reduce((s, x) => s + x.p[q], 0) / cotes); for (let j = 0; j < cotes; j++) inv ? this.tri(m, l[j + 1].p, l[j].p, col, null, null, null, k) : this.tri(m, l[j].p, l[j + 1].p, col, null, null, null, k); }; if (bouts & 1) bouche(A[0], true); if (bouts & 2) bouche(A.at(-1), false);
  }
  /** Un caillou : une boule à facettes, étirée et cabossée. */
  boule(x, y, z, rx, ry, rz, col, { detail = 1, bosse = 0, graine = 1, a = 0, k = 3 } = {}) {
    const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, ca = Math.cos(a), sa = Math.sin(a), f = i => { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), h = Math.sin(X * 12.9 + Y * 78.2 + Z * 37.7 + graine * 3.1) * 43758.5, m = 1 + (h - Math.floor(h) - .5) * bosse, u = X * rx * m, v = Z * rz * m; return [x + u * ca - v * sa, y + Y * ry * m, z + u * sa + v * ca]; };
    for (let i = 0; i < P.count; i += 3) this.tri(f(i), f(i + 1), f(i + 2), col, null, null, null, k); g.dispose();
  }
  /** Une boîte posée en (x, y, z), tournée de a ; bouge déplace un peu chaque coin. */
  boite(x, y, z, lx, ly, lz, a, col, { k = 2, bouge = 0, graine = 1, long = 0 } = {}) {
    const c = Math.cos(a), s = Math.sin(a), S = [-1, 1], P = {}; let n = graine * 7.7; const al = () => { n += 1.37; const h = Math.sin(n * 91.7) * 43758.5; return (h - Math.floor(h) - .5) * bouge; }; for (const i of S) for (const j of S) for (const m of S) { const u = i * lx + al(), v = m * lz + al(); P[i + ',' + j + ',' + m] = { p: [x + u * c - v * s, y + j * ly + al(), z + u * s + v * c], l: [u, j * ly, v] }; }
    const q = (l, ax) => { const [A, B, C, D] = l.map(t => P[t]), u = l.map(t => { const o = P[t].l, r = [o[0], o[1], o[2]].filter((_, i) => i !== ax); return long === 2 ? (ax === 2 ? [r[1], r[0]] : [r[0] + graine, r[1]]) : [ax === 0 ? r[0] : r[1] + graine, ax === 0 ? r[1] : r[0]]; }); this.quad(A.p, B.p, C.p, D.p, col, u, k); };
    q(['-1,1,-1', '-1,1,1', '1,1,1', '1,1,-1'], 1); q(['-1,-1,1', '-1,-1,-1', '1,-1,-1', '1,-1,1'], 1); q(['1,-1,-1', '1,1,-1', '1,1,1', '1,-1,1'], 0); q(['-1,-1,1', '-1,1,1', '-1,1,-1', '-1,-1,-1'], 0); q(['-1,-1,1', '1,-1,1', '1,1,1', '-1,1,1'], 2); q(['1,-1,-1', '-1,-1,-1', '-1,1,-1', '1,1,-1'], 2);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 3)); this.p = this.n = this.c = this.g = null; return g;
  }
}
/** Le gros grain : de petits carreaux de couleur collés à la surface, qui s'effacent au loin. Ils donnent l'échelle et la vitesse. */
export const GLSL_GRAIN = `
float hg( vec2 p ) { p = fract( p * vec2( .1031, .1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float net( vec2 p, float a, float b ) { vec2 w = fwidth( p ); return 1. - smoothstep( a, b, max( w.x, w.y ) ); }
// papier peint : des bandes, et un losange creux une fois sur deux ; dalle : un quadrillage d'un mètre, piqué de trous ; moquette : des bouclettes
vec3 papier( vec3 c, vec2 p ) { float r = abs( fract( p.x / .44 ) - .5 ), d; vec2 q = vec2( fract( p.x / .44 ), fract( p.y / .52 + .5 * step( .5, fract( p.x / .88 ) ) ) ) - .5; d = abs( q.x ) * 1.1 + abs( q.y ); return c * ( 1. - net( p, .03, .12 ) * ( .11 * step( .43, r ) + .15 * ( step( d, .22 ) - step( d, .13 ) ) ) + net( p * 30., .3, .9 ) * ( hg( floor( p * 30. ) ) - .5 ) * .09 ); }
vec3 dalles( vec3 c, vec2 p ) { vec2 q = abs( fract( p + vec2( 0., .5 ) ) - .5 ); float l = max( q.x, q.y ), n = net( p, .02, .22 ); return c * ( 1. - n * .34 * smoothstep( .474, .484, l ) - .20 * net( p * 26., .3, .9 ) * step( .90, hg( floor( p * 26. ) ) ) * step( l, .46 ) ); }
vec3 bouclettes( vec3 c, vec2 p ) { return c * ( 1. + net( p * 34., .35, 1. ) * ( hg( floor( p * 34. ) ) - .5 ) * .30 + net( p * 7., .35, 1. ) * ( hg( floor( p * 7. ) + 5. ) - .5 ) * .10 ); }
vec3 grain( vec3 c, vec3 g ) { if ( g.z > 6.5 ) return g.z < 7.5 ? papier( c, g.xy ) : g.z < 8.5 ? dalles( c, g.xy ) : bouclettes( c, g.xy ); vec2 D = g.z < .5 ? vec2( 9. ) : g.z < 1.5 ? vec2( 15., 3.4 ) : g.z < 2.5 ? vec2( 17., 2.4 ) : g.z < 3.5 ? vec2( 8. ) : g.z < 4.5 ? vec2( 11. ) : g.z < 5.5 ? vec2( 26., 9. ) : vec2( 0. );
  if ( D.x < .5 ) return c; vec2 q = g.xy * D, w = fwidth( q ); float net = 1. - smoothstep( .30, .95, max( w.x, w.y ) ), n = hg( floor( q ) + 7. ), m = hg( floor( q * vec2( .25, .5 ) ) + 91. ); float f = ( n - .5 ) * .36 + ( m - .5 ) * .24; vec2 q3 = q * vec2( 3., 4. ), w3 = fwidth( q3 ); f += ( hg( floor( q3 ) + 31. ) - .5 ) * .26 * ( 1. - smoothstep( .25, .8, max( w3.x, w3.y ) ) ); // un grain plus fin, visible le nez dessus
  if ( g.z > .5 && g.z < 1.5 ) f -= step( .80, hg( vec2( floor( q.x ), floor( q.y * .22 ) ) + 13. ) ) * .34; // les fentes de l'écorce
  if ( g.z > 1.5 && g.z < 2.5 ) f -= step( .86, hg( vec2( floor( q.x ), 3. ) ) ) * .20; return c * ( 1. + f * net ); }`;
/** La matière de tout ce qui est bâti en facettes. */
export function facette({ cle = 'facette', u = {}, sommet = v => v, point = f => f, ...m } = {}) {
  return matiere(new THREE.MeshLambertMaterial({ vertexColors: true, ...m }), { cle, u, sommet: v => sommet(v.replace('#include <common>', '#include <common>\nattribute vec3 aG; varying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG;')), point: f => point(f.replace('#include <common>', '#include <common>\nvarying vec3 vG;' + GLSL_GRAIN).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = grain( diffuseColor.rgb, vG );')) });
}

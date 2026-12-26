// Feuilles, terre et étincelles qui volent sous les mains.
import * as THREE from 'three';
import { AMB } from './rendu.js';
import { T } from './tas.js';

const TONS = { terre: ['#6a5134', '#4a3826', '#7d9a3c', '#4f7a36'], ecorce: ['#8d6646', '#6e4a33', '#7d9a3c'], bois: ['#c9ac74', '#a87a4a'], roche: ['#8b8a78', '#6d7068'], metal: ['#c9c3b2', '#7a4a38', '#8492a3'], sable: ['#e0cfa6', '#cdb68c', '#a89576'], eau: ['#bfe6da', '#7fc4b6'], liane: ['#7d9a3c', '#4f7a36'], champignon: ['#f7ead0', '#f07a4a'], chat: ['#ff7414', '#ffd23a', '#fff3c4'], banane: ['#ffd23a', '#fff3c4'], menthe: ['#63f5c6', '#d6fff0'] };
export class Eclats {
  constructor(R, n = 180) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5, 0, .32, .05, .08, 0, .6, 0, 0, -.5, 0, 0, .6, 0, -.32, .05, .08], 3)); const m = this.m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); m.material.onBeforeCompile = s => Object.assign(s.uniforms, AMB); m.material.customProgramCacheKey = () => 'eclats'; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1)); R.scene.add(m);
    this.l = Array.from({ length: n }, () => ({ v: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, s: 0, g: 0, d: 1 })); this.i = 0; this.c = {}; this.o = new THREE.Object3D(); this.k = new THREE.Color(); this.maj(0);
  }
  /** Une gerbe de n éclats en (x, y, z). force : vitesse. */
  jeter(sorte, x, y, z, n = 6, force = 2, { haut = 1, taille = .06, g = 7, large = .12 } = {}) {
    const tons = this.c[sorte] ||= (TONS[sorte] || TONS.terre).map(T); for (let j = 0; j < n; j++) { const i = this.i = (this.i + 1) % this.l.length, p = this.l[i], a = Math.random() * 6.283, f = force * (.3 + Math.random() * .9), c = tons[Math.floor(Math.random() * tons.length)], e = sorte === 'chat' || sorte === 'menthe' || sorte === 'banane' ? 1.7 : .62; p.v = p.d = .45 + Math.random() * .6; p.x = x + (Math.random() - .5) * large; p.y = y + Math.random() * large * .5; p.z = z + (Math.random() - .5) * large; p.vx = Math.cos(a) * f * .7; p.vz = Math.sin(a) * f * .7; p.vy = (.5 + Math.random()) * f * haut; p.a = Math.random() * 6; p.b = (Math.random() - .5) * 14; p.s = taille * (.6 + Math.random() * .8); p.g = g; this.m.setColorAt(i, this.k.setRGB(c[0] * e, c[1] * e, c[2] * e)); } this.m.instanceColor.needsUpdate = true;
  }
  maj(dt) { const { o, m } = this; this.l.forEach((p, i) => { if (p.v > 0) { p.v -= dt; p.vy -= p.g * dt; const k = Math.exp(-dt * 2.2); p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.b * dt; } o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a * .7 + i, 0); o.scale.setScalar(p.v > 0 ? p.s * Math.min(1, p.v * 4) : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }
}

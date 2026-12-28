// Caixa de ferramentas 3D: primitivas arredondadas, materiais com luz de borda e fusão de malhas (poucas chamadas de desenho).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = new Map(), merged = new Map();
export function mat(color, r = .7, m = 0) {
  const k = color + '|' + r + '|' + m;
  if (!mats.has(k)) { const x = new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m }); x.userData.flat = true; mats.set(k, x); }
  return mats.get(k);
}
export const glow = (color, i = 2) => new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: i, roughness: .4 });

// Luz de borda (fresnel) para destacar personagens e máquinas do fundo.
export function rim(m, color, power, amount) {
  m.onBeforeCompile = sh => {
    sh.uniforms.rimC = { value: new THREE.Color(color) };
    sh.fragmentShader = 'uniform vec3 rimC;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      `float rf = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), ${power.toFixed(2)}); outgoingLight += rimC * rf * ${amount.toFixed(2)} * (.35 + .65 * saturate(normal.y + .4));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + power + amount;
  return m;
}
function fin(mesh, x, y, z) { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
const M = (o, color) => o.mat || mat(color, o.r, o.m);
export function box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
  const rad = o.rad ?? Math.min(.06, w / 2.3, h / 2.3, d / 2.3);
  return fin(new THREE.Mesh(rad > .01 ? new RoundedBoxGeometry(w, h, d, o.seg || 2, rad) : new THREE.BoxGeometry(w, h, d), M(o, color)), x, y, z);
}
export const cyl = (r1, r2, h, color, x = 0, y = 0, z = 0, o = {}) => fin(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, o.seg || 20), M(o, color)), x, y, z);
export const sph = (r, color, x = 0, y = 0, z = 0, o = {}) => fin(new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 22, o.seg2 || 16, 0, Math.PI * 2, 0, o.arc || Math.PI), M(o, color)), x, y, z);
export const cap = (r, l, color, x = 0, y = 0, z = 0, o = {}) => fin(new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), M(o, color)), x, y, z);
export const tor = (r, t, color, x = 0, y = 0, z = 0, o = {}) => fin(new THREE.Mesh(new THREE.TorusGeometry(r, t, o.seg2 || 8, o.seg || 24, o.arc || Math.PI * 2), M(o, color)), x, y, z);
export const lathe = (pts, color, x = 0, y = 0, z = 0, o = {}) => fin(new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 22), M(o, color)), x, y, z);
export const tube = (pts, r, color, o = {}) => fin(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o.seg || 16, r, 7), M(o, color)), 0, 0, 0);
export const rot = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
export const scl = (m, x, y = x, z = x) => { m.scale.set(x, y, z); return m; };
export const grp = (...c) => { const g = new THREE.Group(); c.forEach(m => m && g.add(m)); return g; };
export const at = (g, x, y, z) => { g.position.set(x, y, z); return g; };
// Efeitos (luz, transparências): fora da oclusão ambiental e das sombras.
export const fx = m => { m.userData.fx = true; m.castShadow = m.receiveShadow = false; return m; };

// Funde, grupo a grupo, todas as malhas de cor lisa numa só com cores por vértice.
export function bake(g, o = {}) {
  const by = new Map(), rest = [];
  for (const c of [...g.children]) {
    if (c.isMesh && c.material.userData.flat && !c.userData.keep) {
      const k = c.material.roughness + '|' + c.material.metalness + '|' + (o.rim || '') + '|' + (c.castShadow ? 1 : 0);
      if (!by.has(k)) by.set(k, []); by.get(k).push(c); g.remove(c);
    } else rest.push(c);
  }
  for (const [k, list] of by) {
    const geos = list.map(m => {
      m.updateMatrix();
      const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(m.matrix);
      if (m.matrix.determinant() < 0) { const p = q.attributes; for (const n in p) { const a = p[n], s = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < s; j++) { const t = a.array[(i + 1) * s + j]; a.array[(i + 1) * s + j] = a.array[(i + 2) * s + j]; a.array[(i + 2) * s + j] = t; } } }
      for (const n in q.attributes) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n);
      const n = q.attributes.position.count, col = new Float32Array(n * 3), c = m.material.color;
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      q.setAttribute('color', new THREE.BufferAttribute(col, 3)); return q;
    });
    if (!merged.has(k)) {
      const [r, m] = k.split('|'), mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: +r, metalness: +m });
      if (o.rim === 'char') rim(mm, '#cfe4ff', 2.6, .75); else if (o.rim) rim(mm, '#fff0d8', 3.2, .3);
      merged.set(k, mm);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), merged.get(k)); mesh.castShadow = k.endsWith('|1'); mesh.receiveShadow = true; g.add(mesh);
    geos.forEach(q => q.dispose()); list.forEach(m => m.geometry.dispose());
  }
  for (const c of rest) if (c.isGroup) bake(c, o);
  return g;
}

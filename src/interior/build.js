// Constructor del interior: junta todas las piezas que comparten material en una sola malla, para dibujar poco.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rnd } from './paint.js';

export function createBuilder(parent) {
  const buckets = new Map(), stack = [new THREE.Matrix4()], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color();
  const top = () => stack[stack.length - 1];
  const b = {
    // Mueve el origen mientras se arma un mueble
    at(x, y, z, ry, fn, k = 1) { stack.push(top().clone().multiply(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.setScalar(k)))); fn(); stack.pop(); },
    get matrix() { return top().clone(); },
    // tint: color por vértice, para que cien libros distintos sigan siendo una sola malla
    put(g, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, tint = 0xffffff, sx = 1, sy = 1, sz = 1 } = {}) {
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(tint); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.clearGroups();
      g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))).applyMatrix4(top());
      // Se agrupa por material, piso y lado de la casa: lo que no está a la vista no se dibuja
      g.computeBoundingBox(); const c0 = g.boundingBox.getCenter(P), big = g.boundingBox.max.x - g.boundingBox.min.x > 8, cy = c0.y, key = `${mat.uuid}|${cy < -0.05 ? 0 : cy < 2.9 ? 1 : 2}|${big ? 'x' : c0.x < -0.9 ? 'a' : c0.x < 1.4 ? 'b' : 'c'}`;
      if (!buckets.has(key)) buckets.set(key, { mat, floor: +key.split('|')[1], list: [] }); buckets.get(key).list.push(g); return b;
    },
    // Caja con la textura a escala real. along: 'x' acuesta la veta
    box(w, h, d, mat, x, y, z, o = {}) {
      const g = o.r ? new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) > 0.09 ? 2 : 1, Math.min(o.r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, size = (mat.userData.size || 1) * (o.scale || 1), a = o.fixed ? 0 : rnd(), c = o.fixed ? 0 : rnd(), long = o.along || (h >= w && h >= d ? 'y' : w >= d ? 'x' : 'z');
      const ox = o.world ? x : 0, oy = o.world ? y : 0, oz = o.world ? z : 0;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i) + ox, Y = p.getY(i) + oy, Z = p.getZ(i) + oz, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); let u, v; // v sigue la veta
        if (long === 'y') { v = ny > 0.7 ? Z : Y; u = nx > 0.7 ? Z : X; } else if (long === 'x') { v = nx > 0.7 ? Z : X; u = ny > 0.7 ? Z : Y; } else { v = ny > 0.7 || nx > 0.7 ? Z : X; u = nx > 0.7 ? Y : ny > 0.7 ? X : Y; }
        uv.setXY(i, u / size + a, v / size + c);
      }
      return b.put(g, mat, x, y, z, o);
    },
    // Tela o almohadón: caja redondeada y un poco inflada
    soft(w, h, d, mat, x, y, z, o = {}) { const g = new RoundedBoxGeometry(w, h, d, o.wave || o.puff > 0.2 ? 5 : 3, Math.min(o.r || 0.07, w / 2.05, h / 2.05, d / 2.05)), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, puff = o.puff ?? 0.12, sz = (mat.userData.size || 1); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = (1 - (2 * X / w) ** 2) * (1 - (2 * Z / d) ** 2); uv.setXY(i, (Math.abs(n.getX(i)) > 0.7 ? Z : X) / sz, (Math.abs(n.getY(i)) > 0.7 ? Z : Y) / sz); p.setY(i, Y * (1 + puff * k) + (o.wave || 0) * Math.sin(X * 17 + Z * 5) * Math.sin(Z * 13)); } g.computeVertexNormals(); return b.put(g, mat, x, y, z, o); },
    cyl(r1, r2, h, mat, x, y, z, o = {}) { const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || 16, 1, !!o.open), uv = g.attributes.uv, s = mat.userData.size || 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * Math.max(r1, r2) * 6.28) / s, (uv.getY(i) * h) / s); return b.put(g, mat, x, y, z, o); },
    ball(r, mat, x, y, z, o = {}) { return b.put(new THREE.SphereGeometry(r, o.seg || 16, (o.seg || 16) * 0.7 | 0), mat, x, y, z, o); },
    lathe(pts, mat, x, y, z, o = {}) { let area = 0; pts.forEach(([r, h], i) => { const [r2, h2] = pts[(i + 1) % pts.length]; area += r * h2 - r2 * h; }); if (pts.length > 2 && area < 0) pts = [...pts].reverse(); /* la cara siempre para afuera */ return b.put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), o.seg || 24), mat, x, y, z, o); },
    tube(pts, r, mat, o = {}) { return b.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.shut), o.seg || pts.length * 6, r, o.sides || 8, !!o.shut), mat, 0, 0, 0, o); },
    ring(R, r, mat, x, y, z, o = {}) { return b.put(new THREE.TorusGeometry(R, r, 8, o.seg || 24), mat, x, y, z, o); },
    // Plano con la imagen entera, o repetida cada "size" metros
    sheet(w, h, mat, x, y, z, o = {}) { const g = new THREE.PlaneGeometry(w, h, o.nx || 1, o.ny || 1); if (mat.userData.size && !o.whole) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) - 0.5) * w + (o.world ? o.u || 0 : 0)) / mat.userData.size, ((uv.getY(i) - 0.5) * h + (o.v || 0)) / mat.userData.size); } o.shape?.(g.attributes.position); if (o.shape) g.computeVertexNormals(); return b.put(g, mat, x, y, z, o); },
    done() { for (const { mat, list, floor } of buckets.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.userData.floor = floor; m.castShadow = !mat.transparent && !mat.userData.noShadow; m.receiveShadow = !mat.isMeshBasicMaterial; m.matrixAutoUpdate = false; list.forEach((g) => g.dispose()); parent.add(m); } buckets.clear(); },
  };
  return b;
}

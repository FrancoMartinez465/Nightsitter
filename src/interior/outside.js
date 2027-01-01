// El monte de noche que se ve por las ventanas: cielo con luna, lomas, pinos a distintas distancias, cerco, pasto y niebla.
// Está armado de verdad alrededor de la casa: al moverte, lo cercano corre más rápido que lo lejano.
import * as THREE from 'three';
import * as T from '../textures.js';
import { UP, X0, X1, Z1 } from './plan.js';

const FLOOR = -0.42, MOON = new THREE.Vector3(-0.2, 0.2, 0.95).normalize();
const NOISE = `float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
// El color de la niebla, más clara del lado de la luna. El cielo usa el mismo, así los árboles lejanos se pierden en él
const HAZE = `vec3 haze(vec3 d){float m=max(dot(d,moon),0.);return vec3(.017,.027,.034)+vec3(.030,.040,.044)*pow(m,4.)+vec3(.05,.056,.054)*pow(m,24.);}`;

export function createOutside(scene, windows, quality = 1) {
  const root = new THREE.Group(); root.name = 'afuera'; scene.add(root); let seed = 71; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const lit = windows.filter((w) => w.y > 0).slice(0, 8), shared = { moon: { value: MOON }, t: { value: 0 }, win: { value: lit.map((w) => (w.axis === 'x' ? new THREE.Vector3(w.c, w.y, w.at) : new THREE.Vector3(w.at, w.y, w.c))) }, dir: { value: lit.map((w) => (w.axis === 'x' ? new THREE.Vector3(0, 0, w.out) : new THREE.Vector3(w.out, 0, 0))) } };
  // kind 0: hojas con textura, 1: madera, 2: piso
  const matter = (kind, map, tone, sway = 0) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { KIND: kind, N: lit.length }, uniforms: { ...shared, map: { value: map }, tone: { value: new THREE.Color(...tone) }, sway: { value: sway } },
    vertexShader: `varying vec3 w,n;varying vec2 u;varying float k;uniform float t,sway;
      void main(){u=uv;vec4 p=vec4(position,1.);n=normal;k=1.;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;n=mat3(instanceMatrix)*n;k=.72+.5*fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*1.31);
      #endif
        p.xz+=sway*uv.y*uv.y*vec2(sin(t*.7+p.x*.4+p.z*.2),cos(t*.55+p.z*.35))*(.6+.4*sin(t*.23+p.x*.1));w=p.xyz;n=normalize(n);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 w,n;varying vec2 u;varying float k;uniform sampler2D map;uniform vec3 moon,tone,win[N],dir[N];uniform float t;${NOISE}${HAZE}
      void main(){vec3 c=tone*k,N3=normalize(n);
      #if KIND==0
        vec4 q=texture2D(map,u);if(q.a<.42)discard;c*=q.rgb;float up=.55+.45*u.y,side=.65+.35*abs(dot(N3,moon));
      #elif KIND==1
        if(!gl_FrontFacing)N3=-N3;float v=n2(vec2(u.x*26.,w.y*2.2))*.6+n2(vec2(u.x*70.,w.y*7.))*.4;c*=.35+1.1*v;float up=1.,side=.35+.9*max(dot(N3,moon),0.);
      #else
        float g=n2(w.xz*.55)*.5+n2(w.xz*2.7)*.3+n2(w.xz*11.)*.2;c*=.35+1.3*g;float up=1.,side=.8;
      #endif
        vec3 l=vec3(.20,.29,.36)*up*side;
        for(int i=0;i<N;i++){vec3 q=w-win[i];float d2=dot(q,q),a=dot(q,dir[i])/sqrt(d2+.01);l+=vec3(1.,.58,.26)*1.5*smoothstep(.05,.75,a)/(1.+d2*.13);} // la luz de la casa que sale por el vidrio
        vec3 d=w-cameraPosition;float r=length(d);d/=r;
        float mist=exp(-max(w.y+.5,0.)*.55)*(.55+.9*n2(w.xz*.16+vec2(t*.05,t*.02))),f=1.-exp(-max(r-3.,0.)*(.026+.062*mist));
        gl_FragColor=vec4(mix(c*l,haze(d)*(1.+.25*mist),f),1.);}` });

  // Cielo: luna atrás de las nubes, estrellas y dos filas de lomas con pinos
  const sky = new THREE.Mesh(new THREE.SphereGeometry(52, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: shared, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 moon;uniform float t;${NOISE}${HAZE}
      float ridge(float a,float n,float s){float x=a*n,i=floor(x),v=0.;for(int j=-1;j<2;j++){float c=i+float(j),h=.55+.45*h2(vec2(c,s)),q=abs(x-c-.5-.3*(h2(vec2(c,s+3.))-.5));v=max(v,h*(1.-q*1.25)+.03*sin(q*70.));}return v;}
      void main(){vec3 d=normalize(p);float h=d.y,a=atan(d.x,d.z),m=max(dot(d,moon),0.);
        vec3 c=mix(vec3(.013,.022,.031),vec3(.003,.006,.011),smoothstep(.0,.7,h));
        vec2 q=d.xz/(max(h,0.)+.22);float cl=smoothstep(.36,.8,n2(q*1.3+t*.006)*.55+n2(q*2.9-t*.004)*.3+n2(q*6.3)*.15);
        vec2 s=vec2(a*70.,asin(clamp(h,-1.,1.))*70.),g=floor(s);float o=h2(g);c+=vec3(.5,.58,.66)*step(.965,o)*smoothstep(.16,.0,length(fract(s)-.5-.3*vec2(h2(g+3.)-.5,h2(g+7.)-.5)))*(1.-cl)*smoothstep(.12,.4,h);
        c+=vec3(.95,.97,.88)*smoothstep(.99885,.99905,m)*(.75+.35*n2(d.xy*90.))*(1.-cl*.55);
        c+=vec3(.10,.115,.115)*pow(m,60.)+vec3(.024,.03,.034)*pow(m,8.);
        c=mix(c,vec3(.010,.015,.019)+vec3(.13,.14,.13)*pow(m,14.),cl*.62);
        vec3 z=haze(d);c=mix(c,z,1.-smoothstep(.0,.3,h));
        float r1=.12+.05*sin(a*2.3+1.)+.03*sin(a*5.1)+.05*ridge(a,34.,1.),r2=.05+.035*sin(a*1.7+4.)+.075*ridge(a,21.,9.);
        c=mix(c,mix(z,vec3(.006,.011,.014),.34),smoothstep(.004,-.004,h-r1));c=mix(c,mix(z,vec3(.004,.008,.010),.3),smoothstep(.003,-.003,h-r2)*smoothstep(-.25,.06,h));
        gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -5; root.add(sky);

  const away = (x, z) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z1 - z, 0, z)), path = (z) => 0.3 + 1.4 * Math.sin(z * 0.16);
  const hills = (x, z) => FLOOR + (0.16 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.42) + 0.1 * Math.sin(x * 1.3 + z * 0.9)) * Math.min(1, away(x, z) / 3) + 0.02 * Math.max(0, away(x, z) - 12) ** 1.35;
  { const g = new THREE.PlaneGeometry(96, 96, 96, 96).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, away(p.getX(i), p.getZ(i)) < 0.05 ? FLOOR - 0.5 : hills(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const cut = [], ix = g.index.array; for (let i = 0; i < ix.length; i += 3) if (![0, 1, 2].some((k) => away(p.getX(ix[i + k]), p.getZ(ix[i + k])) < 0.05)) cut.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(cut); root.add(new THREE.Mesh(g, matter(2, null, [0.13, 0.11, 0.08]))); }
  const cross = (w, h, n = 2) => { const P = [], U = [], Q = []; for (let i = 0; i < n; i++) { const a = (i * Math.PI) / n, c = (Math.cos(a) * w) / 2, s = (Math.sin(a) * w) / 2, o = i * 4; P.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s); U.push(0, 0, 1, 0, 1, 1, 0, 1); Q.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(Q); g.computeVertexNormals(); return g; };
  const inMoon = (x, z) => z > 5 && Math.abs(x + 3.4 - (z * MOON.x) / MOON.z) < 1.6 + z * 0.06; // un claro para que la luna se vea desde el living
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sets = [];
  // Reparte cosas alrededor de la casa, entre dos distancias, y deja libre el camino de entrada
  const plant = (geo, mat, n, near, far, pow, size, tall = 1, clear = 2.4) => { const im = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { let x, z, d, tries = 0; do { const a = R(0, Math.PI * 2), r = near + Math.pow(R(), pow) * (far - near); x = (X0 + X1) / 2 + Math.cos(a) * (6.2 + r); z = Z1 / 2 + Math.sin(a) * (4.2 + r); d = away(x, z); } while ((d < near || (far > 15 && inMoon(x, z)) || (z > 0 && Math.abs(x - path(z)) < clear)) && ++tries < 60); const s = R(...size); im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, hills(x, z) - (z > 0 && z < 2.6 && x > -1.8 && x < 2.5 ? 9 : 0.08), z), q.setFromEuler(e.set(R(-0.03, 0.03), R(0, 6.3), R(-0.03, 0.03))), new THREE.Vector3(s, s * R(0.9, 1.15) * tall, s))); } im.userData.n = n; im.frustumCulled = false; sets.push(im); root.add(im); return im; };
  const pine = matter(0, T.pine(), [1.75, 1.7, 1.75], 0.16), bare = matter(0, T.autumn(false), [1.5, 1.4, 1.3], 0.12), bark = matter(1, null, [0.2, 0.15, 0.115]);
  plant(cross(5, 10, 3), pine, 34, 5.5, 13, 1, [0.55, 1.05]); plant(cross(5, 10), pine, 230, 12, 38, 0.8, [0.85, 1.5]); plant(cross(6, 6.5), bare, 26, 6, 22, 1, [0.7, 1.2]);
  { const g = new THREE.CylinderGeometry(0.13, 0.27, 15, 12, 6).translate(0, 7.5, 0); plant(g, bark, 40, 4.5, 22, 0.9, [0.7, 1.3]); }
  plant(cross(1.15, 0.6, 3), matter(0, T.grass(), [0.8, 0.68, 0.55], 0.05), 620, 0.5, 15, 1.1, [0.55, 1.2], 1, 0.9);
  { // techo de la galería, abajo de la ventana de los padres: filas de tejuelas
    const tile = matter(1, null, [0.06, 0.057, 0.055]); for (let r = 0; r < 9; r++) { const z = -1.6 + r * 0.27, g = new THREE.BoxGeometry(5.3, 0.03, 0.33); const m = new THREE.Mesh(g.applyMatrix4(m4.compose(new THREE.Vector3((X0 - 0.9) / 2 - 0.05, UP + 0.28 - r * 0.05, z), q.setFromEuler(e.set(0.24, 0, 0)), new THREE.Vector3(1, 1, 1))), tile); root.add(m); } }
  { // Cerco viejo, con algún palo caído
    const pos = [], add = (g, x, y, z, ry, rz = 0) => { g = g.toNonIndexed(); g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, rz)), new THREE.Vector3(1, 1, 1))); pos.push(g); };
    const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, y = hills(x, z); if (z > 0 && Math.abs(x - path(z)) < 1.5) continue; add(new THREE.CylinderGeometry(0.055, 0.07, 1.35, 8), x, y + 0.6, z, R(0, 6), R(-0.09, 0.09)); if (i === n) continue; const mx = x + (x1 - x0) / n / 2, mz = z + (z1 - z0) / n / 2; if (z > 0 && Math.abs(mx + 0.6 - path(z)) < 2) continue; for (const h of [0.48, 0.98]) { const down = R() < 0.14; add(new THREE.BoxGeometry(L / n + 0.16, 0.09, 0.035), mx, hills(mx, mz) + (down ? h * 0.55 : h), mz, ry, down ? R(0.2, 0.38) : R(-0.025, 0.025)); } } };
    run(-15, 6.2, 15, 6.2); run(-12, 6.2, -12, -15); run(12.2, 6.2, 12.2, -15);
    let n = 0; for (const g of pos) n += g.attributes.position.count; const out = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const g of pos) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); } root.add(new THREE.Mesh(out, matter(1, null, [0.2, 0.165, 0.13])));
  }
  root.traverse((m) => { m.castShadow = m.receiveShadow = false; m.userData.noShadow = true; });
  return { root, quality(k) { for (const im of sets) im.count = Math.ceil(im.userData.n * k); }, update(t, y) { shared.t.value = t; root.visible = y > -1.2; } };
}

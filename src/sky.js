// Dispersión atmosférica: el color del cielo y del aire sale de cómo la luz del sol rebota en
// las moléculas (Rayleigh), en la bruma (Mie) y de lo que absorbe el ozono. Se calcula en una
// textura chica, y solo cuando el sol se mueve. Con day = 0 es noche cerrada.
import * as THREE from 'three';

const BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 9e-6, BO = [0.65e-6, 1.881e-6, 0.085e-6], G = 0.78, RE = 6.371e6, RA = 6.471e6, HR = 8000, HM = 1200, EYE = RE + 700;
const f = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x)), v3 = (a) => `vec3(${a.map(f).join(',')})`;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const SCATTER = `
  float far(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,k=b*b-c;return k<0.?-1.:-b+sqrt(k);}
  bool ground(vec3 o,vec3 d){float b=dot(o,d),k=b*b-dot(o,o)+${f(RE)}*${f(RE)};return b<0.&&k>0.;}
  vec3 scatter(vec3 d,vec3 sun){
    vec3 o=vec3(0.,${f(EYE)},0.),R=vec3(0.),M=vec3(0.);float len=far(o,d,${f(RA)}),prev=0.;vec3 depth=vec3(0.);
    for(int i=0;i<28;i++){float e=(float(i)+1.)/28.;e=e*e*len;float ds=e-prev;vec3 p=o+d*(prev+ds*.5);prev=e;
      float h=length(p)-${f(RE)};vec3 rho=vec3(exp(-h/${f(HR)}),exp(-h/${f(HM)}),max(0.,1.-abs(h-25000.)/15000.))*ds;depth+=rho;
      if(ground(p,sun))continue;
      float l=far(p,sun,${f(RA)})/8.;vec3 q=vec3(0.);for(int j=0;j<8;j++){float k=length(p+sun*l*(float(j)+.5))-${f(RE)};q+=vec3(exp(-k/${f(HR)}),exp(-k/${f(HM)}),max(0.,1.-abs(k-25000.)/15000.))*l;}
      vec3 a=depth+q,t=exp(-(${v3(BR)}*a.x+vec3(${f(BM * 1.1)})*a.y+${v3(BO)}*a.z));R+=t*rho.x;M+=t*rho.y;}
    float m=dot(d,sun),g=${f(G)};
    return R*${v3(BR)}*.0596831*(1.+m*m)+M*${f(BM)}*.1193662*((1.-g*g)*(1.+m*m))/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5));}`;

// La misma cuenta en la CPU, para teñir la niebla y las luces con el color del horizonte
function scatterAt(d, s) {
  const far = (o, v, r) => { const b = o[0] * v[0] + o[1] * v[1] + o[2] * v[2], k = b * b - (o[0] ** 2 + o[1] ** 2 + o[2] ** 2) + r * r; return k < 0 ? -1 : -b + Math.sqrt(k); };
  const dens = (p) => { const h = Math.hypot(...p) - RE; return [Math.exp(-h / HR), Math.exp(-h / HM), Math.max(0, 1 - Math.abs(h - 25000) / 15000)]; };
  const o = [0, EYE, 0], len = far(o, d, RA), D = [0, 0, 0], R = [0, 0, 0], M = [0, 0, 0]; let prev = 0;
  for (let i = 0; i < 20; i++) {
    const e = ((i + 1) / 20) ** 2 * len, ds = e - prev, m = prev + ds / 2, p = [d[0] * m, o[1] + d[1] * m, d[2] * m]; prev = e;
    const rho = dens(p).map((x) => x * ds); rho.forEach((x, k) => { D[k] += x; });
    const b = p[0] * s[0] + p[1] * s[1] + p[2] * s[2]; if (b < 0 && b * b - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2) + RE * RE > 0) continue;
    const l = far(p, s, RA) / 6, q = [0, 0, 0]; for (let j = 0; j < 6; j++) { const t = l * (j + 0.5); dens([p[0] + s[0] * t, p[1] + s[1] * t, p[2] + s[2] * t]).forEach((x, k) => { q[k] += x * l; }); }
    for (let k = 0; k < 3; k++) { const t = Math.exp(-(BR[k] * (D[0] + q[0]) + BM * 1.1 * (D[1] + q[1]) + BO[k] * (D[2] + q[2]))); R[k] += t * rho[0]; M[k] += t * rho[1]; }
  }
  const m = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], pm = (0.1193662 * (1 - G * G) * (1 + m * m)) / ((2 + G * G) * (1 + G * G - 2 * G * m) ** 1.5);
  return R.map((r, k) => r * BR[k] * 0.0596831 * (1 + m * m) + M[k] * BM * pm);
}
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/* Perspectiva aérea: la niebla de todos los materiales brilla hacia el lado del sol. Los valores
   son objetos comunes para que three no los copie y todos los materiales lean los mismos. */
const air = { sun: { x: 0, y: 0, z: -1 }, glow: { x: 0, y: 0, z: 0 }, low: { x: 0, y: 0 } }; // low: niebla pegada al piso, cuánta y a qué altura
{
  const C = THREE.ShaderChunk, U = { airSun: { value: air.sun }, airGlow: { value: air.glow }, airLow: { value: air.low } };
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;varying vec3 vAir;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = length(mvPosition.xyz);vAir=mvPosition.xyz*mat3(viewMatrix);');
  C.fog_pars_fragment = C.fog_pars_fragment.replace('uniform vec3 fogColor;', 'uniform vec3 fogColor,airSun,airGlow;uniform vec2 airLow;varying vec3 vAir;');
  C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', 'if(airLow.x>0.){float up=max(0.,cameraPosition.y+vAir.y-airLow.y);fogFactor=1.-(1.-fogFactor)*exp(-airLow.x*max(0.,length(vAir)-7.)*exp(-up*.42));}gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+airGlow*pow(.16/(1.36-1.2*dot(normalize(vAir),airSun)),1.5),fogFactor);');
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'sprite', 'points', 'dashed']) Object.assign(THREE.ShaderLib[k].uniforms, U);
}

export function createSky(renderer, azimuth = [-0.42, -0.9]) {
  const lut = new THREE.WebGLRenderTarget(192, 96, { type: THREE.HalfFloatType, depthBuffer: false }); lut.texture.wrapS = THREE.RepeatWrapping;
  const bake = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { sun: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;varying vec2 u;uniform vec3 sun;${SCATTER}
      void main(){float a=(u.x-.5)*6.2831853,e=u.y*u.y*1.5707963+.002;gl_FragColor=vec4(scatter(vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)),sun)*1e2,1.);}` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bake), stage = new THREE.Scene().add(quad), eye = new THREE.Camera(); quad.frustumCulled = false;
  const uniforms = { mist: { value: new THREE.Vector3() }, wood: { value: 0 }, airSun: { value: air.sun }, airGlow: { value: air.glow }, day: { value: 0 }, sun: { value: new THREE.Vector3() }, lut: { value: lut.texture }, gain: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false, uniforms,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform float day,gain,wood;uniform vec3 sun,mist,airSun,airGlow;uniform sampler2D lut;
      float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      vec3 air(vec3 d){return texture2D(lut,vec2(atan(d.x,-d.z)/6.2831853+.5,sqrt(asin(clamp(d.y,0.,1.))/1.5707963))).rgb*gain;}
      void main(){vec3 d=normalize(p);float h=d.y;
      vec3 c=mix(vec3(.034,.05,.047),vec3(.006,.009,.011),smoothstep(.05,.55,h))*(1.-.8*smoothstep(0.,.3,day));
      if(day>.001){
        vec3 k=air(d);float near=.5+.5*dot(normalize(d.xz+1e-4),normalize(sun.xz));
        vec2 q=d.xz/(max(h,0.)+.13)*vec2(1.1,2.3);float f=n2(q)*.55+n2(q*2.1+7.)*.3+n2(q*4.3)*.15,cl=smoothstep(.42,.8,f)*smoothstep(.0,.12,h);
        // Nubes: por abajo las prende la luz que llega rasante desde el horizonte
        vec3 lit=air(normalize(vec3(sun.x,.03,sun.z)))*.62,sh=air(normalize(vec3(-sun.x,.25,-sun.z)))*.75;
        k=mix(k,mix(sh,lit,near*near*(1.-smoothstep(.1,.65,h))),cl*.7);
        k+=vec3(1.,.42,.14)*pow(max(dot(d,sun),0.),900.)*6.*smoothstep(-.012,.02,sun.y)*(1.-cl*.6);
        c+=k*smoothstep(0.,.3,day);
      }
      c=mix(c,mist,(1.-smoothstep(-.02,.17,h))*.9*(1.-smoothstep(.12,.5,day)));
      // Adentro del monte el horizonte es niebla, del mismo color que la que tapa los árboles: así no quedan agujeros al fondo
      if(wood>.5)c=mix(c,mist+airGlow*pow(.16/(1.36-1.2*dot(d,airSun)),1.5),1.-smoothstep(.03,.2,h));
      gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false;
  let baked = -1; const tint = { side: [1, 1, 1], sun: [1, 1, 1] };
  return {
    sky, uniforms, tint,
    // Mueve el sol. Devuelve los tintes del aire: hacia el sol y hacia los costados.
    set(day) {
      uniforms.day.value = day; if (day < 0.001 || Math.abs(day - baked) < 0.004) return tint;
      baked = day; const e = (-6.5 + 10 * day) * Math.PI / 180, s = new THREE.Vector3(azimuth[0], 0, azimuth[1]).normalize().multiplyScalar(Math.cos(e)); s.y = Math.sin(e);
      uniforms.sun.value.copy(s); bake.uniforms.sun.value.copy(s); const old = renderer.getRenderTarget(); renderer.setRenderTarget(lut); renderer.render(stage, eye); renderer.setRenderTarget(old);
      const sun = [s.x, s.y, s.z], w = Math.hypot(s.x, s.z), dir = (a, y) => { const c = Math.cos(a), n = Math.sin(a), k = Math.sqrt(1 - y * y) / w; return [(s.x * c - s.z * n) * k, y, (s.x * n + s.z * c) * k]; };
      const A = scatterAt(dir(0, 0.05), sun), B = scatterAt(dir(1.9, 0.12), sun), la = lum(A) || 1e-9, lb = lum(B) || 1e-9;
      uniforms.gain.value = (0.1 + 0.58 * smooth(0, 1, day)) / (la * 1e2); // el ojo se acostumbra: la exposición sube cuando baja el sol
      tint.sun = A.map((x) => (x / la) * 0.72 + 0.28); tint.side = B.map((x) => x / lb); return tint;
    },
    // Tiñe la niebla de una escena. level es la luminosidad; turn, cuánto giró el horizonte.
    low(amount, y) { air.low.x = amount; air.low.y = y; },
    haze(fog, level, night, day, glow, turn = 0) {
      const k = smooth(0, 0.35, day), c = tint.side; fog.color.setRGB(c[0] * level, c[1] * level, c[2] * level).lerp(night, 1 - k);
      const s = uniforms.sun.value, cs = Math.cos(turn), sn = Math.sin(turn); air.sun.x = s.x * cs + s.z * sn; air.sun.y = Math.max(0.02, s.y); air.sun.z = -s.x * sn + s.z * cs;
      ['x', 'y', 'z'].forEach((a, i) => { air.glow[a] = tint.sun[i] * glow * k; }); uniforms.mist.value.set(fog.color.r, fog.color.g, fog.color.b);
    },
  };
}

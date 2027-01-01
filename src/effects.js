// Brillos y corrección de color. Lo pesado se apaga en calidad baja.
import * as THREE from 'three';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

// Brillo de las luces: se separa lo más claro, se achica y difumina varias veces, y se suma a la imagen
export function createBloom(renderer, draw) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: false };
  const levels = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, opt)), ups = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, opt));
  const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: VS, fragmentShader });
  const down = mat({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 u;
    vec3 s(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(6.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.62,1.5,l);}return c;}
    void main(){gl_FragColor=vec4(s(vec2(0))*.5+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125,1.);}`);
  const up = mat({ t: { value: null }, add: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t,add;uniform vec2 px;varying vec2 u;
    void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,u+vec2(x,y)*px).rgb*w;}
    gl_FragColor=vec4(c/16.*.85+texture2D(add,u).rgb,1.);}`);
  let count = 0;
  return {
    get texture() { return ups[0].texture; },
    resize(w, h, n) {
      count = n;
      levels.forEach((l, i) => l.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      ups.forEach((l, i) => l.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    },
    render(source) {
      if (!count) return;
      let from = source;
      for (let i = 0; i < count; i++) { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; draw(down, levels[i]); from = levels[i]; }
      for (let i = count - 2; i >= 0; i--) { up.uniforms.t.value = from.texture; up.uniforms.add.value = levels[i].texture; up.uniforms.px.value.set(1 / from.width, 1 / from.height); draw(up, ups[i]); from = ups[i]; }
    },
  };
}

// Sombra de contacto: donde dos cosas se juntan (el pie de un tronco, el pasto, los marcos) llega menos luz.
// Sale de la profundidad: por cada punto se mira alrededor cuánto lo tapan sus vecinos.
export function createContact(draw) {
  const opt = { depthBuffer: false, format: THREE.RedFormat }, raw = new THREE.WebGLRenderTarget(4, 4, opt), out = new THREE.WebGLRenderTarget(4, 4, opt), mat = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, defines, vertexShader: VS, fragmentShader });
  const shared = { depth: { value: null }, inv: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, zoom: { value: 1 }, aspect: { value: 1 } }, POS = 'uniform sampler2D depth;uniform mat4 inv;uniform vec2 px;varying vec2 u;vec3 at(vec2 p){vec2 s=vec2(textureSize(depth,0));p=(floor(p*s+.01)+.5)/s;/* justo al centro del punto: si no, las paredes planas salen rayadas */vec4 q=inv*vec4(p*2.-1.,texture2D(depth,p).r*2.-1.,1.);return q.xyz/q.w;}';
  const look = mat(shared, `${POS}uniform float zoom,aspect;
    void main(){if(texture2D(depth,u).r>.99999){gl_FragColor=vec4(1.);return;}vec3 p=at(u),r=at(u+vec2(px.x,0.)),l=at(u-vec2(px.x,0.)),t=at(u+vec2(0.,px.y)),b=at(u-vec2(0.,px.y));
    vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b,n=normalize(cross(dx,dy));
    float z=-p.z,R=.7,rad=min(.16,R*zoom*.5/z),a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;
    for(int i=0;i<TAPS;i++){float k=(float(i)+.5)/float(TAPS),g=a+k*6.2832*5.;vec3 v=at(u+vec2(cos(g)/aspect,sin(g))*rad*k)-p;float d=dot(v,v),f=max(0.,R*R-d);s+=f*f*f*max(0.,(dot(v,n)-.012-.0022*z)/(d+.012));}
    float o=max(0.,1.-s*3.1/(R*R*R*R*R*R)/float(TAPS)*.72);gl_FragColor=vec4(mix(o,1.,smoothstep(26.,44.,z)));}`, { TAPS: 12 });
  const calm = mat({ ...shared, t: { value: null } }, `${POS}uniform sampler2D t;void main(){float z=at(u).z,w=0.,s=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=u+(vec2(x,y)+.5)*px;float k=1./(.03+abs(at(q).z-z));s+=texture2D(t,q).r*k;w+=k;}gl_FragColor=vec4(s/w);}`);
  let taps = 0; return {
    texture: out.texture, get on() { return taps > 0; },
    resize(w, h, n, scale) { taps = n; for (const r of [raw, out]) r.setSize(n ? Math.max(2, (w * scale) | 0) : 2, n ? Math.max(2, (h * scale) | 0) : 2); shared.px.value.set(1 / raw.width, 1 / raw.height); if (n && look.defines.TAPS !== n) { look.defines.TAPS = n; look.needsUpdate = true; } },
    render(camera, depth) { shared.depth.value = depth; shared.inv.value.copy(camera.projectionMatrixInverse); shared.zoom.value = camera.projectionMatrix.elements[5]; shared.aspect.value = camera.aspect; draw(look, raw); calm.uniforms.t.value = raw.texture; draw(calm, out); },
  };
}

// Pasada final: brillo, corrección de color, viñeta y grano
export const createGrade = () => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { t: { value: null }, glow: { value: null }, glowOn: { value: 0 }, fog: { value: null }, fogOn: { value: 0 }, contact: { value: null }, contactOn: { value: 0 }, depth: { value: null }, fogPx: { value: new THREE.Vector2() }, time: { value: 0 }, bright: { value: 1 }, tired: { value: 0 }, sharp: { value: 0.42 }, dark: { value: 0 }, size: { value: new THREE.Vector2() } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D t,glow,fog,depth,contact;uniform float contactOn;uniform vec2 fogPx;uniform float time,bright,dark,glowOn,fogOn,tired,sharp;uniform vec2 size;varying vec2 u;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float far(vec2 p){return 1./(1.0008-texture2D(depth,p).r);}
    // La niebla se calcula en chico: al agrandarla se respetan los bordes de las cosas
    vec4 haze(){float z=far(u),w=0.;vec4 s=vec4(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 p=u+vec2(x,y)*fogPx;float k=(x==0?2.:1.)*(y==0?2.:1.)/(1.+8.*abs(far(p)-z)/z)+1e-3;s+=texture2D(fog,p)*k;w+=k;}return s/w;}
    // La sombra de contacto también va en chico: se promedia solo con vecinos que estén a la misma distancia, así el borde de un estante no sale dentado
    float nook(){vec2 s=vec2(textureSize(contact,0)),q=u*s-.5,b=floor(q),f=q-b;float z=far(u),w=0.,o=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++){vec2 i=vec2(x,y),p=(b+i+.5)/s;float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+.02;k/=1e-3+pow(abs(far(p)-z)/z,2.)*40.;o+=texture2D(contact,p).r*k;w+=k;}return o/w;}
    void main(){vec2 d=u-.5;float r=dot(d,d);
    vec3 c=texture2D(t,u).rgb;vec2 px=1./size;
    // Enfoque: realza los bordes finos sin tocar los brillos fuertes
    vec3 soft=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c=max(c+clamp((c-soft)*sharp/(1.+max(dot(c,vec3(.33)),dot(soft,vec3(.33)))*6.),-c*.35,c*.35+.004),0.);
    if(contactOn>.05){float o=nook();c*=mix(vec3(1.),mix(vec3(.05,.06,.08),vec3(1.),o),.85*contactOn*(1.-smoothstep(.8,2.5,dot(c,vec3(.33)))));}
    if(fogOn>.5){vec4 f=haze();c=c*f.a+f.rgb;}
    if(glowOn>.5)c+=texture2D(glow,u).rgb*.22;
    c*=bright*(1.-dark);c*=1.-r*(.95+tired*1.5);
    // Color: sombras frías, luces cálidas, un poco más de contraste
    float l=dot(c,vec3(.2126,.7152,.0722)),s=smoothstep(0.,.32,l);
    c*=mix(vec3(.86,1.02,1.12),vec3(1.07,1.,.9),s);
    c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,mix(.84,1.06,s));
    c=max(c,0.);c=.18*pow(c/.18,vec3(1.07));
    c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
    float n=h(floor(u*size/1.5)+floor(time*18.)*17.)-.5;
    c+=n*(.02-.01*c.g)*(1.-dark*.75);gl_FragColor=vec4(c,1.);}`,
});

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

// Pasada final: brillo, corrección de color, viñeta y grano
export const createGrade = () => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { t: { value: null }, glow: { value: null }, glowOn: { value: 0 }, fog: { value: null }, fogOn: { value: 0 }, depth: { value: null }, fogPx: { value: new THREE.Vector2() }, time: { value: 0 }, bright: { value: 1 }, tired: { value: 0 }, sharp: { value: 0.42 }, dark: { value: 0 }, size: { value: new THREE.Vector2() } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D t,glow,fog,depth;uniform vec2 fogPx;uniform float time,bright,dark,glowOn,fogOn,tired,sharp;uniform vec2 size;varying vec2 u;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float far(vec2 p){return 1./(1.0008-texture2D(depth,p).r);}
    // La niebla se calcula en chico: al agrandarla se respetan los bordes de las cosas
    vec4 haze(){float z=far(u),w=0.;vec4 s=vec4(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 p=u+vec2(x,y)*fogPx;float k=(x==0?2.:1.)*(y==0?2.:1.)/(1.+8.*abs(far(p)-z)/z)+1e-3;s+=texture2D(fog,p)*k;w+=k;}return s/w;}
    void main(){vec2 d=u-.5;float r=dot(d,d);
    vec3 c=texture2D(t,u).rgb;vec2 px=1./size;
    // Enfoque: realza los bordes finos sin tocar los brillos fuertes
    vec3 soft=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c=max(c+clamp((c-soft)*sharp/(1.+max(dot(c,vec3(.33)),dot(soft,vec3(.33)))*6.),-c*.35,c*.35+.004),0.);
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

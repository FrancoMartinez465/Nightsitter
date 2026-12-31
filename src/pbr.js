// Materiales PBR generados en la placa de video al cargar: color, relieve (normales) y rugosidad.
// En calidad baja cada uno se cambia por su versión simple, con el mismo color y sin relieve.
import * as THREE from 'three';

const NOISE = `precision highp float;varying vec2 u;
  float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
  float vn(vec2 p,vec2 P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h1(mod(i,P)),h1(mod(i+vec2(1,0),P)),f.x),mix(h1(mod(i+vec2(0,1),P)),h1(mod(i+vec2(1,1),P)),f.x),f.y);}
  float fbm(vec2 p,vec2 P){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,P);p=p*2.+17.;P*=2.;a*=.5;}return s;}
  // Celdas: distancia al centro más cercano, al borde, y un número por celda
  vec3 cell(vec2 p,vec2 P){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P),o=h2(c);float d=length(g+o*.8+.1-f);if(d<a){b=a;a=d;id=h1(c+7.7);}else b=min(b,d);}return vec3(a,b-a,id);}
  // Hojas caídas: una por celda, girada al azar
  vec3 leaves(vec2 p,vec2 P,float seed){vec2 i=floor(p),f=fract(p);vec3 r=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P),o=h2(c+seed);float id=h1(c+seed*1.7),a=id*6.283,s=.34+.3*o.x;vec2 q=g+o-f;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q/s;
    float w=.42*(1.-q.x*q.x)*(1.+.25*sin(q.x*14.)),d=w-abs(q.y);if(abs(q.x)<1.&&d>0.&&o.y>.22){float k=.3+.6*fract(id*9.3)+.12*smoothstep(0.,.1,d)-.14*smoothstep(.05,0.,abs(q.y));if(k>r.x)r=vec3(k,fract(id*31.7),smoothstep(0.,.08,d));}}return r;}
  // Palitos y agujas de pino: uno por celda, con curva. w es el grosor
  vec2 sticks(vec2 p,vec2 P,float seed,float w,float some){vec2 i=floor(p),f=fract(p),r=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,P),o=h2(c+seed);float id=h1(c+seed*2.3),a=id*6.283;if(o.y>some)continue;vec2 q=g+o-f;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;q.y+=(fract(id*7.7)-.5)*.5*q.x*q.x;
    float t=w*(1.-.5*abs(q.x)),k=smoothstep(t,t*.35,abs(q.y))*smoothstep(.85,.75,abs(q.x));if(k>r.x)r=vec2(k,fract(id*17.3));}return r;}`;

// Maderas de adentro, sin el juntado grueso de las tablas de afuera. n tablas por textura, k: cada cuánto un nudo, j: ancho y negro de la junta, ends: juntas a lo largo
function plank(n, k, j, dark, ends) { return `float bx=u.x*${n}.,id=floor(bx),x=fract(bx),q=h1(vec2(id,5.)),yy=u.y+q;float w=fbm(vec2(u.x*6.+q*9.,u.y*2.),vec2(6.,2.)),gr=fbm(vec2(u.x*${n * 7}.+w*4.,u.y*3.),vec2(${n * 7}.,3.)),fi=vn(vec2(u.x*260.,u.y*16.),vec2(260.,16.)),ring=.5+.5*sin((x*2.+w*5.+q*7.)*6.283);
    float e=min(x,1.-x)/${n}.,edge=smoothstep(0.,${j},e),pn=1.,q2=q;${ends ? `float ey=fract(yy);edge*=smoothstep(0.,.006,min(ey,1.-ey)*.5);` : ''}
    vec2 kp=vec2((x-.35-.3*q)/${n}.,(fract(yy)-.5)*.42);float kn=length(kp),knot=step(${k},q2)*smoothstep(.013,.005,kn);
    h=edge*.6+gr*.2+fi*.06-knot*.05;c=vec3(.315,.268,.215)*(.8+.36*q2)*(.66+.5*gr)*(.9+.16*ring)*(.88+.22*fi);c=mix(c,vec3(.12,.08,.055),knot*.75);c*=mix(${dark},1.,edge);r=.8-.14*gr;`; }

// Cada receta define altura h, color c (lineal) y rugosidad r. "size" es la escala del relieve.
const RECIPES = {
  dirt: [1024, 5, `float n=fbm(u*6.,vec2(6)),g=fbm(u*48.,vec2(48));vec3 s=cell(u*26.,vec2(26)),b=cell(u*11.+.3,vec2(11));
    float ps=smoothstep(.42,.12,s.x)*step(.45,s.z),pb=smoothstep(.4,.1,b.x)*step(.8,b.z);h=n*.55+g*.22+ps*.28+pb*.5;
    c=mix(vec3(.17,.155,.135),vec3(.34,.31,.27),n*.7+g*.4);c=mix(c,vec3(.26,.25,.235)*(.6+.8*s.z),ps*.6);c=mix(c,vec3(.33,.32,.3)*(.7+.5*fract(b.z*7.)),pb*.85);
    float wet=smoothstep(.5,.36,n)*(1.-pb*.6);vec3 k=cell(u*9.+.25*vec2(g,n),vec2(9));float cr=smoothstep(.03,0.,k.y)*smoothstep(.5,.62,fbm(u*4.+8.,vec2(4)))*(1.-max(ps,pb));h-=cr*.35;c*=1.-.45*cr;c*=.62+.5*h;c*=mix(vec3(1.),vec3(.68,.66,.65),wet);
    vec2 a1=sticks(u*22.,vec2(22),1.,.028,.62),a2=sticks(u*29.+.4,vec2(29),6.,.03,.5),tw=sticks(u*6.+.2,vec2(6),3.,.026,.42);float nd=max(a1.x,a2.x);h+=nd*.13;c=mix(c,mix(vec3(.2,.13,.075),vec3(.42,.29,.16),a1.x>a2.x?a1.y:a2.y),nd*.8);
    vec3 lf=leaves(u*9.,vec2(9),4.);if(lf.x>.01&&lf.y<.34){h=max(h,.6+lf.x*.4);c=mix(vec3(.17,.1,.06),vec3(.42,.25,.11),fract(lf.y*9.))*(.5+.65*lf.x);}
    h+=tw.x*.5;c=mix(c,mix(vec3(.12,.095,.075),vec3(.27,.225,.18),tw.y)*(.55+.6*g),tw.x);
    r=.97-.34*wet-.14*max(ps,pb)*(1.-wet);`],
  floor: [1024, 5, `float n=fbm(u*5.,vec2(5)),g=fbm(u*40.,vec2(40)),nd=fbm(u*vec2(90.,14.),vec2(90,14))*fbm(u*vec2(12.,80.)+3.,vec2(12,80));
    vec3 a=leaves(u*17.,vec2(17),1.),b=leaves(u*13.+.5,vec2(13),5.);h=n*.4+g*.18+nd*.5;c=mix(vec3(.1,.095,.075),vec3(.24,.225,.17),n*.6+g*.5)*(.7+nd*1.2);r=.95;
    if(a.x>.01){h=max(h,.35+a.x*.45);c=mix(vec3(.19,.16,.12),vec3(.4,.33,.22),a.y)*(.55+.6*a.x);r=.78;}
    if(b.x>.01&&n>.42){h=max(h,.55+b.x*.5);c=mix(vec3(.24,.18,.13),vec3(.47,.36,.2),b.y)*(.5+.6*b.x);r=.72;}
    vec2 a1=sticks(u*24.,vec2(24),1.,.026,.75),a2=sticks(u*31.+.4,vec2(31),6.,.028,.7),tw=sticks(u*5.+.2,vec2(5),3.,.024,.6);float ne=max(a1.x,a2.x);h+=ne*.12;c=mix(c,mix(vec3(.19,.12,.065),vec3(.4,.27,.14),a1.x>a2.x?a1.y:a2.y),ne*.75);
    float ms=smoothstep(.56,.7,fbm(u*4.+6.,vec2(4)))*(1.-smoothstep(.0,.05,b.x)*.8),mg=fbm(u*110.,vec2(110));h=mix(h,h+.25*mg+.12,ms);c=mix(c,vec3(.085,.12,.035)*(.5+1.5*mg),ms*.85);r=mix(r,.97,ms);
    h+=tw.x*.55;c=mix(c,mix(vec3(.11,.085,.065),vec3(.25,.205,.165),tw.y)*(.55+.6*g),tw.x);`],
  asphalt: [1024, 2.2, `float n=fbm(u*5.,vec2(5)),g=fbm(u*70.,vec2(70));vec3 s=cell(u*80.,vec2(80)),k=cell(u*3.+.12*vec2(fbm(u*14.,vec2(14)),fbm(u*14.+5.,vec2(14))),vec2(3));
    float cr=smoothstep(.035,.0,k.y)*smoothstep(.4,.55,n+.1*k.z);h=.5+(1.-s.x)*.3+g*.15-cr*.9;c=vec3(.085,.086,.092)*(.75+.7*s.z)*(.75+.5*n);c=mix(c,vec3(.02),cr*.85);r=.9-.12*step(.7,s.z);`],
  bark: [1024, 9, `vec2 p=u*vec2(15.,7.);p+=(vec2(fbm(u*vec2(6.,7.),vec2(6,7)),fbm(u*vec2(24.,15.)+3.,vec2(24,15)))-.5)*vec2(1.7,1.3);float n=fbm(u*vec2(48.,20.),vec2(48,20)),fl=fbm(u*vec2(96.,60.)+5.,vec2(96,60));vec3 s=cell(p,vec2(15,7));float m=fbm(u*5.+9.,vec2(5));
    float ridge=smoothstep(-.12,.5,s.y+.6*(n-.5));h=ridge*.7+n*.35*ridge+fl*.16*ridge;float split=smoothstep(.06,0.,abs(fract(p.y*2.+.6*n)-.5))*ridge*step(.35,s.z);h-=split*.22;c=mix(vec3(.066,.053,.044),vec3(.185,.153,.126)*(.8+.4*s.z),ridge)*(.68+.62*n)*(.72+.56*fl);c*=1.-.35*split;c=mix(c,vec3(.12,.15,.075),smoothstep(.55,.75,m)*.55*ridge);r=.96;`],
  slats: [1024, 5, `BOARDS(u.x,u.y)`], boards: [1024, 5, `BOARDS(u.y,u.x)`],
  stone: [1024, 8, `vec2 w=u*5.+.35*vec2(fbm(u*6.,vec2(6)),fbm(u*6.+4.,vec2(6)));vec3 s=cell(w*vec2(.8,1.2),vec2(4,6));float n=fbm(u*14.,vec2(14)),g=fbm(u*60.,vec2(60)),e=smoothstep(.03,.2,s.y);
    h=e*(.62+.25*s.z)+n*.3*e+g*.1;c=mix(vec3(.09,.085,.078),mix(vec3(.17,.17,.165),vec3(.36,.335,.3),s.z)*(.5+.8*n)*(.8+.4*g),e);c=mix(c,vec3(.13,.16,.09),smoothstep(.55,.72,fbm(u*4.+2.,vec2(4)))*.4);r=.93-.1*s.z*e;`],
  planks: [1024, 3, plank(7, '.72', '.0035', '.24', true)], bead: [1024, 5, plank(10, '2.', '.007', '.3', false)],
  // Madera cepillada, para muebles: veta corrida, sin juntas
  grain: [1024, 1.6, `float w=fbm(u*vec2(3.,2.),vec2(3,2)),l=fbm(vec2(u.x*30.+w*7.,u.y*2.),vec2(30,2)),fi=vn(vec2(u.x*300.,u.y*18.),vec2(300,18)),ring=.5+.5*sin((u.x*9.+w*6.+l*.8)*6.283),po=smoothstep(.72,.95,vn(vec2(u.x*380.,u.y*30.),vec2(380,30)));h=l*.3+fi*.12-po*.2;c=vec3(.315,.265,.21)*(.62+.55*l)*(.8+.32*ring)*(.9+.18*fi)*(1.-.25*po);r=.78-.16*l;`],
  // Tronco pelado: veta larga y rajaduras de secado
  timber: [1024, 5, `float w=fbm(u*vec2(4.,3.),vec2(4,3)),l=fbm(vec2(u.x*16.+w*4.,u.y*2.),vec2(16,2)),fi=vn(vec2(u.x*180.,u.y*9.),vec2(180,9)),g=fbm(u*vec2(40.,6.),vec2(40,6));float cx=u.x*5.+w*.55,ci=floor(cx),ch=h1(vec2(mod(ci,5.),2.)),cr=smoothstep(.05,.0,abs(fract(cx)-.5))*smoothstep(.36,.1,abs(fract(u.y+ch)-.5))*step(.3,ch);
    vec2 kp=vec2(fract(u.x*2.+.2)-.5,(fract(u.y*2.+.37*floor(u.x*2.+.2))-.5)*.7);float kn=smoothstep(.1,.03,length(kp)+.05*w);h=l*.4+fi*.1+g*.15-cr*.7+kn*.15;c=vec3(.33,.262,.19)*(.55+.62*l)*(.8+.35*g)*(.9+.15*fi);c=mix(c,vec3(.13,.08,.05),kn*.6);c*=1.-.75*cr;r=.84-.1*l;`],
  plaster: [512, 2, `float n=fbm(u*8.,vec2(8)),g=fbm(u*50.,vec2(50));h=n*.4+g*.4;c=vec3(.5,.49,.46)*(.75+.35*n)*(1.-.25*smoothstep(.5,.75,fbm(u*vec2(12.,2.),vec2(12,2))));r=.94;`],
  metal: [512, 3, `float x=fract(u.x*4.),s=smoothstep(.05,.02,abs(x-.06)),n=fbm(u*vec2(6.,3.),vec2(6,3)),g=fbm(u*40.,vec2(40));h=s*.9+n*.12;c=vec3(.26,.28,.29)*(.65+.6*n);c=mix(c,vec3(.2,.13,.09),smoothstep(.56,.7,n)*.5);r=.6+.3*n+.05*g;`],
  denim: [512, 1.5, `float w=sin((u.x*150.+u.y*150.)*6.2831853)*.5+.5,n=fbm(u*6.,vec2(6)),g=fbm(u*vec2(90.,30.),vec2(90,30)),t=sin(u.x*180.*6.2831853)*.5+.5;h=w*.4+t*.15+g*.35;c=mix(vec3(.05,.075,.12),vec3(.21,.26,.33),w*.35+n*.45+g*.25);r=.92;`],
  cotton: [512, 1, `float x=sin(u.x*110.*6.2831853)*.5+.5,y=sin(u.y*110.*6.2831853)*.5+.5,n=fbm(u*5.,vec2(5)),g=fbm(u*60.,vec2(60));h=x*y*.35+g*.35;c=vec3(.5)*(.8+.2*x*y)*(.86+.24*n)*(.9+.2*g);r=.95;`],
  knit: [512, 3.4, `vec2 q=u*vec2(34.,26.);float i=fract(q.x)-.5,v=fract(q.y+abs(i)*1.1),n=fbm(u*7.,vec2(7)),g=fbm(u*80.,vec2(80));h=sqrt(max(0.,1.-pow(abs(v-.5)*2.,2.)))*(1.-pow(abs(abs(i)-.25)*3.6,2.))+g*.25;c=vec3(.62)*(.32+.68*clamp(h,0.,1.))*(.8+.35*n);r=.96;`],
  hair: [512, 3, `float a=fbm(vec2(u.x*70.+fbm(u*vec2(4.,3.),vec2(4,3))*3.,u.y*3.),vec2(70,3)),b=vn(vec2(u.x*190.,u.y*5.),vec2(190,5));h=a*.8+b*.4;c=vec3(1.)*(.45+.75*a)*(.75+.4*b);r=.44+.2*b;`],
  leather: [512, 1.6, `vec3 s=cell(u*42.,vec2(42));float n=fbm(u*6.,vec2(6));h=smoothstep(0.,.35,s.y)*.6+n*.1;c=vec3(.5)*(.82+.2*n)*(.8+.2*smoothstep(0.,.2,s.y));r=.74+.12*n;`],
};
// Tablas: ocho por textura, con veta, nudos, juntas y clavos
const BOARDS = (x, y) => `float bx=${x}*8.,id=floor(bx),x=fract(bx),q=h1(vec2(id,3.)),yy=${y};
  float warp=fbm(vec2(bx*1.5+q*40.,yy*3.),vec2(12.,3.));float gr=fbm(vec2(bx*9.+warp*3.,yy*4.+floor(q*4.)),vec2(72.,4.)),fine=vn(vec2(bx*34.,yy*12.),vec2(272.,12.));
  vec2 kp=vec2(x-.5,fract(yy*2.+q)-.5)*vec2(.125,.5);float kn=length(kp*vec2(1.,.55)),knot=step(.5,q)*smoothstep(.022,.008,kn);
  float edge=smoothstep(0.,.045,x)*smoothstep(1.,.955,x);h=edge*.75+gr*.28+fine*.07-knot*.12;
  c=vec3(.31,.27,.225)*(.62+.6*q)*(.45+1.05*gr)*(.85+.25*fine);c=mix(c,vec3(.075,.05,.035),knot*.8);c*=.14+.86*edge;r=.86-.16*gr;`;

let sets = null, lite = false, baked = -1;
const fine = { value: 1 }, GROUND = ['dirt', 'floor', 'bark', 'asphalt'], ROUGH = [...GROUND, 'slats', 'boards', 'stone', 'plaster', 'planks', 'bead', 'grain', 'timber'];
// level: 0 normal, 1 el piso y las cortezas al doble, 2 todo al doble. Se puede volver a llamar: las texturas son las mismas, con más puntos.
export function bakeMaterials(renderer, level = 0) {
  if (level === baked) return; const was = baked; baked = level; const sizeOf = (name, size, l) => (l > 1 || (l === 1 && GROUND.includes(name)) ? size * 2 : size), sharpest = renderer.capabilities.getMaxAnisotropy();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene().add(quad), eye = new THREE.Camera(), old = renderer.getRenderTarget(), max = Math.min(level > 1 ? 16 : 8, sharpest); quad.frustumCulled = false; sets ??= {};
  for (const [name, [base, bump, code]] of Object.entries(RECIPES)) {
    const size = sizeOf(name, base, level); if (sets[name] && was >= 0 && size === sizeOf(name, base, was)) { for (const t of [sets[name].map, sets[name].normal]) if (t.anisotropy !== max) { t.anisotropy = max; } if (level < 2 === was < 2) continue; }
    const body = code.replace(/BOARDS\((.*?),(.*?)\)/, (_, a, b) => BOARDS(a, b)), out = {};
    for (const kind of ['map', 'normal']) {
      const rt = sets[name]?.[kind + 'RT'] || new THREE.WebGLRenderTarget(size, size, { type: kind === 'map' ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: max }); rt.dispose(); rt.setSize(size, size); rt.texture.anisotropy = max; out[kind + 'RT'] = rt;
      const surf = `void surf(vec2 u,out float h,out vec3 c,out float r){h=0.;c=vec3(.2);r=.9;${body}}`;
      quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${NOISE}${surf}
        void main(){float h,r,x,y;vec3 c;surf(u,h,c,r);${kind === 'map' ? 'gl_FragColor=vec4(max(c,0.),clamp(r,.05,1.));' : `vec2 e=vec2(1./${size}.,0.);vec3 q;float z;surf(fract(u+e.xy),x,q,z);surf(fract(u+e.yx),y,q,z);gl_FragColor=vec4(normalize(vec3((h-x)*${bump.toFixed(1)},(h-y)*${bump.toFixed(1)},${(1 / Math.sqrt(size / 512) * 0.55).toFixed(3)}))*.5+.5,1.);`}}` });
      renderer.setRenderTarget(rt); renderer.render(stage, eye); quad.material.dispose(); out[kind] = rt.texture;
    }
    sets[name] = out;
  }
  renderer.setRenderTarget(old);
}

// Suma un cambio de shader a un material sin pisar los anteriores
export function patch(m, key, fn) {
  const before = m.userData.patches || (m.userData.patches = []); before.push([key, fn]);
  m.onBeforeCompile = (sh, r) => before.forEach(([, f]) => f(sh, r)); m.customProgramCacheKey = () => before.map(([k]) => k).join('|'); return m;
}

// Las hojas y los yuyos son planos: de los dos lados reciben la misma luz
export const upright = (m) => patch(m, 'hojas', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); });

/* Volumen y distancia. Las copas son planos cruzados: se oscurecen hacia el tronco y hacia abajo, las puntas
   dejan pasar la luz del atardecer y cada árbol tiene su tono. shape: 'cono', 'copa' o 'pasto'. */
const TONE = (sh) => { sh.vertexShader = 'varying float vTone;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vTone=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
  #else
  vTone=.5;
  #endif`); sh.fragmentShader = 'varying float vTone;\n' + sh.fragmentShader; };
export const leafy = (m, shape) => patch(m, 'volumen-' + shape, (sh) => { TONE(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{
  ${shape === 'pasto' ? 'float rim=smoothstep(.0,.75,vMapUv.y);' : `float wide=${shape === 'cono' ? 'max(.16,1.04-vMapUv.y)' : '1.'},side=min(1.,abs(vMapUv.x-.5)*2./wide),rim=smoothstep(.05,.95,${shape === 'cono' ? 'side*.8+.22*fract(vMapUv.y*7.)' : 'length(vMapUv-vec2(.5,.42))*1.9'});rim*=mix(.62,1.,smoothstep(0.,.5,vMapUv.y));`}
  outgoingLight*=mix(.26,1.3,rim)*mix(.68,1.25,vTone)*mix(vec3(1.),vec3(1.1,1.,.82),fract(vTone*7.));
  #ifdef USE_FOG
  outgoingLight+=diffuseColor.rgb*airGlow*pow(max(dot(normalize(vAir),airSun),0.),3.)*rim*rim*${shape === 'pasto' ? '2.4' : '6.'};
  #endif
}
#include <opaque_fragment>`); });
// Troncos: más oscuros hacia los costados y al pie, con un filo de luz cuando el sol queda atrás
export const rounded = (m) => { for (const k of [m, m.userData.simple]) if (k) patch(k, 'redondo', (sh) => { TONE(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{float face=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  outgoingLight*=mix(.34,1.12,pow(face,.8))*mix(.7,1.15,vTone)*mix(.4,1.,smoothstep(0.,.24,vMapUv.y));
  #ifdef USE_FOG
  outgoingLight+=diffuseColor.rgb*airGlow*pow(max(dot(normalize(vAir),airSun),0.),2.)*pow(1.-face,2.5)*14.;
  #endif
}
#include <opaque_fragment>`); }); return m; };

// Material de una receta. "over" mezcla una segunda según el atributo blend (tierra del camino y hojas del monte).
export function pbr(name, { over, normal = 1, ...o } = {}) {
  const full = new THREE.MeshStandardMaterial({ map: sets[name].map, normalMap: sets[name].normal, metalness: 0, ...o }), { metalness, roughness, ...plain } = o, simple = new THREE.MeshLambertMaterial({ map: sets[name].map, ...plain });
  full.normalScale.setScalar(normal);
  for (const m of [full, simple]) patch(m, 'pbr' + (over || '') + (m === full && ROUGH.includes(name) ? 'cerca' : ''), (sh) => {
    let f = sh.fragmentShader, map = 'vec4 surf=texture2D(map,vMapUv);', nor = ''; const close = m === full && ROUGH.includes(name);
    if (over) {
      sh.uniforms.map2 = { value: sets[over].map }; sh.uniforms.normal2 = { value: sets[over].normal };
      sh.vertexShader = 'attribute float blend;varying float vBlend;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlend=blend;');
      f = 'uniform sampler2D map2,normal2;varying float vBlend;\n' + f;
      map += 'vec4 surf2=texture2D(map2,vMapUv*.83);vec4 far1=texture2D(map,vMapUv*.17+.3),far2=texture2D(map2,vMapUv*.071+.6);float wide=dot(far1.rgb,vec3(1.6)),wide2=dot(far2.rgb,vec3(2.2));float mixK=smoothstep(.34,.66,vBlend+dot(surf2.rgb-surf.rgb,vec3(1.))*.5+(wide-.42)*.9*(1.-abs(vBlend*2.-1.)));surf=mix(surf,surf2,mixK);surf.rgb*=clamp(.62+wide*.5+wide2*.5,.6,1.35);'; nor = 'mapN=mix(mapN,texture2D(normal2,vNormalMapUv*.83).xyz*2.-1.,mixK);';
    }
    // De cerca se suma una segunda capa del mismo material, mucho más chica: así no se ve borroso al agacharse o pegarse a una pared
    if (close) { sh.uniforms.fine = fine; f = 'uniform float fine;\n' + f; map += 'float nearK=fine*smoothstep(7.,1.2,length(vViewPosition));if(fine>.5){vec3 mic=texture2D(map,vMapUv*4.7+.37).rgb,avg=textureLod(map,vec2(.5),9.).rgb;surf.rgb*=mix(1.,clamp(dot(mic,vec3(1.))/max(dot(avg,vec3(1.)),.01),.45,1.7),nearK*.42);}'; nor += 'if(fine>.5)mapN.xy+=(texture2D(normalMap,vNormalMapUv*4.7+.37).xy*2.-1.)*.55*nearK;'; }
    f = f.replace('#include <map_fragment>', map + 'diffuseColor.rgb*=surf.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*surf.a;');
    if (nor) f = f.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', nor + 'mapN.xy *= normalScale;'));
    sh.fragmentShader = f;
  });
  full.userData.simple = simple; simple.userData.full = full; return full;
}
// Versión que corresponde a la calidad elegida
export const pick = (m) => (lite ? m.userData.simple : m.userData.full) || m;
export function setLite(on, ...roots) { lite = on; for (const r of roots) r.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) o.material = pick(o.material); }); }
// Repite la textura de una pieza: u y v vueltas
export function uvs(g, u, v) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; }

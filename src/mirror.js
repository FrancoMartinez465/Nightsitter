// Lo que se ve en los espejos: la ruta que va quedando atrás, dibujada en un shader chico.
// Las rayas y los árboles se alejan a la velocidad del auto y siguen las curvas. Los autos que pasan (y lo que haya
// quedado parado en la ruta) son los de verdad: una cámara que mira para atrás los dibuja aparte y se suman encima.
import * as THREE from 'three';

const LAYER = 3, SIZE = (k) => (k ? [0.72, 0.46, 0.03] : [1.15, 0.3, 0]); // ancho, alto y corrimiento de lo que abarca cada espejo
export function createMirrors(lane, renderer, scene) {
  const eyes = [-1, 0, 1].map((k) => { const [w, h, o] = SIZE(k), n = 0.3, cam = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(k ? 480 : 1024, k ? 306 : 268, { type: THREE.HalfFloatType, samples: 4 }); cam.matrixAutoUpdate = true; cam.position.set(k * 1.03, 1.12, 0); cam.rotation.y = Math.PI; cam.projectionMatrix.makePerspective((-w / 2) * n, (w / 2) * n, (h / 2 - o) * n, (-h / 2 - o) * n, n, 200); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.layers.set(LAYER); return { k, cam, rt }; }), seen = { value: 0 }, at = { value: new THREE.Vector3(0, 1, 0) }, clear = new THREE.Color(); let shown = [];
  const common = { D: { value: 0 }, curve: { value: 0 }, rough: { value: 0 }, day: { value: 1 }, haze: { value: new THREE.Color() }, tint: { value: new THREE.Vector3(1, 1, 1) } }, made = {};
  return {
    // k: -1 izquierdo, 1 derecho, 0 el de adentro
    side: (k) => (made[k] ??= new THREE.ShaderMaterial({
      uniforms: { ...common, k: { value: k }, back: { value: eyes[k + 1].rt.texture }, seen, at }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D back;uniform float seen;uniform vec3 at;uniform float D,curve,rough,day,k;uniform vec3 haze,tint;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
        // Tela con volumen: más clara cerca del borde de arriba, por donde entra la luz
        vec3 fabric(vec3 c,float d,vec3 t,vec3 light,float soft){t*=.55+.45*smoothstep(-.16,.0,d);t+=light*.13*smoothstep(-.035,-.004,d)*smoothstep(.0,.012,dFdy(d)/max(1e-5,length(vec2(dFdx(d),dFdy(d))))-.3);return mix(c,t,smoothstep(soft,-soft,d));}
        void main(){
          vec2 p=(u-.5)*(k==0.?vec2(1.15,.3):vec2(.72,.46));p.y-=k==0.?.0:.03;
          float mid=${lane.toFixed(2)}+k*1.03,c=-mid; // centro de la ruta visto desde este espejo
          vec3 far=haze*1.25+tint*.012*day,sky=mix(far,tint*vec3(.13,.15,.24)*(.12+day*.9),smoothstep(0.,.22,p.y+.02*n(vec2(p.x*9.,p.y*40.))));
          sky+=tint*vec3(.09,.05,.035)*day*smoothstep(.55,.8,n(vec2(p.x*5.+2.,p.y*34.)))*smoothstep(.02,.1,p.y);
          vec3 col=sky;
          if(p.y<0.){float z=1.05/-p.y,s=D-z,x=p.x*z-c-curve*z*z*.5,a=abs(x),fade=1.-exp(-z*z*.0004);
            vec3 road=mix(vec3(.05,.049,.053)*(.8+.4*mix(.5,n(vec2(x*3.,s*3.)),exp(-z*.09))),vec3(.1,.078,.055)*(.7+.5*n(vec2(x*2.,s*2.))),rough);
            // La sombra del auto que se va, pegada al asfalto
            if(seen>.5)road*=1.-.8*smoothstep(1.25,.6,abs(x-at.x))*smoothstep(3.,1.7,abs(z-at.y));
            float soft=z*.006+.02;road=mix(road,vec3(.32,.2,.03),(1.-rough)*smoothstep(soft+.06,.05,abs(a-.12)));road=mix(road,vec3(.27),(1.-rough)*smoothstep(soft+.06,.05,abs(a-3.4)));
            vec3 land=mix(vec3(.1,.075,.03),vec3(.15,.07,.025),n(vec2(x*.7,s*.7)))*(.6+.7*mix(.5,n(vec2(x*4.,s*4.)),exp(-z*.07)));
            col=mix(mix(road,land,smoothstep(3.6,4.1,a))*tint*(.25+1.5*day),far,fade);}
          for(int i=11;i>=0;i--){float id=floor(D/5.)-float(i),z=(float(i)+fract(D/5.))*5.+4.5,fade=1.-exp(-z*z*.0005);
            for(int q=0;q<2;q++){float sd=q==0?-1.:1.,r=h(vec2(id,sd)),x0=sd*(6.2+4.5*r)+c+curve*z*z*.5,x=p.x*z-x0,y=(p.y*z+1.05)/(8.+5.*h(vec2(id,sd+3.)));
              if(y<0.||y>1.)continue;float w=(1.-y)*(2.1+r)*(.62+.38*fract(y*9.+r))*smoothstep(.04,.12,y)+.12,leaf=step(.72,h(vec2(id,sd+7.)));
              if(leaf>.5)w=2.6*sqrt(max(0.,1.-pow((y-.55)*2.4,2.)))*(.75+.5*n(vec2(x*2.,y*14.)))+.1;
              float m=smoothstep(w,w-z*.012-.02,abs(x));vec3 t=mix(vec3(.018,.03,.02),vec3(.16,.055,.015),leaf)*(.5+.8*n(vec2(x*5.,y*40.+id)))*(.3+1.4*day);
              col=mix(col,mix(t*tint,far,fade),m);}}
          if(seen>.5){vec4 q=texture2D(back,vec2(1.-u.x,u.y));col=mix(col,q.rgb/max(q.a,.001),clamp(q.a,0.,1.)*exp(-at.y*at.y*.0004)*smoothstep(115.,80.,at.y));
            // Se lo come la misma niebla que a la ruta; las luces rojas son lo último que queda
            float z=max(1.,at.y-2.3),g=at.z*exp(-z*z*.00013)*smoothstep(125.,70.,z),px=z*.0035;for(int i=0;i<2;i++){vec2 e=(p-vec2(c+at.x+curve*z*z*.5+(i==0?-.62:.62),-.36)/z)*z;float r=dot(e,e);col+=vec3(1.,.07,.035)*g*(1.1*exp(-r/(.005+px*px))+.1*exp(-r/(.12+px*px*6.)))*(1.-.55*day);}}
          // El costado del auto propio, con el reflejo del cielo en la chapa y la ventanilla
          if(k!=0.){float e=k<0.?1.-u.x:u.x,w=.17-.1*smoothstep(.35,1.,u.y)+.02*sin(u.y*3.);e=k<0.?e:1.-e;float m=smoothstep(w,w-.012,e);
            vec3 body=vec3(.02,.034,.038)*(.4+1.6*day);body+=far*.55*smoothstep(.03,.0,abs(u.y-.44-.12*e))+far*.22*smoothstep(.5,.95,u.y);body*=smoothstep(w+.05,w-.13,e)*.6+.5;body=mix(body,vec3(.004),smoothstep(.012,.004,abs(u.y-.53-.1*e)));col=mix(col,body,m);}
          else{
            // Adentro del auto: la luneta con sus parantes, el techo, el respaldo de atrás y los apoyacabezas
            vec2 q=(u-.5)*vec2(3.7,1.);float lit=.2+.95*day,weave=.92+.16*n(q*vec2(70.,80.));
            vec2 o=vec2(q.x*(1.+.16*q.y),q.y-.05+.035*q.x*q.x);float w=box(o,vec2(1.42,.33),.15);
            col=mix(col*.86,vec3(.006),smoothstep(-.012,.004,w));
            vec3 roof=vec3(.078,.066,.056)*lit*weave*(.45+.55*smoothstep(.42,.0,w));roof+=far*.09*exp(-w*9.);if(q.y<-.1)roof*=.55;
            col=mix(col,roof,smoothstep(.022,.034,w));
            float bench=q.y+.335-.02*cos(q.x*5.2)+.012*q.x*q.x,rest=min(box(q-vec2(-.6,-.31),vec2(.22,.13),.1),box(q-vec2(.6,-.31),vec2(.22,.13),.1));
            col=fabric(col,bench,vec3(.075,.05,.04)*lit*weave,far,.008);col=fabric(col,rest,vec3(.085,.057,.045)*lit*weave,far,.008);
            vec2 a=q-vec2(1.34,-.2);
            col=fabric(col,box(a,vec2(.28,.22),.15),vec3(.062,.042,.034)*lit*weave,far,.016);
            col=fabric(col,box(q-vec2(-1.84,-.12),vec2(.27,.26),.13),vec3(.045,.032,.027)*lit*weave,far,.02);
            // El vidrio: borde biselado y un brillo muy suave en diagonal
            vec2 g=abs(u-.5)*2.;float e=pow(pow(g.x,14.)+pow(g.y,5.),.2);col*=1.-.55*smoothstep(.86,1.,e);col+=(far*.2+.012)*smoothstep(.035,.0,abs(e-.955))*(.4+.6*u.y);col+=far*.05*smoothstep(.16,.0,abs(q.x*.55-q.y*.5+.42));}
          vec2 b=abs(u-.5)*2.;col*=1.-.4*pow(max(b.x,b.y),6.);gl_FragColor=vec4(col*vec3(.86,.93,.96),1.);}`,
    })),
    lights(...list) { for (const l of list) l.layers.enable(LAYER); },
    // Lo que hay que ver atrás en este cuadro. Si no hay nada, no cuesta nada.
    look(list, dark) {
      const near = list.reduce((a, o) => (!a || o.position.z < a.position.z ? o : a), null); if (near) at.value.set(near === dark ? 0.5 * lane : near.position.x, near.position.z, near === dark ? 0 : 1);
      for (const o of shown) if (!list.includes(o)) o.traverse((m) => m.layers.disable(LAYER)); for (const o of list) if (!shown.includes(o)) o.traverse((m) => m.layers.enable(LAYER)); shown = list; seen.value = list.length ? 1 : 0; if (!list.length) return;
      const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.getClearColor(clear); renderer.setClearColor(0, 0); renderer.shadowMap.autoUpdate = false; const thick = scene.fog.density; scene.fog.density = 0; // la niebla la pone el espejo
      for (const { cam, rt } of eyes) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); }
      scene.fog.density = thick; renderer.setRenderTarget(old); renderer.setClearColor(clear, alpha); renderer.shadowMap.autoUpdate = auto;
    },
    update(D, curve, rough, day, fog, side) { common.D.value = D % 5000; common.curve.value = curve; common.rough.value = rough; common.day.value = Math.max(0.02, (day - 0.3) / 0.7); common.haze.value.copy(fog); common.tint.value.set(...side); },
  };
}

// Lo que se ve en los espejos: la ruta que va quedando atrás, dibujada en un shader chico.
// Las rayas y los árboles se alejan a la velocidad del auto y siguen las curvas.
import * as THREE from 'three';

export function createMirrors(lane) {
  const common = { D: { value: 0 }, curve: { value: 0 }, rough: { value: 0 }, day: { value: 1 }, haze: { value: new THREE.Color() }, tint: { value: new THREE.Vector3(1, 1, 1) } }, made = {};
  return {
    // k: -1 izquierdo, 1 derecho, 0 el de adentro
    side: (k) => (made[k] ??= new THREE.ShaderMaterial({
      uniforms: { ...common, k: { value: k } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float D,curve,rough,day,k;uniform vec3 haze,tint;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){
          vec2 p=(u-.5)*(k==0.?vec2(1.15,.3):vec2(.72,.46));p.y-=k==0.?.0:.03;
          float mid=${lane.toFixed(2)}+k*1.03,c=-mid; // centro de la ruta visto desde este espejo
          vec3 far=haze*1.25+tint*.012*day,sky=mix(far,tint*vec3(.13,.15,.24)*(.12+day*.9),smoothstep(0.,.22,p.y+.02*n(vec2(p.x*9.,p.y*40.))));
          sky+=tint*vec3(.09,.05,.035)*day*smoothstep(.55,.8,n(vec2(p.x*5.+2.,p.y*34.)))*smoothstep(.02,.1,p.y);
          vec3 col=sky;
          if(p.y<0.){float z=1.05/-p.y,s=D-z,x=p.x*z-c+curve*z*z*.5,a=abs(x),fade=1.-exp(-z*z*.0004);
            vec3 road=mix(vec3(.05,.049,.053)*(.8+.4*n(vec2(x*3.,s*3.))),vec3(.1,.078,.055)*(.7+.5*n(vec2(x*2.,s*2.))),rough);
            float soft=z*.006+.02;road=mix(road,vec3(.32,.2,.03),(1.-rough)*smoothstep(soft+.06,.05,abs(a-.12)));road=mix(road,vec3(.27),(1.-rough)*smoothstep(soft+.06,.05,abs(a-3.4)));
            vec3 land=mix(vec3(.1,.075,.03),vec3(.15,.07,.025),n(vec2(x*.7,s*.7)))*(.6+.7*n(vec2(x*4.,s*4.)));
            col=mix(mix(road,land,smoothstep(3.6,4.1,a))*tint*(.25+1.5*day),far,fade);}
          for(int i=11;i>=0;i--){float id=floor(D/5.)-float(i),z=(float(i)+fract(D/5.))*5.+4.5,fade=1.-exp(-z*z*.0005);
            for(int q=0;q<2;q++){float sd=q==0?-1.:1.,r=h(vec2(id,sd)),x0=sd*(6.2+4.5*r)+c-curve*z*z*.5,x=p.x*z-x0,y=(p.y*z+1.05)/(8.+5.*h(vec2(id,sd+3.)));
              if(y<0.||y>1.)continue;float w=(1.-y)*(2.1+r)*(.62+.38*fract(y*9.+r))*smoothstep(.04,.12,y)+.12,leaf=step(.72,h(vec2(id,sd+7.)));
              if(leaf>.5)w=2.6*sqrt(max(0.,1.-pow((y-.55)*2.4,2.)))*(.75+.5*n(vec2(x*2.,y*14.)))+.1;
              float m=smoothstep(w,w-z*.012-.02,abs(x));vec3 t=mix(vec3(.018,.03,.02),vec3(.16,.055,.015),leaf)*(.5+.8*n(vec2(x*5.,y*40.+id)))*(.3+1.4*day);
              col=mix(col,mix(t*tint,far,fade),m);}}
          // El costado del auto propio, con el reflejo del cielo en la chapa y la ventanilla
          if(k!=0.){float e=k<0.?1.-u.x:u.x,w=.17-.1*smoothstep(.35,1.,u.y)+.02*sin(u.y*3.);e=k<0.?e:1.-e;float m=smoothstep(w,w-.012,e);
            vec3 body=vec3(.02,.034,.038)*(.4+1.6*day);body+=far*.55*smoothstep(.03,.0,abs(u.y-.44-.12*e))+far*.22*smoothstep(.5,.95,u.y);body*=smoothstep(w+.05,w-.13,e)*.6+.5;body=mix(body,vec3(.004),smoothstep(.012,.004,abs(u.y-.53-.1*e)));col=mix(col,body,m);}
          else{float e=max(abs(u.x-.5)*2.,abs(u.y-.5)*1.9);col=mix(col*.8,vec3(.006,.006,.007),smoothstep(.8,.86,e));float seat=smoothstep(.02,.0,abs(abs(u.x-.5)-.2)-.07)*smoothstep(.36,.3,u.y);col=mix(col,vec3(.008),seat);}
          vec2 b=abs(u-.5)*2.;col*=1.-.4*pow(max(b.x,b.y),6.);gl_FragColor=vec4(col*vec3(.86,.93,.96),1.);}`,
    })),
    update(D, curve, rough, day, fog, side) { common.D.value = D % 5000; common.curve.value = curve; common.rough.value = rough; common.day.value = Math.max(0.02, (day - 0.3) / 0.7); common.haze.value.copy(fog); common.tint.value.set(...side); },
  };
}

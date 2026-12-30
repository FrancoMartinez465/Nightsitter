// Niebla volumétrica: por cada pixel se avanza por el aire hasta chocar con algo, sumando cuánta
// niebla hay y cuánta luz le llega. Por eso se ven los haces de la linterna, los faros y la ventana.
import * as THREE from 'three';

export function createVolume(draw) {
  const N = 32, data = new Uint8Array(N ** 3); // ruido 3D que se repite, para los jirones
  { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, grid = (n) => { const g = Float32Array.from({ length: n ** 3 }, r), at = (x, y, z) => g[(x % n) + (y % n) * n + (z % n) * n * n], e = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
    return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = e(x - X), b = e(y - Y), c = e(z - Z), l = (k) => mix(mix(at(X, Y, k), at(X + 1, Y, k), a), mix(at(X, Y + 1, k), at(X + 1, Y + 1, k), a), b); return mix(l(Z), l(Z + 1), c); }; }, A = grid(4), B = grid(8), C = grid(16);
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data[i++] = 255 * (A(x / 8, y / 8, z / 8) * 0.52 + B(x / 4, y / 4, z / 4) * 0.31 + C(x / 2, y / 2, z / 2) * 0.17); }
  const noise = new THREE.Data3DTexture(data, N, N, N); noise.format = THREE.RedFormat; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true;
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), V = () => new THREE.Vector3();
  const uniforms = { depth: { value: null }, noise: { value: noise }, inv: { value: new THREE.Matrix4() }, eye: { value: V() }, time: { value: 0 }, floorY: { value: 0 }, amount: { value: 0 }, ambient: { value: V() }, sunDir: { value: V() }, sunGlow: { value: V() },
    spotPos: { value: [V(), V()] }, spotDir: { value: [V(), V()] }, spotColor: { value: [V(), V()] }, spotCone: { value: [new THREE.Vector2(), new THREE.Vector2()] }, lampPos: { value: [V(), V()] }, lampColor: { value: [V(), V()] } };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms, defines: { STEPS: 16 },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp sampler3D;varying vec2 u;uniform sampler2D depth;uniform sampler3D noise;uniform mat4 inv;uniform vec3 eye,ambient,sunDir,sunGlow;uniform float time,floorY,amount;
      uniform vec3 spotPos[2],spotDir[2],spotColor[2],lampPos[2],lampColor[2];uniform vec2 spotCone[2];
      float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
      void main(){
        vec4 q=inv*vec4(u*2.-1.,texture2D(depth,u).r*2.-1.,1.);vec3 ray=q.xyz/q.w-eye;float len=length(ray);ray/=len;len=min(len,42.);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.,prev=0.;vec3 S=vec3(0.),amb=ambient+sunGlow*pow(.16/(1.36-1.2*dot(ray,sunDir)),1.5);
        for(int i=0;i<STEPS;i++){
          float a=(float(i)+1.)/float(STEPS);a=a*a*.75+a*.25;float t1=a*len,ds=t1-prev,t=prev+ds*j;prev=t1;vec3 p=eye+ray*t;
          vec3 w=vec3(time*.16,-time*.02,time*.07);float n=texture(noise,(p*vec3(1.,1.7,1.)+w)*.052).r*.65+texture(noise,(p+w*1.7)*.17).r*.35;
          float y=p.y-floorY,d=amount*(exp(-max(y,0.)*.75)*.95+exp(-max(y,0.)*.16)*.16)*smoothstep(.3,.72,n)*1.7;
          if(d<.0004)continue;
          vec3 L=amb;
          for(int k=0;k<2;k++){vec3 v=p-spotPos[k];float r=length(v),c=dot(v/r,spotDir[k]);L+=spotColor[k]*smoothstep(spotCone[k].x,spotCone[k].y,c)/(1.+r*r*.35)*hg(dot(ray,v/r),.45)*smoothstep(.2,1.4,r);
            vec3 o=p-lampPos[k];float s=dot(o,o);L+=lampColor[k]/(1.6+s)*exp(-s*.004);}
          float e=exp(-d*ds);S+=T*(1.-e)*L;T*=e;if(T<.02)break;
        }
        gl_FragColor=vec4(S,T);}`,
  });
  let size = 0;
  return {
    texture: target.texture, uniforms, get on() { return size > 0; },
    resize(w, h, scale, steps) { size = scale; target.setSize(Math.max(2, (w * scale) | 0), Math.max(2, (h * scale) | 0)); if (steps && material.defines.STEPS !== steps) { material.defines.STEPS = steps; material.needsUpdate = true; } },
    spot(i, light, power) { const p = uniforms.spotPos.value[i].setFromMatrixPosition(light.matrixWorld); uniforms.spotDir.value[i].setFromMatrixPosition(light.target.matrixWorld).sub(p).normalize(); uniforms.spotColor.value[i].set(light.color.r, light.color.g, light.color.b).multiplyScalar(light.intensity * power); uniforms.spotCone.value[i].set(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra))); },
    lamp(i, light, power) { uniforms.lampPos.value[i].setFromMatrixPosition(light.matrixWorld); uniforms.lampColor.value[i].set(light.color.r, light.color.g, light.color.b).multiplyScalar(light.intensity * power); },
    render(camera, depth) { uniforms.depth.value = depth; uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld); uniforms.inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); draw(material, target); },
  };
}

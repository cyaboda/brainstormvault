import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import type { Interaction } from "./useInteraction";
type Props = {
  input: React.RefObject<Interaction>;
  paused: boolean;
  ready: (state: boolean) => void;
  progress: { value: number };
};

// Staggered latitude samples, generated once. All motion stays on the GPU.
function samples() {
  const limited =
    navigator.hardwareConcurrency <= 4 ||
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory! <= 4;
  const rows = innerWidth < 600 ? (limited ? 53 : 68) : limited ? 80 : 111;
  const points: number[] = [];
  for (let j = 0; j < rows; j++) {
    const phi = (Math.PI * (j + 0.5)) / rows;
    const count = Math.round(rows * 2.5 * Math.sin(phi));
    for (let k = 0; k < count; k++) {
      const theta = (2 * Math.PI * (k + (j % 2) * 0.5)) / count;
      points.push(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
      );
    }
  }
  return new Float32Array(points);
}

const vertexShader = `
uniform float time,reveal,pixel;
uniform vec2 tilt;
uniform vec4 wake[8];
uniform vec2 pull[8];
mat2 turn(float a){
 return mat2(cos(a),sin(a),-sin(a),cos(a));
}
varying float intensity;
vec3 gradient(vec3 p){
 vec3 q=fract(p*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yxz+19.19);
 return fract((q.xxy+q.yxx)*q.zyx)*2.-1.;
}
float corner(vec3 cell,vec3 d){
 float w=max(.6-dot(d,d),0.);
 return w*w*w*w*dot(gradient(cell),d);
}
// 3D simplex lattice with four compact gradient kernels.
float simplex(vec3 p){
 vec3 i=floor(p+dot(p,vec3(1./3.)));
 vec3 d=p-i+dot(i,vec3(1./6.));
 vec3 order=step(d.yzx,d.xyz);
 vec3 a=min(order,1.-order.zxy), b=max(order,1.-order.zxy);
 return 36.*(corner(i,d)+corner(i+a,d-a+1./6.)+
             corner(i+b,d-b+1./3.)+corner(i+1.,d-.5));
}
void main(){
 float az=atan(position.y,position.x);
 float phi=acos(position.z);
 float t=time*.19;
 vec3 drift=vec3(.45*sin(t),.34*cos(t*.83),t*.39);
 float wave=simplex(position*1.48+drift);
 float ripple=simplex(position*2.72-drift*.68);
 float edge=smoothstep(.04,.52,abs(position.z));
 float fold=.51*wave+.14*ripple+.2*sin(3.*az+phi*4.-t);
 float latitude=phi+edge*sin(phi)*fold;
 float angle=az+edge*(.22*wave+.16*sin(4.*phi+t*.74));
 float radius=sin(latitude)*(1.-edge*(.12+.09*sin(4.*az+phi*5.+t)+.06*wave));
 radius=clamp(radius,0.,1.);
 float seed=fract(sin(dot(position.xy,vec2(63.2,81.4)))*1347.);
 float delay=.27*seed+.17*(1.+sin(az*2.+phi));
 float settle=smoothstep(delay,delay+.39,reveal);
 angle+=(1.-settle)*(1.6+.87*seed);
 radius=mix(.19+.16*seed,radius,settle);
 vec3 p=vec3(radius*vec2(cos(angle),sin(angle)),cos(latitude));
 // Rotate at the origin, easing the motion out at the silhouette.
 float response=settle*smoothstep(.0,.48,abs(position.z));
 p.zx=turn(tilt.x*response)*p.zx;
 p.zy=turn(tilt.y*response)*p.zy;
 vec2 displacement=vec2(0.);
 for(int i=0;i<8;i++){
   float age=wake[i].z;
   if(age>=1.)continue;
   vec2 d=p.xy-wake[i].xy;
   float r=length(d);
   float wavefront=r-.52*age;
   float envelope=exp(-3.8*age)*(1.-smoothstep(.65,1.,age));
   float crest=sin(24.*wavefront)*exp(-36.*wavefront*wavefront);
   displacement+=envelope*(pull[i]*exp(-22.*r*r)
     +.027*wake[i].w*crest*d/max(r,.04));
 }
 float limit=1.-smoothstep(.76,.99,length(p.xy));
 p.xy+=limit*settle*displacement*min(1.,.075/max(length(displacement),.001));
 p.xy/=max(1.,length(p.xy));
 radius=length(p.xy);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p*131.,1.);
 float depth=smoothstep(-.7,.42,p.z);
 float glow=.64+.31*sin(az*3.+2.*wave+t)+.12*ripple;
 float center=smoothstep(.29,.54,radius);
 intensity=1.53*settle*center*(.24+.76*depth)*(.58+.42*seed)*glow;
 intensity*=mix(.39,1.,smoothstep(.01,.17,abs(position.z)));
 gl_PointSize=max(1.,pixel*(1.28+.62*seed+.25*depth));
}`;
const fragmentShader = `
varying float intensity;
void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(vec3(1.),intensity*(1.-smoothstep(.19,.50,r)));
}`;
function Membrane({ progress, ready, input: pointer }: Omit<Props, "paused">) {
  const positions = useMemo(() => samples(), []);
  const shader = useRef<THREE.ShaderMaterial>(null!);
  const target = useRef(new THREE.Vector2());
  const trail = useRef({ x: 0, y: 0, index: 0, elapsed: 0, active: false });
  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
      pixel: { value: 1 },
      tilt: { value: new THREE.Vector2() },
      wake: {
        value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)),
      },
      pull: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
      reveal: progress,
    }),
    [progress],
  );
  useEffect(() => {
    ready(true);
  }, [ready]);
  useFrame(({ camera, size, gl }, dt) => {
    const input = pointer.current;
    if (camera.zoom !== size.width / 600) {
      camera.zoom = size.width / 600;
      camera.updateProjectionMatrix();
    }
    const m = shader.current.uniforms;
    m.time.value += Math.min(dt, 0.08);
    m.pixel.value = gl.getPixelRatio() * Math.max(0.68, size.width / 900);
    const maxTilt = THREE.MathUtils.degToRad(8);
    target.current.set(input.x * maxTilt, input.y * maxTilt);
    m.tilt.value.lerp(target.current, 1 - Math.exp(-dt * 5));
    // Eight recent impulses bound the GPU cost independently of event rate.
    const trailState = trail.current;
    const wake: THREE.Vector4[] = m.wake.value;
    for (const impulse of wake) impulse.z = Math.min(1, impulse.z + dt);
    trailState.elapsed += dt;
    // A short touch can start and end between two rendered frames.
    const tap = input.takeTouch();
    if (tap) trailState.active = false;
    if (!input.inside && !tap) trailState.active = false;
    else if (!trailState.active || trailState.elapsed >= 0.065) {
      const dx = input.localX - trailState.x,
        dy = input.localY - trailState.y;
      const distance = Math.hypot(dx, dy);
      if (!trailState.active || distance > 0.009) {
        const i = trailState.index;
        const strength = trailState.active ? Math.min(1, distance * 6) : 0.65;
        wake[i].set(input.localX, input.localY, 0, strength);
        m.pull.value[i]
          .set(dx, dy)
          .multiplyScalar(trailState.active ? 0.24 : 0)
          .clampLength(0, 0.035);
        trailState.index = (i + 1) % wake.length;
        trailState.x = input.localX;
        trailState.y = input.localY;
        trailState.active = true;
        trailState.elapsed = 0;
      }
    }
    m.reveal.value = progress.value;
  });
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={shader}
        {...{ vertexShader, fragmentShader, uniforms }}
        blending={THREE.AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
export default function Sphere({ paused, ...props }: Props) {
  return (
    <Canvas
      resize={{ offsetSize: true }}
      orthographic
      camera={{ position: [0, 0, 500] }}
      frameloop={paused ? "never" : "always"}
      dpr={[1, innerWidth < 600 ? 1.5 : 1.8]}
      gl={{ alpha: true, antialias: true }}
    >
      <AdaptiveDpr />
      <Membrane {...props} />
    </Canvas>
  );
}

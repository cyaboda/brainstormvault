import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

type Props = {
  paused: boolean;
  ready: (state: boolean) => void;
  progress: { value: number };
};

// Staggered latitude samples, generated once. All motion stays on the GPU.
function samples() {
  const limited =
    navigator.hardwareConcurrency <= 4 ||
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory! <= 4;
  const rows = innerWidth < 600 ? (limited ? 72 : 92) : limited ? 108 : 150;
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
 float latitude=phi+edge*sin(phi)*(fold+dot(tilt,position.xy)*.16);
 float angle=az+edge*(.22*wave+.16*sin(4.*phi+t*.74));
 float radius=sin(latitude)*(1.-edge*(.12+.09*sin(4.*az+phi*5.+t)+.06*wave));
 radius=clamp(radius,0.,1.);
 float seed=fract(sin(dot(position.xy,vec2(63.2,81.4)))*1347.);
 float delay=.27*seed+.17*(1.+sin(az*2.+phi));
 float settle=smoothstep(delay,delay+.39,reveal);
 angle+=(1.-settle)*(1.6+.87*seed);
 radius=mix(.19+.16*seed,radius,settle);
 vec3 p=vec3(radius*vec2(cos(angle),sin(angle)),cos(latitude));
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
function Membrane({ progress, ready }: Pick<Props, "progress" | "ready">) {
  const positions = useMemo(samples, []);
  const shader = useRef<THREE.ShaderMaterial>(null!);
  const target = useRef(new THREE.Vector2());
  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
      pixel: { value: 1 },
      tilt: { value: new THREE.Vector2() },
      reveal: progress,
    }),
    [progress],
  );
  useEffect(() => {
    function move(e: PointerEvent) {
      target.current.set(
        e.clientX / innerWidth - 0.5,
        e.clientY / innerHeight - 0.5,
      );
    }
    window.addEventListener("pointermove", move);
    ready(true);
    return () => window.removeEventListener("pointermove", move);
  }, [ready]);
  useFrame(({ camera, size, gl }, dt) => {
    if (camera.zoom !== size.width / 600) {
      camera.zoom = size.width / 600;
      camera.updateProjectionMatrix();
    }
    const m = shader.current.uniforms;
    m.time.value += Math.min(dt, 0.08);
    m.pixel.value = gl.getPixelRatio() * Math.max(0.68, size.width / 900);
    m.tilt.value.lerp(target.current, 1 - Math.exp(-dt * 2));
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

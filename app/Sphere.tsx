import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

type Props = {
  paused: boolean;
  ready: (state: boolean) => void;
  progress: { value: number };
};

// One continuous spherical domain keeps both folds seamless as they twist.
const vertexShader = `
varying vec3 N;
varying vec2 coord;
void main(){
 coord=uv;
 float a=uv.x*6.28318531;
 float b=uv.y*1.57079633;
 N=vec3(cos(a)*sin(b),sin(a)*sin(b),cos(b));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(N*131.,1.);
}`;
const fragmentShader = `
uniform float reveal;
uniform float time;
uniform vec2 tilt;
varying vec3 N;
varying vec2 coord;
void main(){
 vec3 n=normalize(N);
 float x=n.x, y=n.y, z=max(n.z,0.);
 // Twist each surface with depth before evaluating its curved edge.
 float turn=.55+.72*z+.18*y+.12*sin(time)+tilt.x*.24;
 float sweep=-.72+1.37*z+.22*x+.13*cos(.79*time)+tilt.y*.2;
 float a=dot(n.xy,vec2(-sin(turn),cos(turn)))-(.52+.08*x)*z;
 float b=dot(n.xy,vec2(sin(sweep),-cos(sweep)))-(.63-.1*y)*z;
 float fadeA=.74+.23*sin(3.*x+time*.44);
 float fadeB=.76-.21*cos(3.*y-time*.56);
 float skin=fadeA*(smoothstep(-.01,.01,a)*(.046+.31*exp(-5.*abs(a)))+.54*exp(-110.*abs(a)));
 float fold=fadeB*(smoothstep(-.01,.01,b)*(.05+.33*exp(-7.*abs(b)))+.5*exp(-120.*abs(b)));
 float fresnel=pow(1.-z,4.);
 float key=.32+1.25*pow(abs(.46*x+.88*y),6.)+.55*pow(abs(x),8.);
 float rim=key*(.78*fresnel+.75*pow(1.-z,12.));
 float light=max(skin,fold)+rim;
 float arc=fract(coord.x*2.);
 float front=.50*arc+.34*coord.y+.04*sin(arc*3.14159);
 float mask=smoothstep(front,front+.15,reveal);
 gl_FragColor=vec4(vec3(1.),min(light,1.)*mask);
}`;
function Shells({ progress, ready }: Pick<Props, "progress" | "ready">) {
  const shader = useRef<THREE.ShaderMaterial>(null!);
  const target = useRef(new THREE.Vector2());
  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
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
  useFrame(({ camera, size }, dt) => {
    if (camera.zoom !== size.width / 600) {
      camera.zoom = size.width / 600;
      camera.updateProjectionMatrix();
    }
    const m = shader.current.uniforms;
    m.time.value += Math.min(dt, 0.06) * 0.095;
    m.tilt.value.lerp(target.current, 1 - Math.exp(-dt * 2));
    m.reveal.value = progress.value;
  });
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[1, 1, 384, 64]} />
      <shaderMaterial
        ref={shader}
        {...{ vertexShader, fragmentShader, uniforms }}
        side={THREE.DoubleSide}
        forceSinglePass
        transparent
        depthWrite={false}
      />
    </mesh>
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
      <Shells {...props} />
    </Canvas>
  );
}

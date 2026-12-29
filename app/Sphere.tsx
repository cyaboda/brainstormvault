import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

type Props = {
  paused: boolean;
  ready: (state: boolean) => void;
  progress: { value: number };
};

// Two complementary hemispherical patches. They share a seam but never overlap.
const vertexShader = `
varying vec3 N;
varying vec2 coord;
void main(){
 coord=uv;
 float a=uv.x*3.14159265;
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
 // Signed distance to each curved boundary, in the local frame of the shell.
 float a=abs(y-(.14+.06*sin(time)+tilt.x*.12)*x)-(.56+.04*cos(time)+tilt.y*.09)*z;
 float b=abs(x+.29*y)-(.66+.06*sin(time*.8)+tilt.x*.12)*z;
 float skin=smoothstep(-.006,.006,a)*(.055+.32*exp(-a*8.));
 float fold=smoothstep(-.008,.008,b)*(.028+.20*exp(-b*12.));
 float side=smoothstep(-.18,.18,-x*y);
 float seams=.54*exp(-abs(a)*180.)+(.06+.33*side)*exp(-abs(b)*160.);
 float focus=exp(-5.*length(vec2(a,b)));
 float fresnel=pow(1.-z,4.);
 float key=.43+1.35*pow(abs(y),6.)+.75*pow(abs(x),8.);
 float rim=key*(.78*fresnel+.75*pow(1.-z,12.));
 float light=max(skin,fold*(.1+.9*side))+seams+rim+1.45*focus*focus*side;
 float front=.50*coord.x+.34*coord.y+.04*sin(coord.x*3.14159);
 float mask=smoothstep(front,front+.15,reveal);
 gl_FragColor=vec4(vec3(1.),min(light,1.)*mask);
}`;
function Shells({ progress, ready }: Pick<Props, "progress" | "ready">) {
  const shaders = useRef<THREE.ShaderMaterial[]>([]);
  const target = useRef(new THREE.Vector2());
  const materials = useMemo(
    () =>
      [0, 1].map(() => ({
        time: { value: 0 },
        tilt: { value: new THREE.Vector2() },
        reveal: progress,
      })),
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
    shaders.current.forEach(({ uniforms: m }) => {
      m.time.value += Math.min(dt, 0.06) * 0.095;
      m.tilt.value.lerp(target.current, 1 - Math.exp(-dt * 2));
      m.reveal.value = progress.value;
    });
  });
  return (
    <>
      {materials.map((uniforms, i) => (
        <mesh key={i} rotation-z={i * Math.PI} frustumCulled={false}>
          <planeGeometry args={[1, 1, 192, 64]} />
          <shaderMaterial
            ref={(el) => {
              if (el) shaders.current[i] = el;
            }}
            {...{ vertexShader, fragmentShader, uniforms }}
            side={THREE.DoubleSide}
            forceSinglePass
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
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

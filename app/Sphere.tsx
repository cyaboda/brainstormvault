import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function Ribbons({ ready }: { ready: (state: boolean) => void }) {
  const root = useRef<THREE.Group>(null!);
  const mouse = useRef([0, 0]);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      mouse.current = [
        e.clientX / innerWidth - 0.5,
        e.clientY / innerHeight - 0.5,
      ];
    };
    window.addEventListener("pointermove", move);
    ready(true);
    return () => window.removeEventListener("pointermove", move);
  }, [ready]);
  const bands = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const points = [],
          colors = [];
        const n = innerWidth < 600 ? 36 : 60;
        for (let j = 0; j <= n; j++) {
          const u = j / n;
          for (let k = 0; k < 192; k++)
            for (let end = 0; end < 2; end++) {
              const a = ((k + end) * Math.PI) / 96;
              const lat =
                (u - 0.5) * (0.36 + 0.25 * Math.sin(2 * a + i)) +
                0.17 * Math.cos(3 * a + i);
              const r =
                (145 - 5 * (i % 4) + 4 * Math.sin(2 * a + i)) * Math.cos(lat);
              points.push(r * Math.cos(a), r * Math.sin(a), r * Math.tan(lat));
              const l =
                (j === 0 || j === n
                  ? 0.58
                  : 0.023 + 0.14 * u ** 4 + 0.08 * (1 - u) ** 8) *
                (0.6 + 0.4 * Math.sin(3 * a + i + u));
              colors.push(l, l, l);
            }
        }
        return {
          points: new Float32Array(points),
          colors: new Float32Array(colors),
        };
      }),
    [],
  );
  useFrame((_, dt) => {
    const g = root.current;
    g.rotation.y += (mouse.current[0] * 0.35 - g.rotation.y) * 0.04;
    g.rotation.x += (mouse.current[1] * 0.35 - g.rotation.x) * 0.04;
    g.children.forEach((b, i) => {
      b.rotation.x += Math.sin(b.rotation.z) * Math.min(dt, 0.05) * 0.009;
      b.rotation.z += Math.min(dt, 0.05) * (i % 2 ? -0.055 : 0.044);
    });
  });
  return (
    <group ref={root}>
      {bands.map(({ points, colors }, i) => (
        <lineSegments
          key={i}
          rotation={[0.33 + 0.105 * i, 0.23 * Math.cos(i), i * 1.22, "ZXY"]}
        >
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[points, 3]} />
            <bufferAttribute attach="attributes-color" args={[colors, 3]} />
          </bufferGeometry>
          <lineBasicMaterial
            transparent
            opacity={0.23}
            vertexColors
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
      ))}
    </group>
  );
}
export default function Sphere({
  paused,
  ready,
}: {
  paused: boolean;
  ready: (state: boolean) => void;
}) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 500] }}
      onCreated={({ camera, size }) => {
        camera.zoom = size.width / 600;
        camera.updateProjectionMatrix();
      }}
      frameloop={paused ? "never" : "always"}
      dpr={[1, innerWidth < 600 ? 1.3 : 1.75]}
      gl={{ alpha: true, antialias: true }}
    >
      <AdaptiveDpr />
      <Scale />
      <Ribbons ready={ready} />
    </Canvas>
  );
}
function Scale() {
  useFrame(({ camera, size }) => {
    if (camera.zoom !== size.width / 600) {
      camera.zoom = size.width / 600;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

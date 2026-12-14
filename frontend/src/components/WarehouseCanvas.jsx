import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  INTERACTIVE_OBJECTS,
  RACK_HOTSPOTS,
  SURVEILLANCE_CAMS,
  WAREHOUSE_SCENES,
} from "../data/warehouseScenes";

useGLTF.preload("/Warehouse_Operational.glb");

function WarehouseModel({ onHoverObject, onSelectZone, isMobile }) {
  const { scene, animations } = useGLTF("/Warehouse_Operational.glb");
  const { actions } = useAnimations(animations, scene);
  const [hoveredName, setHoveredName] = useState("");

  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reducedMotion && actions) {
      Object.values(actions).forEach((action) => {
        if (action) {
          action.reset().play();
        }
      });
    }

    return () => {
      if (actions) {
        Object.values(actions).forEach((action) => action?.stop());
      }
    };
  }, [actions]);

  useEffect(() => {
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = true;
        if (obj.material) {
          obj.material.needsUpdate = true;
        }
      }
    });
  }, [scene]);

  const handlePointerOver = (e) => {
    if (isMobile) return;
    e.stopPropagation();
    let curr = e.object;
    while (curr && curr !== scene) {
      const matched = INTERACTIVE_OBJECTS.find((item) => item.match.test(curr.name));
      if (matched) {
        if (hoveredName !== curr.name) {
          setHoveredName(curr.name);
          document.body.style.cursor = "pointer";
          onHoverObject({
            name: curr.name,
            title: matched.title,
            color: matched.color,
            detail: matched.detail,
          });
        }
        return;
      }
      curr = curr.parent;
    }
  };

  const handlePointerOut = () => {
    if (isMobile) return;
    if (hoveredName) {
      setHoveredName("");
      document.body.style.cursor = "auto";
      onHoverObject(null);
    }
  };

  const handleClick = (e) => {
    if (isMobile) return;
    let curr = e.object;
    while (curr && curr !== scene) {
      if (/Truck_Dock|Zone_Inbound|DockChecker/i.test(curr.name)) {
        onSelectZone(0);
        return;
      }
      if (/Rack_[A-F]|Stock_[A-F]/i.test(curr.name)) {
        onSelectZone(1);
        return;
      }
      if (/Forklift_[A-C]|ElectricPalletTruck/i.test(curr.name)) {
        onSelectZone(2);
        return;
      }
      if (/Conveyor|PackingStation|Worker_Packer|StretchWrapper/i.test(curr.name)) {
        onSelectZone(3);
        return;
      }
      if (/Dispatch|InventoryDesk|InventoryManager/i.test(curr.name)) {
        onSelectZone(4);
        return;
      }
      curr = curr.parent;
    }
  };

  return (
    <primitive
      object={scene}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    />
  );
}

function OperationalOverlays({
  activeSceneIdx,
  selectedRack,
  onSelectRack,
  activeCam,
  onSelectCam,
  isMobile,
}) {
  const pulseRef = useRef();

  useFrame((state) => {
    if (pulseRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.08;
      pulseRef.current.scale.set(s, 1, s);
    }
  });

  return (
    <group>
      {/* SCENE 01: Cyan Tracking Line (Truck Dock 2 -> DockChecker -> Zone_Inbound) + Amber QC Gate */}
      <Line
        points={[
          [12.0, 1.35, -4.4],
          [10.5, 1.25, -8.5],
          [10.5, 1.25, -12.3],
          [7.95, 0.35, -7.05],
        ]}
        color="#00e5ff"
        lineWidth={2}
        dashed
        dashSize={0.45}
        gapSize={0.25}
      />
      <mesh ref={pulseRef} position={[7.95, 0.08, -7.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, 1.05, 36]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={activeSceneIdx === 0 ? 0.85 : 0.35} />
      </mesh>

      {/* SCENE 02: Interactive Rack A-F Location Markers (Scene 02 only) */}
      {activeSceneIdx === 1 &&
        RACK_HOTSPOTS.map((rack) => {
          const isSelected = selectedRack?.id === rack.id;
          return (
            <group key={rack.id} position={rack.pos}>
              <Html center>
                <button
                  type="button"
                  onClick={() => onSelectRack(isSelected ? null : rack)}
                  className={`pointer-events-auto cursor-pointer whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider transition ${
                    isSelected
                      ? "border-blue-300 bg-blue-500 text-white shadow-[0_0_16px_rgba(59,130,246,0.8)]"
                      : "border-blue-400/50 bg-[#071120]/90 text-blue-200 hover:border-blue-300 hover:bg-blue-600/80"
                  }`}
                >
                  {rack.label}
                </button>
              </Html>
            </group>
          );
        })}

      {/* SCENE 03: Neon Lime Putaway & Movement Path */}
      <Line
        points={[
          [6.3, 0.35, -9.0],
          [4.5, 0.8, -12.8],
          [3.0, 1.05, -16.5],
        ]}
        color="#a3e635"
        lineWidth={2.2}
        dashed
        dashSize={0.4}
        gapSize={0.2}
      />

      {/* SCENE 04: Vivid Violet Packing Station Status Rings */}
      {[4.0, 6.7, 9.4, 12.1].map((x, idx) => (
        <mesh key={x} position={[x, 0.08, -42.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.68, 28]} />
          <meshBasicMaterial
            color="#a855f7"
            transparent
            opacity={activeSceneIdx === 3 ? 0.85 : 0.25}
          />
          {activeSceneIdx === 3 && !isMobile && (
            <Html position={[0, 1.4, 0]} center distanceFactor={12}>
              <div className="pointer-events-none whitespace-nowrap rounded border border-purple-400/40 bg-[#120820]/85 px-2 py-0.5 font-mono text-[9px] text-purple-200">
                PACK_0{idx + 1}
              </div>
            </Html>
          )}
        </mesh>
      ))}

      {/* SCENE 05: Bright Orange Dispatch Beacon */}
      <mesh position={[13.0, 0.1, -45.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.15, 32]} />
        <meshBasicMaterial color="#ff6b2b" transparent opacity={activeSceneIdx === 4 ? 0.9 : 0.3} />
      </mesh>

      {/* SCENE 06: 6 Surveillance Camera Nodes (Scene 06 only) */}
      {activeSceneIdx === 5 &&
        SURVEILLANCE_CAMS.map((cam) => {
          const isCamActive = activeCam?.id === cam.id;
          return (
            <group key={cam.id} position={cam.pos}>
              <mesh>
                <sphereGeometry args={[0.18, 12, 12]} />
                <meshBasicMaterial color={isCamActive ? "#ffffff" : "#22d3ee"} />
              </mesh>
              <Html center>
                <button
                  type="button"
                  onClick={() => onSelectCam(isCamActive ? null : cam)}
                  className={`pointer-events-auto cursor-pointer whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[9px] tracking-wider transition ${
                    isCamActive
                      ? "border-white bg-cyan-400 text-[#06131f] font-bold"
                      : "border-cyan-400/50 bg-[#06101c]/85 text-cyan-200 hover:border-cyan-200"
                  }`}
                >
                  {cam.label}
                </button>
              </Html>
            </group>
          );
        })}
    </group>
  );
}

function CameraRig({ scrollRef, activeCam, isMobile }) {
  const lookAtVec = useMemo(() => new THREE.Vector3(8.5, 1.2, -6.5), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const accentLightRef = useRef();

  useFrame((state, delta) => {
    if (activeCam) {
      targetPos.set(...activeCam.pos);
      targetLook.set(...activeCam.target);
    } else {
      const p = THREE.MathUtils.clamp(scrollRef.current, 0, 1);
      const count = WAREHOUSE_SCENES.length - 1;
      const scaled = p * count;
      const idx = Math.min(Math.floor(scaled), count - 1);
      const localT = scaled - idx;
      // Smoothstep easing for deliberate cinematic camera travel
      const easeT = localT * localT * (3 - 2 * localT);

      const from = WAREHOUSE_SCENES[idx];
      const to = WAREHOUSE_SCENES[idx + 1];

      targetPos.set(
        THREE.MathUtils.lerp(from.cameraPos[0], to.cameraPos[0], easeT),
        THREE.MathUtils.lerp(from.cameraPos[1], to.cameraPos[1], easeT),
        THREE.MathUtils.lerp(from.cameraPos[2], to.cameraPos[2], easeT)
      );

      targetLook.set(
        THREE.MathUtils.lerp(from.lookAt[0], to.lookAt[0], easeT),
        THREE.MathUtils.lerp(from.lookAt[1], to.lookAt[1], easeT),
        THREE.MathUtils.lerp(from.lookAt[2], to.lookAt[2], easeT)
      );

      if (!isMobile) {
        targetPos.x += state.pointer.x * 0.55;
        targetPos.y += state.pointer.y * 0.35;
      }
    }

    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, targetPos.x, 4.2, delta);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, targetPos.y, 4.2, delta);
    state.camera.position.z = THREE.MathUtils.damp(state.camera.position.z, targetPos.z, 4.2, delta);

    lookAtVec.x = THREE.MathUtils.damp(lookAtVec.x, targetLook.x, 4.8, delta);
    lookAtVec.y = THREE.MathUtils.damp(lookAtVec.y, targetLook.y, 4.8, delta);
    lookAtVec.z = THREE.MathUtils.damp(lookAtVec.z, targetLook.z, 4.8, delta);

    state.camera.lookAt(lookAtVec);

    if (accentLightRef.current) {
      accentLightRef.current.position.set(lookAtVec.x, lookAtVec.y + 4.5, lookAtVec.z);
    }
  });

  return (
    <pointLight
      ref={accentLightRef}
      intensity={6}
      distance={22}
      color="#38bdf8"
    />
  );
}

export function WarehouseCanvas({
  scrollRef,
  activeSceneIdx,
  selectedRack,
  onSelectRack,
  activeCam,
  onSelectCam,
  onHoverObject,
  onSelectZone,
  isMobile,
}) {
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        dpr={isMobile ? [1, 1.25] : [1, 1.75]}
        camera={{ position: [14.5, 4.4, 2.5], fov: isMobile ? 54 : 46, near: 0.1, far: 160 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#070b14"]} />
        <fog attach="fog" args={["#070b14", 22, 85]} />

        {/* Industrial Warehouse Lighting */}
        <ambientLight intensity={0.75} color="#dbeafe" />
        <hemisphereLight args={["#bae6fd", "#0f172a", 0.7]} />
        <directionalLight position={[18, 28, 16]} intensity={1.7} color="#ffffff" />
        <directionalLight position={[-14, 14, -32]} intensity={0.85} color="#818cf8" />

        {/* Zone Accent Lights */}
        <pointLight position={[8, 4.5, -7]} intensity={8} distance={18} color="#00e5ff" />
        <pointLight position={[8, 4.5, -24]} intensity={7} distance={22} color="#3b82f6" />
        <pointLight position={[8, 4.5, -41]} intensity={8} distance={18} color="#a855f7" />
        <pointLight position={[13, 4.0, -45]} intensity={7} distance={14} color="#ff6b2b" />

        <CameraRig scrollRef={scrollRef} activeCam={activeCam} isMobile={isMobile} />

        <Suspense fallback={null}>
          <WarehouseModel
            onHoverObject={onHoverObject}
            onSelectZone={onSelectZone}
            isMobile={isMobile}
          />
          <OperationalOverlays
            activeSceneIdx={activeSceneIdx}
            selectedRack={selectedRack}
            onSelectRack={onSelectRack}
            activeCam={activeCam}
            onSelectCam={onSelectCam}
            isMobile={isMobile}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default WarehouseCanvas;

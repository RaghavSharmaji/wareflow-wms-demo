import { Component, Suspense, useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import WebGL from "three/addons/capabilities/WebGL.js";

const MODEL_URL = "/Warehouse_Operational.glb";
useGLTF.preload(MODEL_URL);
const HERO_VIEW = {
  cameraPos: [16.5, 4.2, 7.2],
  lookAt: [8, 1.4, -6],
};

function WarehouseModel() {
  const { scene } = useGLTF(MODEL_URL);
  return <primitive object={scene} />;
}

class ModelErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn("Warehouse view could not be rendered.", error);
    this.props.onError?.();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function LoadingState({ progress }) {
  return (
    <div className="wf-hero-loading" role="status">
      Loading warehouse view {Math.round(progress)}%
    </div>
  );
}

export default function LandingWarehouseHero() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 720px)").matches);
  const [performanceConstrained] = useState(() => {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return (
      Boolean(connection?.saveData) ||
      (Number.isFinite(navigator.deviceMemory) && navigator.deviceMemory <= 4) ||
      (Number.isFinite(navigator.hardwareConcurrency) && navigator.hardwareConcurrency <= 4)
    );
  });
  const { progress } = useProgress();
  const modelReady = progress >= 100;
  const [failed, setFailed] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(true);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 720px)");
    const updateMobile = () => setIsMobile(mobile.matches);
    setWebglAvailable(WebGL.isWebGL2Available());
    mobile.addEventListener("change", updateMobile);
    return () => mobile.removeEventListener("change", updateMobile);
  }, []);

  const fallback = (
    <div className="wf-hero-fallback" aria-hidden="true">
      <div className="wf-hero-photo" />
    </div>
  );
  const handleFailure = useCallback(() => setFailed(true), []);
  if (isMobile || performanceConstrained || !webglAvailable || failed) return fallback;

  return (
    <ModelErrorBoundary fallback={fallback} onError={handleFailure}>
      <div className="wf-hero-scene">
        <Canvas
          camera={{ position: HERO_VIEW.cameraPos, fov: 38, near: 0.1, far: 160 }}
          dpr={[1, 1.4]}
          frameloop="always"
          gl={{
            antialias: true,
            powerPreference: "low-power",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.28,
          }}
          onCreated={({ camera, gl }) => {
            camera.lookAt(...HERO_VIEW.lookAt);
            gl.setClearColor("#e7ece8", 1);
          }}
        >
          <color attach="background" args={["#e7ece8"]} />
          <fog attach="fog" args={["#e7ece8", 48, 108]} />
          <hemisphereLight args={["#fff6ea", "#8aa39a", 1.55]} />
          <directionalLight position={[14, 26, 12]} intensity={2.15} color="#fff8ee" />
          <directionalLight position={[-8, 10, -6]} intensity={0.55} color="#d7e4ea" />
          <ModelErrorBoundary fallback={null} onError={handleFailure}>
            <Suspense fallback={null}>
              <WarehouseModel />
            </Suspense>
          </ModelErrorBoundary>
        </Canvas>
        {!modelReady && <LoadingState progress={progress} />}
      </div>
    </ModelErrorBoundary>
  );
}

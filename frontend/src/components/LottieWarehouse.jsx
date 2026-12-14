import { useEffect, useRef, useState } from "react";
import { Lottie } from "lottie-react";

export default function LottieWarehouse({
  className = "",
  speed = 1,
  loop = true,
  style = {},
}) {
  const [isMobile, setIsMobile] = useState(false);
  const [loopAnim, setLoopAnim] = useState(loop);

  // Pause looping on mobile / low-power devices to keep the page light
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 720px)");
    setIsMobile(mq.matches);
    const handler = () => setIsMobile(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (isMobile) setLoopAnim(false);
  }, [isMobile]);

  return (
    <section
      className={`relative w-full h-auto overflow-hidden ${className}`}
      aria-label="Warehouse animation"
    >
      <Lottie
        animationPath="/warehouse.json"
        speed={speed}
        loop={loopAnim}
        autoplay={true}
        style={{ width: "100%", height: "100%", display: "block", ...style }}
        rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
      />
    </section>
  );
}

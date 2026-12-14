import { Lottie } from "lottie-react";

export default function WarehouseLoader() {
  return (
    <div className="warehouse-loader-animation" role="status" aria-label="Loading WareFlow">
      <Lottie
        animationPath="/warehouse.json"
        speed={1.2}
        loop={true}
        autoplay={true}
        style={{ width: 88, height: 88, display: "block" }}
        rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
      />
      <span className="sr-only">Loading WareFlow</span>
    </div>
  );
}

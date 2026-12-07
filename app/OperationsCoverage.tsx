import { Coverage } from "@/modules/landing/components/public/Coverage";
import type { CoverageNetwork } from "@/modules/landing/services/coverageService";
import snapshot from "@/modules/landing/services/coverageSnapshot.json";
import operationsMap from "../public/geo/operations-map.json";

const { width, height, projectionConfig, paths } = operationsMap;
const [longitude, latitude] = projectionConfig.center;

const network: CoverageNetwork = {
  ...snapshot.network,
  mapped: snapshot.network.mapped.map(({ coordinates: [x, y], ...province }) => ({
    ...province,
    coordinates: [x, y],
  })),
};

export function OperationsCoverage() {
  return (
    <Coverage
      network={network}
      width={width}
      height={height}
      projectionConfig={{ center: [longitude, latitude], scale: projectionConfig.scale }}
    >
      <g fill="#e0f2fe" stroke="#1a54b4" strokeWidth={0.5}>
        {paths.map(([code, path]) => (
          <path
            key={code}
            d={path}
            className="rsm-geography hover:fill-[#bae6fd] active:fill-[#e0f2fe]"
          />
        ))}
      </g>
    </Coverage>
  );
}

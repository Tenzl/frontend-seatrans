import { Coverage } from "@/modules/landing/components/public/Coverage";
import { getInitialOperationsCoverage } from "@/modules/landing/services/coverage.server";
import operationsMap from "../public/geo/operations-map.json";

const { width, height, projectionConfig, paths } = operationsMap;
const [longitude, latitude] = projectionConfig.center;

export async function OperationsCoverage() {
  const initial = await getInitialOperationsCoverage();

  return (
    <Coverage
      initial={initial}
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

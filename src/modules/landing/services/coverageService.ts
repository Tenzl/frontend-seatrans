import { API_CONFIG } from "@/shared/config/api.config";
import type { ApiResponse, PageResponse } from "@/shared/types/api.types";
import { getProvinceCoordinates } from "@/shared/utils/provinceCoordinates";

interface CoverageProvinceDto {
  id: number;
  name: string;
  displayName?: string | null;
  isActive?: boolean;
}

interface CoveragePortDto {
  id: number;
  name: string;
  provinceId: number | null;
  isActive: boolean;
  inCharge: boolean;
}

export interface CoveragePort {
  id: number;
  name: string;
}

interface CoverageProvinceBase {
  id: number;
  name: string;
  ports: CoveragePort[];
}

export interface MappedCoverageProvince extends CoverageProvinceBase {
  coordinates: [number, number];
}

export type UnmappedCoverageProvince = CoverageProvinceBase;

export interface CoverageNetwork {
  mapped: MappedCoverageProvince[];
  unmapped: UnmappedCoverageProvince[];
}

export type CoverageRequest = (
  endpoint: string,
  signal?: AbortSignal,
) => Promise<Pick<Response, "ok" | "status" | "json">>;

const OPTIONS_LIMIT = 50;
const PAGE_SIZE = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function isPositiveId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isProvince(value: unknown): value is CoverageProvinceDto {
  return isRecord(value) && isPositiveId(value.id) &&
    typeof value.name === "string" && Boolean(value.name.trim()) &&
    (value.displayName == null || typeof value.displayName === "string") &&
    (value.isActive === undefined || typeof value.isActive === "boolean");
}

function isPort(value: unknown): value is CoveragePortDto {
  return isRecord(value) && isPositiveId(value.id) &&
    typeof value.name === "string" && Boolean(value.name.trim()) &&
    (value.provinceId === null || isPositiveId(value.provinceId)) &&
    typeof value.isActive === "boolean" && typeof value.inCharge === "boolean";
}

async function getActiveProvinces(
  request: CoverageRequest,
  signal?: AbortSignal,
): Promise<CoverageProvinceDto[]> {
  const response = await request(API_CONFIG.PROVINCES.ACTIVE, signal);
  if (!response.ok) throw new Error("Could not load provinces");

  const result: ApiResponse<unknown> = await response.json();
  if (result?.success === false || !Array.isArray(result?.data) || !result.data.every(isProvince)) {
    throw new Error("Invalid provinces response");
  }
  return result.data.filter((province) => province.isActive !== false);
}

async function getActivePortsForProvince(
  provinceId: number,
  request: CoverageRequest,
  signal?: AbortSignal,
): Promise<CoveragePortDto[]> {
  const ports: CoveragePortDto[] = [];

  for (let page = 0; ; page += 1) {
    const endpoint = `${API_CONFIG.PORTS.ACTIVE}?provinceId=${provinceId}&page=${page}&size=${PAGE_SIZE}`;
    const response = await request(endpoint, signal);
    if (!response.ok) throw new Error("Could not load ports");

    const result: ApiResponse<PageResponse<unknown> & { hasNext: boolean }> = await response.json();
    const data = result?.data;
    if (
      result?.success === false ||
      !Array.isArray(data?.content) ||
      !data.content.every(isPort) ||
      data.content.some((port) => port.provinceId !== provinceId) ||
      typeof data.hasNext !== "boolean" ||
      (data.hasNext && data.content.length === 0) ||
      (data.page !== undefined && data.page !== page)
    ) {
      throw new Error("Invalid ports response");
    }

    ports.push(...data.content);
    if (!data.hasNext) return ports;
  }
}

interface CoveragePortOption {
  id: number;
  name: string;
  provinceName: string | null;
}

function isPortOption(value: unknown): value is CoveragePortOption {
  return isRecord(value) && isPositiveId(value.id) &&
    typeof value.name === "string" && Boolean(value.name.trim()) &&
    (typeof value.provinceName === "string" || value.provinceName === null);
}

async function getLegacyCoveragePorts(
  provincesPromise: Promise<CoverageProvinceDto[]>,
  request: CoverageRequest,
  signal?: AbortSignal,
): Promise<CoveragePortDto[]> {
  const endpoint = `${API_CONFIG.PORTS.OPTIONS}?inChargeOnly=true&limit=${OPTIONS_LIMIT}`;
  const [provinces, response] = await Promise.all([provincesPromise, request(endpoint, signal)]);
  if (!response.ok) throw new Error("Could not load ports");

  const result: ApiResponse<unknown> = await response.json();
  if (result?.success === false || !Array.isArray(result?.data) || !result.data.every(isPortOption)) {
    throw new Error("Invalid ports response");
  }

  // These raw names come from the same province relation as the province list.
  const provinceIds = new Map(provinces.map((province) => [province.name, province.id]));
  if (
    result.data.length >= OPTIONS_LIMIT ||
    provinceIds.size !== provinces.length ||
    result.data.some((port) => port.provinceName !== null && !provinceIds.has(port.provinceName))
  ) {
    const lists = await Promise.all(
      provinces.map(({ id }) => getActivePortsForProvince(id, request, signal)),
    );
    return lists.flat();
  }

  return result.data.map((port) => ({
    id: port.id,
    name: port.name,
    provinceId: port.provinceName === null ? null : provinceIds.get(port.provinceName) ?? null,
    isActive: true,
    inCharge: true,
  }));
}

async function getCoveragePorts(
  provinces: Promise<CoverageProvinceDto[]>,
  request: CoverageRequest,
  signal?: AbortSignal,
): Promise<CoveragePortDto[]> {
  const response = await request(API_CONFIG.PORTS.COVERAGE, signal);
  // Older backends match this path as a numeric port ID and can return 500.
  if (response.status === 404 || response.status === 500) {
    return getLegacyCoveragePorts(provinces, request, signal);
  }
  if (!response.ok) throw new Error("Could not load ports");

  const result: ApiResponse<unknown> = await response.json();
  if (result?.success === false || !Array.isArray(result?.data) || !result.data.every(isPort)) {
    throw new Error("Invalid ports response");
  }
  return result.data;
}

export function buildCoverageNetwork(
  provinces: CoverageProvinceDto[],
  ports: CoveragePortDto[],
): CoverageNetwork {
  const portsByProvince = new Map<number, CoveragePort[]>();
  const portIds = new Set<number>();

  for (const port of ports) {
    if (
      port.isActive !== true ||
      port.inCharge !== true ||
      !Number.isInteger(port.provinceId) ||
      (port.provinceId ?? 0) <= 0 ||
      !port.name?.trim() ||
      portIds.has(port.id)
    )
      continue;

    portIds.add(port.id);
    const provinceId = port.provinceId as number;
    const provincePorts = portsByProvince.get(provinceId) ?? [];
    provincePorts.push({ id: port.id, name: port.name.trim() });
    portsByProvince.set(provinceId, provincePorts);
  }

  const mapped: MappedCoverageProvince[] = [];
  const unmapped: UnmappedCoverageProvince[] = [];

  for (const province of provinces) {
    if (province.isActive === false) continue;
    const provincePorts = portsByProvince.get(province.id);
    if (!provincePorts?.length) continue;

    const name = province.displayName?.trim() || province.name?.trim();
    if (!name) continue;

    const portsForDisplay = provincePorts.sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const coordinates = [province.displayName, province.name]
      .filter((candidate): candidate is string => Boolean(candidate?.trim()))
      .map(getProvinceCoordinates)
      .find(([longitude, latitude]) => longitude !== 0 && latitude !== 0);

    if (coordinates) {
      mapped.push({
        id: province.id,
        name,
        coordinates,
        ports: portsForDisplay,
      });
    } else {
      unmapped.push({ id: province.id, name, ports: portsForDisplay });
    }
  }

  return { mapped, unmapped };
}

export async function loadCoverage(
  request: CoverageRequest,
  signal?: AbortSignal,
): Promise<CoverageNetwork> {
  const provinces = getActiveProvinces(request, signal);
  const [activeProvinces, ports] = await Promise.all([
    provinces,
    getCoveragePorts(provinces, request, signal),
  ]);
  return buildCoverageNetwork(activeProvinces, ports);
}

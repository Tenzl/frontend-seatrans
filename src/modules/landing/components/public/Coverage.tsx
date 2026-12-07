"use client";

import { useState, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Card } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Clock, Shield, Headphones, Anchor, ArrowRight, X } from "lucide-react";
import { ComposableMap, Marker } from "react-simple-maps";
import { useIntersectionObserver } from "@/shared/hooks/useIntersectionObserver";
import {
  MorphingPopover,
  MorphingPopoverContent,
} from "@/shared/components/ui/morphing-popover";
import type { MappedCoverageProvince } from "@/modules/landing/services/coverageService";
import {
  getBrowserCoverage,
  getServerBrowserCoverage,
  refreshCoverage,
  rememberCoverage,
  subscribeToCoverage,
} from "@/modules/landing/services/coverage.client";
import {
  isFreshCoverage,
  type CoverageSnapshot,
} from "@/modules/landing/services/coverageSnapshot";

const coverageTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function PortPopup({
  province,
  onPortSelect,
}: {
  province: MappedCoverageProvince;
  onPortSelect: (portName: string) => void;
}) {
  return (
    <div className="min-w-[220px] max-w-[280px] rounded-xl border bg-card p-4 shadow-xl">
      <div className="mb-2 border-b pb-2 text-base font-bold uppercase tracking-wide text-foreground">
        {province.name}
      </div>
      <div className="max-h-[180px] space-y-2 overflow-y-auto">
        {province.ports.map((port) => (
          <button
            key={port.id}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onPortSelect(port.name);
            }}
            className="group flex min-h-11 w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            aria-label={`View details for ${port.name}`}
          >
            <Anchor
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 text-[15px] font-medium leading-tight text-muted-foreground">
              {port.name}
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-focus-visible:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Coverage({
  initial,
  children,
  width,
  height,
  projectionConfig,
}: {
  initial: { snapshot: CoverageSnapshot; stale: boolean };
  children: ReactNode;
  width: number;
  height: number;
  projectionConfig: { center: [number, number]; scale: number };
}) {
  const browserCoverage = useSyncExternalStore(
    subscribeToCoverage,
    getBrowserCoverage,
    getServerBrowserCoverage,
  );
  const snapshot = browserCoverage &&
    Date.parse(browserCoverage.fetchedAt) > Date.parse(initial.snapshot.fetchedAt)
      ? browserCoverage
      : initial.snapshot;
  const stale =
    (snapshot === initial.snapshot && initial.stale) ||
    (browserCoverage !== null && !isFreshCoverage(snapshot));
  const { mapped: provinces, unmapped: unmappedProvinces } = snapshot.network;
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<number | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<number | null>(null);
  const [popupHoveredProvince, setPopupHoveredProvince] = useState<
    number | null
  >(null);
  const [selectedPort, setSelectedPort] = useState<{
    provinceName: string;
    portName: string;
  } | null>(null);
  const [ref, isInView] = useIntersectionObserver();
  const hoverHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const clearHoverHideTimeout = () => {
    if (hoverHideTimeoutRef.current) {
      clearTimeout(hoverHideTimeoutRef.current);
      hoverHideTimeoutRef.current = null;
    }
  };

  const scheduleHideProvincePopup = (provinceId: number, delay = 120) => {
    clearHoverHideTimeout();
    hoverHideTimeoutRef.current = setTimeout(() => {
      setHoveredProvince((current) =>
        current === provinceId ? null : current,
      );
      setSelectedProvince((current) =>
        current === provinceId ? null : current,
      );
    }, delay);
  };

  const shouldPopupRenderRight = (provinceName: string) => {
    const normalized = provinceName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return (
      normalized.includes("ho chi minh") ||
      normalized.includes("tp hcm") ||
      normalized.includes("dong nai") ||
      normalized.includes("quang ninh") ||
      normalized.includes("quang ngai")
    );
  };

  useEffect(() => {
    return () => clearHoverHideTimeout();
  }, []);

  useEffect(() => {
    if (!initial.stale) rememberCoverage(initial.snapshot);
  }, [initial]);

  useEffect(() => {
    if (stale) void refreshCoverage().catch(() => undefined);
  }, [stale]);

  const retryCoverage = async () => {
    setRefreshing(true);
    setRefreshError(false);
    try {
      await refreshCoverage(true);
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div ref={ref}>
      <section className="landing-section landing-section--alt">
        <div className="container">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Left Content */}
            <div
              className={`space-y-8 ${isInView ? "fade-rise" : "opacity-0"}`}
            >
              <div className="max-w-xl space-y-4">
                <h2 className="landing-display text-balance">
                  Vietnam ports,{" "}
                  <span className="text-primary">
                    mapped to your cargo lane
                  </span>
                </h2>
                <p className="text-lg leading-relaxed text-muted-foreground">
                  Select a port on the operations map to see our coverage across
                  Vietnam.
                </p>
              </div>

              {/* Key Benefits */}
              <div
                className={`grid gap-4 ${isInView ? "fade-rise stagger-1" : "opacity-0"}`}
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                    <Clock className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium">Predictable Transit Times</h3>
                    <p className="text-sm text-muted-foreground">
                      Reliable scheduling across all major routes
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                    <Shield className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium">Customs Expertise</h3>
                    <p className="text-sm text-muted-foreground">
                      Streamlined clearance processes and compliance
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                    <Headphones className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium">24/7 Support</h3>
                    <p className="text-sm text-muted-foreground">
                      Round-the-clock operational assistance
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right - Interactive Map */}
            <div className="relative">
              <Card className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold">
                      SEATRANS - OPERATION MAP
                    </h3>
                    <Badge variant="secondary">Operational Coverage</Badge>
                  </div>

                  {/* Map Container */}
                  <div className="relative bg-card rounded-lg overflow-hidden border">
                    {selectedPort && (
                      <div className="absolute inset-0 z-30 bg-black/25 backdrop-blur-sm" />
                    )}
                    <ComposableMap
                      projection="geoMercator"
                      projectionConfig={projectionConfig}
                      width={width}
                      height={height}
                      className="w-full h-auto"
                    >
                      {children}

                      {/* Province Markers */}
                      {provinces.map((province) => (
                        <Marker
                          key={province.id}
                          coordinates={province.coordinates}
                        >
                          <g
                            onMouseEnter={() => {
                              clearHoverHideTimeout();
                              setHoveredProvince(province.id);
                            }}
                            onMouseLeave={() => {
                              if (popupHoveredProvince === province.id)
                                return;
                              scheduleHideProvincePopup(province.id);
                            }}
                            onClick={() => {
                              clearHoverHideTimeout();
                              setSelectedProvince(province.id);
                              setHoveredProvince(province.id);
                            }}
                            className="group/marker cursor-pointer"
                          >
                            {/* Pulse on interaction so idle markers can stay flat. */}
                            <circle
                              r={13}
                              fill="none"
                              stroke="#2ECC71"
                              strokeWidth={2}
                              opacity={0.6}
                              className="motion-safe:group-hover/marker:animate-ping"
                            />

                            {/* Main Marker Circle */}
                            <circle
                              r={8}
                              fill="#2ECC71"
                              stroke="#fff"
                              strokeWidth={2}
                              className="motion-safe:transition-transform motion-safe:group-hover/marker:scale-110"
                            />

                            {/* HOVER MESSAGE BUBBLE */}
                            {(selectedProvince === province.id ||
                              hoveredProvince === province.id ||
                              popupHoveredProvince === province.id) && (
                              <foreignObject
                                x={
                                  shouldPopupRenderRight(province.name)
                                    ? 20
                                    : -320
                                }
                                y={-140}
                                width={320}
                                height={280}
                                className="overflow-visible"
                              >
                                <div
                                  className="flex flex-row items-center justify-end h-full animate-in fade-in zoom-in-95 duration-200"
                                  onMouseEnter={() => {
                                    clearHoverHideTimeout();
                                    setPopupHoveredProvince(province.id);
                                  }}
                                  onMouseLeave={() => {
                                    setPopupHoveredProvince((current) =>
                                      current === province.id
                                        ? null
                                        : current,
                                    );
                                    scheduleHideProvincePopup(
                                      province.id,
                                      80,
                                    );
                                  }}
                                >
                                  {shouldPopupRenderRight(province.name) ? (
                                    <>
                                      {/* Triangle Tail (pointing left) */}
                                      <div className="w-4 h-4 bg-card rotate-45 transform translate-x-2 shadow-sm border-l border-b z-10"></div>

                                      <PortPopup
                                        province={province}
                                        onPortSelect={(portName) =>
                                          setSelectedPort({
                                            provinceName: province.name,
                                            portName,
                                          })
                                        }
                                      />
                                    </>
                                  ) : (
                                    <>
                                      <PortPopup
                                        province={province}
                                        onPortSelect={(portName) =>
                                          setSelectedPort({
                                            provinceName: province.name,
                                            portName,
                                          })
                                        }
                                      />

                                      {/* Triangle Tail (pointing right) */}
                                      <div className="w-4 h-4 bg-card rotate-45 transform -translate-x-2 shadow-sm border-t border-r z-10"></div>
                                    </>
                                  )}
                                </div>
                              </foreignObject>
                            )}
                          </g>
                        </Marker>
                      ))}
                    </ComposableMap>
                    <MorphingPopover
                      open={!!selectedPort}
                      onOpenChange={(open) => {
                        if (!open) setSelectedPort(null);
                      }}
                      className="absolute inset-0 z-40 pointer-events-none"
                    >
                      <MorphingPopoverContent className="pointer-events-auto !relative z-50 w-[calc(100%-2rem)] max-w-md max-h-[calc(100%-2rem)] p-0">
                        <div className="flex max-h-full flex-col bg-background">
                          <div className="flex items-center justify-between border-b px-4 py-3">
                            <div className="min-w-0">
                              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                                Port information
                              </p>
                              <h4 className="break-words text-base font-semibold">
                                {selectedPort?.portName}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {selectedPort?.provinceName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedPort(null)}
                              className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted"
                              aria-label="Close port details"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm text-muted-foreground">
                            <p>
                              Operational details for this port can be shown
                              here, such as available services, contact points,
                              and handling notes.
                            </p>
                          </div>
                        </div>
                      </MorphingPopoverContent>
                    </MorphingPopover>
                  </div>
                  {stale && (
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p>
                          Coverage last updated{" "}
                          <time dateTime={snapshot.fetchedAt}>
                            {coverageTimeFormat.format(new Date(snapshot.fetchedAt))} UTC
                          </time>
                        </p>
                        <button
                          type="button"
                          className="min-h-11 text-primary underline disabled:opacity-60"
                          onClick={retryCoverage}
                          disabled={refreshing}
                        >
                          {refreshing ? "Checking for updates…" : "Try again"}
                        </button>
                      </div>
                      {refreshError && (
                        <p role="status">Coverage could not be refreshed.</p>
                      )}
                    </div>
                  )}
                  {provinces.length === 0 && unmappedProvinces.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No operational ports are currently available.
                    </p>
                  )}
                  {unmappedProvinces.length > 0 && (
                    <div className="space-y-2 text-sm">
                      <p className="font-medium">Other operational locations</p>
                      {unmappedProvinces.map((province) => (
                        <p key={province.id} className="text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {province.name}:
                          </span>{" "}
                          {province.ports.map((port) => port.name).join(", ")}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

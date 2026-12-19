"use client";

/**
 * components/TelemetryAlertBanner.tsx
 * =============================================================================
 * Banner peringatan keselamatan penerbangan realtime.
 *
 * Terisolasi dengan React.memo dan berlangganan store sendiri agar perubahan
 * telemetry 20Hz tidak ikut me-render ulang shell page.tsx.
 */

import React, { useMemo, useState } from "react";
import { useTelemetry, useVehicleState } from "@/lib/useRos";
import {
  AlertTriangle,
  BatteryWarning,
  Radar,
  Home,
  WifiOff,
  X,
} from "lucide-react";

interface AlertItem {
  id: string;
  severity: "critical" | "warning";
  title: string;
  detail: string;
  Icon: typeof AlertTriangle;
}

function TelemetryAlertBannerImpl({ connected }: { connected: boolean }) {
  const telemetry = useTelemetry();
  const vehicle = useVehicleState();
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});

  const alerts = useMemo<AlertItem[]>(() => {
    if (!connected) return [];
    const list: AlertItem[] = [];

    if (vehicle.rtlTriggered) {
      list.push({
        id: "rtl",
        severity: "critical",
        title: "RETURN TO HOME (RTL) AKTIF",
        detail: "Drone sedang kembali ke titik Home secara otomatis.",
        Icon: Home,
      });
    }

    if (telemetry.battery > 0 && telemetry.battery <= 20) {
      list.push({
        id: "battery-critical",
        severity: "critical",
        title: `BATERAI KRITIS (${Math.round(telemetry.battery)}%)`,
        detail: `Tegangan ${telemetry.voltage.toFixed(1)}V — segera lakukan Land atau RTH.`,
        Icon: BatteryWarning,
      });
    } else if (telemetry.battery > 20 && telemetry.battery <= 30) {
      list.push({
        id: "battery-low",
        severity: "warning",
        title: `Baterai Rendah (${Math.round(telemetry.battery)}%)`,
        detail: `Tegangan ${telemetry.voltage.toFixed(1)}V — persiapkan pendaratan.`,
        Icon: BatteryWarning,
      });
    }

    if (telemetry.nearestObstacle !== null && telemetry.nearestObstacle < 3.0) {
      list.push({
        id: "obstacle-near",
        severity: telemetry.nearestObstacle < 1.5 ? "critical" : "warning",
        title: `Rintangan Terdeteksi (${telemetry.nearestObstacle.toFixed(1)} m)`,
        detail: "Sensor LiDAR mendeteksi objek dekat di sektor depan.",
        Icon: Radar,
      });
    }

    if (vehicle.latencyMs >= 400) {
      list.push({
        id: "high-latency",
        severity: "warning",
        title: `Latensi Telemetri Tinggi (${vehicle.latencyMs} ms)`,
        detail: "Periksa koneksi Wi-Fi / ROSBridge sebelum mengirim waypoint baru.",
        Icon: WifiOff,
      });
    }

    return list;
  }, [
    connected,
    vehicle.rtlTriggered,
    vehicle.latencyMs,
    telemetry.battery,
    telemetry.voltage,
    telemetry.nearestObstacle,
  ]);

  const visibleAlerts = alerts.filter((a) => !dismissedIds[a.id]);
  if (visibleAlerts.length === 0) return null;

  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      {visibleAlerts.map(({ id, severity, title, detail, Icon }) => {
        const isCritical = severity === "critical";
        return (
          <div
            key={id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs backdrop-blur-md transition-all ${
              isCritical
                ? "border-red-500/50 bg-red-500/15 text-red-200 shadow-lg shadow-red-950/30"
                : "border-amber-500/40 bg-amber-500/10 text-amber-200"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`p-1.5 rounded-lg shrink-0 ${
                  isCritical ? "bg-red-500/20 text-red-300 animate-pulse" : "bg-amber-500/20 text-amber-300"
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="font-bold tracking-wide mr-2">{title}</span>
                <span className="text-slate-300/90 hidden sm:inline">{detail}</span>
              </div>
            </div>

            {!isCritical && (
              <button
                type="button"
                onClick={() => setDismissedIds((prev) => ({ ...prev, [id]: true }))}
                aria-label={`Tutup peringatan ${title}`}
                className="p-1 rounded-md text-amber-300/70 hover:text-amber-100 hover:bg-amber-500/20 transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const TelemetryAlertBanner = React.memo(TelemetryAlertBannerImpl);

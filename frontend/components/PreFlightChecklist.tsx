"use client";

/**
 * components/PreFlightChecklist.tsx
 * =============================================================================
 * Daftar periksa pra-terbang (Pre-Flight Checklist) interaktif.
 *
 * Menggabungkan pemeriksaan otomatis dari status ROS2/autopilot dengan
 * verifikasi fisik manual oleh operator sebelum takeoff.
 */

import React, { useMemo, useState } from "react";
import { useTelemetry, useVehicleState } from "@/lib/useRos";
import {
  ClipboardCheck,
  CheckCircle2,
  Circle,
  AlertCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from "lucide-react";

const MANUAL_ITEMS = [
  { id: "area", label: "Area lepas landas aman & bebas halangan" },
  { id: "hardware", label: "Baling-baling & kunci baterai fisik terpasang" },
  { id: "weather", label: "Cuaca cerah & kecepatan angin dalam batas aman" },
  { id: "camera", label: "Kamera & penyimpanan foto udara siap" },
] as const;

function PreFlightChecklistImpl({ connected }: { connected: boolean }) {
  const telemetry = useTelemetry();
  const vehicle = useVehicleState();
  const [expanded, setExpanded] = useState(true);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const autoChecks = useMemo(
    () => [
      {
        id: "ros",
        label: "Koneksi ROSBridge WebSocket",
        ok: connected,
        detail: connected ? "ONLINE" : "OFFLINE",
      },
      {
        id: "autopilot",
        label: "Autopilot / Flight Mode Terbaca",
        ok: connected && vehicle.flightMode !== "UNKNOWN",
        detail: connected ? vehicle.flightMode : "STANDBY",
      },
      {
        id: "battery",
        label: "Daya Baterai > 30%",
        ok: connected && telemetry.battery > 30,
        detail: connected ? `${Math.round(telemetry.battery)}%` : "—",
      },
      {
        id: "nav",
        label: vehicle.gpsValid ? "GPS Fix Aktif" : "Mode Navigasi Lokal Siap",
        ok: connected,
        detail: vehicle.gpsValid ? "GPS FIX" : "LOKAL",
      },
    ],
    [connected, vehicle.flightMode, vehicle.gpsValid, telemetry.battery]
  );

  const passedAuto = autoChecks.filter((c) => c.ok).length;
  const passedManual = MANUAL_ITEMS.filter((m) => checked[m.id]).length;
  const totalItems = autoChecks.length + MANUAL_ITEMS.length;
  const totalPassed = passedAuto + passedManual;
  const pct = Math.round((totalPassed / totalItems) * 100);
  const allReady = totalPassed === totalItems;

  const toggleManual = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="glass-panel rounded-xl border overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-800/30 transition"
      >
        <div className="flex items-center gap-2.5">
          <ClipboardCheck
            className={`w-4 h-4 ${allReady ? "text-emerald-400" : "text-cyan-400"}`}
          />
          <div>
            <div className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
              Pre-Flight Checklist
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                  allReady
                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                    : "bg-slate-800 border-slate-700 text-slate-300"
                }`}
              >
                {totalPassed}/{totalItems}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {allReady && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" /> READY
            </span>
          )}
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-slate-900">
        <div
          className={`h-full transition-all duration-300 ${
            allReady ? "bg-emerald-400" : "bg-cyan-400"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {expanded && (
        <div className="p-4 flex flex-col gap-3">
          {/* Auto System Checks */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Verifikasi Sistem Otomatis
            </div>
            {autoChecks.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/50 border border-slate-800/80"
              >
                <span className="flex items-center gap-2 text-slate-300">
                  {item.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  {item.label}
                </span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    item.ok ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  {item.detail}
                </span>
              </div>
            ))}
          </div>

          {/* Manual Operator Checks */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Verifikasi Fisik Operator
              </span>
              {passedManual > 0 && (
                <button
                  type="button"
                  onClick={() => setChecked({})}
                  className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>

            {MANUAL_ITEMS.map((item) => {
              const isChecked = Boolean(checked[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleManual(item.id)}
                  className={`flex items-center gap-2.5 text-left text-xs px-2.5 py-1.5 rounded-lg border transition ${
                    isChecked
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                      : "bg-slate-950/40 border-slate-800/80 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {isChecked ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <span className={isChecked ? "line-through opacity-80" : ""}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export const PreFlightChecklist = React.memo(PreFlightChecklistImpl);

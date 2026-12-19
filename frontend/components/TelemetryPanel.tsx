"use client";

/**
 * components/TelemetryPanel.tsx
 * =============================================================================
 * Strip HUD telemetry Modern Tactical GCS.
 *
 * Panel ini berlangganan store SENDIRI (bukan menerima telemetry lewat prop),
 * sehingga ia adalah satu-satunya bagian pohon komponen yang render pada rate
 * telemetry 20Hz.
 */

import React from "react";
import { useTelemetry, useVehicleState } from "@/lib/useRos";
import { Gauge, Navigation, Battery, Compass, Wifi, Satellite, Shield } from "lucide-react";

const RAD_TO_DEG = 180 / Math.PI;

function batteryTone(percent: number) {
  if (percent > 60)
    return {
      card: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      bar: "bg-emerald-400",
    };
  if (percent > 20)
    return {
      card: "text-amber-400 border-amber-500/30 bg-amber-500/10",
      bar: "bg-amber-400",
    };
  return {
    card: "text-red-400 border-red-500/40 bg-red-500/15 animate-pulse",
    bar: "bg-red-500",
  };
}

/** Indikator latensi end-to-end: node ROS -> rosbridge -> browser. */
const LatencyBadge = React.memo(function LatencyBadge() {
  const { latencyMs } = useVehicleState();
  const tone =
    latencyMs < 120 ? "text-emerald-400" : latencyMs < 400 ? "text-amber-400" : "text-red-400";
  return (
    <span className={`flex items-center gap-1 text-[10px] font-mono ${tone}`}>
      <Wifi className="w-3 h-3" />
      {latencyMs > 0 ? `${latencyMs} ms` : "-- ms"}
    </span>
  );
});

/** Indikator mode navigasi (GPS Fix vs Lokal). */
const GpsBadge = React.memo(function GpsBadge() {
  const { gpsValid } = useVehicleState();
  return (
    <span
      className={`flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border ${
        gpsValid
          ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/10"
          : "text-amber-300 border-amber-500/30 bg-amber-500/10"
      }`}
      title={
        gpsValid
          ? "GPS fix aktif — waypoint dikirim sebagai koordinat bumi (lat/lon)"
          : "Tanpa GPS — waypoint dikirim sebagai jarak lokal (meter)"
      }
    >
      <Satellite className="w-3 h-3" />
      {gpsValid ? "GPS FIX" : "LOKAL"}
    </span>
  );
});

/** Badge status Armed & Flight Mode. */
const ArmedBadge = React.memo(function ArmedBadge() {
  const { armed, flightMode } = useVehicleState();
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
        armed
          ? "text-red-300 border-red-500/40 bg-red-500/15"
          : "text-slate-300 border-slate-700 bg-slate-800/80"
      }`}
    >
      <Shield className="w-2.5 h-2.5" />
      {armed ? "ARMED" : "DISARMED"} • {flightMode}
    </span>
  );
});

function TelemetryPanelImpl() {
  const telemetry = useTelemetry();
  const battPct = Math.max(0, Math.min(100, Math.round(telemetry.battery)));
  const battStyle = batteryTone(telemetry.battery);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {/* Altitude */}
      <div className="glass-panel glass-panel-hover p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
          <span>Altitude (AGL)</span>
          <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
            <Gauge className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-cyan-300 tabular-nums">
            {telemetry.alt.toFixed(2)}
          </span>
          <span className="text-xs text-slate-400 font-mono">m</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <GpsBadge />
          <LatencyBadge />
        </div>
      </div>

      {/* Ground Speed */}
      <div className="glass-panel glass-panel-hover p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
          <span>Ground Speed</span>
          <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Navigation className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-emerald-300 tabular-nums">
            {telemetry.speed.toFixed(2)}
          </span>
          <span className="text-xs text-slate-400 font-mono">m/s</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
          <span>Vx {telemetry.vx.toFixed(1)}</span>
          <span>Vy {telemetry.vy.toFixed(1)}</span>
          <span>Vz {telemetry.vz.toFixed(1)}</span>
        </div>
      </div>

      {/* Battery */}
      <div
        className={`glass-panel p-4 rounded-xl border flex flex-col justify-between ${battStyle.card}`}
      >
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-90">
          <span>Battery Power</span>
          <Battery className="w-4 h-4" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight tabular-nums">
            {battPct}
          </span>
          <span className="text-xs font-mono font-semibold">%</span>
          <span className="text-xs font-mono opacity-80 ml-auto tabular-nums">
            {telemetry.voltage.toFixed(1)}V
          </span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-current/15 flex flex-col gap-1.5">
          <div className="h-1.5 w-full rounded-full bg-slate-950/60 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${battStyle.bar}`}
              style={{ width: `${battPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Heading / Attitude */}
      <div className="glass-panel glass-panel-hover p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
          <span>Heading / Attitude</span>
          <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Compass className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-amber-300 tabular-nums">
            {Math.round(telemetry.heading)}°
          </span>
          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
            P {(telemetry.pitch * RAD_TO_DEG).toFixed(0)}° / R{" "}
            {(telemetry.roll * RAD_TO_DEG).toFixed(0)}°
          </span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between">
          <ArmedBadge />
        </div>
      </div>
    </div>
  );
}

export const TelemetryPanel = React.memo(TelemetryPanelImpl);

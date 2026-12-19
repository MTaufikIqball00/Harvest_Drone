"use client";

/**
 * components/SystemStatus.tsx
 * =============================================================================
 * Panel kesehatan subsistem: ROSBridge, FastAPI AI, NodeODM Photogrammetry,
 * Dashboard Bridge, Autopilot (PX4/ArduPilot/DJI), dan PostgreSQL/Supabase.
 */

import React, { useCallback, useEffect, useState } from "react";
import { useVehicleState } from "@/lib/useRos";
import {
  Server,
  Wifi,
  Database,
  Cpu,
  Activity,
  CheckCircle2,
  XCircle,
  Layers,
  RefreshCw,
} from "lucide-react";

interface StatusState {
  rosbridge: boolean;
  fastapi: boolean;
  nodeodm: boolean;
  postgres: boolean;
}

export function SystemStatus({ rosConnected }: { rosConnected: boolean }) {
  const [status, setStatus] = useState<StatusState>({
    rosbridge: rosConnected,
    fastapi: false,
    nodeodm: false,
    postgres: false,
  });
  const [probing, setProbing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string>("—");

  const vehicle = useVehicleState();
  const autopilotLive = rosConnected && vehicle.flightMode !== "UNKNOWN";

  useEffect(() => {
    setStatus((prev) => ({ ...prev, rosbridge: rosConnected }));
  }, [rosConnected]);

  const probeAll = useCallback(async (signal?: AbortSignal) => {
    setProbing(true);
    try {
      const [fastapi, nodeodm, postgres] = await Promise.all([
        fetch("/api/ai/health", { signal })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => data?.status === "ok")
          .catch(() => false),
        fetch("/api/ai/nodeodm/status", { signal })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => Boolean(data?.ok))
          .catch(() => false),
        fetch("/api/missions", { signal })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => Boolean(data?.success))
          .catch(() => false),
      ]);
      if (signal?.aborted) return;
      setStatus((prev) => ({ ...prev, fastapi, nodeodm, postgres }));
      setLastChecked(new Date().toLocaleTimeString("id-ID"));
    } finally {
      if (!signal?.aborted) setProbing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    probeAll(controller.signal);
    const interval = setInterval(() => probeAll(controller.signal), 15_000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, [probeAll]);

  const items = [
    {
      name: "ROSBridge WebSocket",
      icon: Wifi,
      active: status.rosbridge,
      port: "9090",
      desc: "ROS 2 Topic & Service Gateway",
    },
    {
      name: "Dashboard Bridge Node",
      icon: Cpu,
      active: status.rosbridge,
      port: "DDS",
      desc: "Telemetry 20Hz & Command Services",
    },
    {
      name: "Autopilot / Flight Stack",
      icon: Activity,
      active: autopilotLive,
      port: "14551 / 8888",
      desc: `Flight mode: ${vehicle.flightMode}`,
    },
    {
      name: "FastAPI AI Engine",
      icon: Server,
      active: status.fastapi,
      port: "8000",
      desc: "Rice Harvest & Geospatial REST API",
    },
    {
      name: "NodeODM Photogrammetry",
      icon: Layers,
      active: status.nodeodm,
      port: "3001",
      desc: "Orthophoto Stitching Worker",
    },
    {
      name: "PostgreSQL / Supabase",
      icon: Database,
      active: status.postgres,
      port: "5432",
      desc: "Unified Mission & Telemetry Store",
    },
  ];

  const onlineCount = items.filter((i) => i.active).length;

  return (
    <div className="glass-panel p-6 rounded-xl flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="font-semibold text-slate-100">
              Dual Bridge &amp; Subsystem Health Indicator
            </h3>
            <p className="text-[11px] text-slate-400">
              {onlineCount}/{items.length} subsistem aktif • Terakhir diperiksa:{" "}
              <span className="font-mono text-slate-300">{lastChecked}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            ROS 2 Jazzy • WSL2
          </span>
          <button
            type="button"
            onClick={() => probeAll()}
            disabled={probing}
            className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${probing ? "animate-spin" : ""}`} /> Cek Ulang
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.name}
              className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                item.active
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                  : "bg-slate-950/60 border-slate-800 text-slate-400"
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`p-2 rounded-lg border ${
                    item.active
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                      : "bg-slate-900 border-slate-800 text-slate-500"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                {item.active ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400/80" />
                )}
              </div>

              <div className="mt-3.5">
                <div className="font-bold text-xs text-slate-100">{item.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-700/40 flex justify-between text-[10px] font-mono">
                <span className="text-slate-400">Port {item.port}</span>
                <span className={item.active ? "text-emerald-400 font-bold" : "text-red-400"}>
                  {item.active ? "ONLINE" : "STANDBY"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

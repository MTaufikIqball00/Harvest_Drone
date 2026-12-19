"use client";

/**
 * components/MissionHistory.tsx
 * =============================================================================
 * Panel Mission Logs & Analytics berbasis PostgreSQL / Supabase.
 * Fitur: KPI summary cards, filter status & pencarian, durasi misi, dan export CSV.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Database,
  RefreshCw,
  Search,
  Download,
  CheckCircle2,
  Clock,
  Navigation,
  Activity,
} from "lucide-react";

function statusBadgeStyle(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "completed":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
    case "in_progress":
    case "running":
    case "processing":
      return "bg-cyan-500/15 text-cyan-300 border-cyan-500/40";
    case "failed":
    case "aborted":
      return "bg-red-500/15 text-red-300 border-red-500/40";
    default:
      return "bg-amber-500/15 text-amber-300 border-amber-500/40";
  }
}

function formatDuration(sec?: number | null): string {
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 0) return "—";
  if (sec < 60) return `${Math.round(sec)}d`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${s}d`;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function MissionHistory() {
  const [data, setData] = useState<{ missions: any[]; telemetryLogs: any[]; harvestJobs: any[] }>({
    missions: [],
    telemetryLogs: [],
    harvestJobs: [],
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"missions" | "telemetry" | "harvest">("missions");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchHistory = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/missions", { signal: controller.signal });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Query database gagal.");
      setData({
        missions: json.missions || [],
        telemetryLogs: json.telemetryLogs || [],
        harvestJobs: json.harvestJobs || [],
      });
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      console.error("Gagal memuat riwayat misi:", e);
      setErrorMsg(e?.message || "Tidak bisa terhubung ke database PostgreSQL.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    return () => abortRef.current?.abort();
  }, [fetchHistory]);

  // KPI Metrics
  const kpi = useMemo(() => {
    const totalMissions = data.missions.length;
    const completed = data.missions.filter((m) => m.status === "completed").length;
    const distances = data.missions
      .map((m) => m.goal_distance_m)
      .filter((d): d is number => typeof d === "number" && Number.isFinite(d));
    const avgDist =
      distances.length > 0 ? distances.reduce((a, b) => a + b, 0) / distances.length : 0;
    return {
      totalMissions,
      completed,
      completionRate: totalMissions > 0 ? Math.round((completed / totalMissions) * 100) : 0,
      avgDist,
      totalTelemetry: data.telemetryLogs.length,
    };
  }, [data.missions, data.telemetryLogs.length]);

  const q = searchQuery.trim().toLowerCase();

  const filteredMissions = useMemo(() => {
    return data.missions.filter((m) => {
      if (statusFilter !== "all" && (m.status || "").toLowerCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        String(m.id).includes(q) ||
        String(m.drone_name || "").toLowerCase().includes(q) ||
        String(m.flight_mode || "").toLowerCase().includes(q) ||
        String(m.status || "").toLowerCase().includes(q)
      );
    });
  }, [data.missions, statusFilter, q]);

  const filteredTelemetry = useMemo(() => {
    if (!q) return data.telemetryLogs;
    return data.telemetryLogs.filter(
      (t) =>
        String(t.flight_mode || "").toLowerCase().includes(q) ||
        String(t.nav_state || "").toLowerCase().includes(q)
    );
  }, [data.telemetryLogs, q]);

  const filteredHarvest = useMemo(() => {
    return data.harvestJobs.filter((j) => {
      if (statusFilter !== "all" && (j.status || "").toLowerCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        String(j.id || "").toLowerCase().includes(q) ||
        String(j.job_name || "").toLowerCase().includes(q) ||
        String(j.status || "").toLowerCase().includes(q)
      );
    });
  }, [data.harvestJobs, statusFilter, q]);

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    if (activeTab === "missions") {
      downloadCsv(
        `missions-${stamp}.csv`,
        ["ID", "Drone", "Mode", "Goal_Distance_m", "Source", "Duration_sec", "Status", "Start_Time"],
        filteredMissions.map((m) => [
          m.id,
          m.drone_name || "X500 SITL",
          m.flight_mode,
          m.goal_distance_m ?? "",
          m.goal_distance_source ?? "",
          m.total_duration_sec ?? "",
          m.status,
          m.start_time,
        ])
      );
    } else if (activeTab === "telemetry") {
      downloadCsv(
        `telemetry-${stamp}.csv`,
        ["Recorded_At", "X", "Y", "Z", "Lat", "Lon", "Speed_mps", "Mode"],
        filteredTelemetry.map((t) => [
          t.recorded_at,
          t.x,
          t.y,
          t.z,
          t.latitude,
          t.longitude,
          t.speed_mps,
          t.flight_mode,
        ])
      );
    } else {
      downloadCsv(
        `harvest-jobs-${stamp}.csv`,
        ["Job_ID", "Status", "Total_Area_m2", "Estimated_Yield_Tons", "Created_At"],
        filteredHarvest.map((j) => [
          j.id,
          j.status,
          j.total_area_m2,
          j.estimated_yield_tons,
          j.created_at,
        ])
      );
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-panel p-4 rounded-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Misi</span>
            <Navigation className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-slate-100 tabular-nums">
            {kpi.totalMissions}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">50 misi terbaru</div>
        </div>

        <div className="glass-panel p-4 rounded-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Misi Selesai</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono text-emerald-300 tabular-nums">
              {kpi.completed}
            </span>
            <span className="text-xs font-mono text-slate-400">({kpi.completionRate}%)</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Rasio keberhasilan</div>
        </div>

        <div className="glass-panel p-4 rounded-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Rata-rata Jarak</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-amber-300 tabular-nums">
            {kpi.avgDist.toFixed(1)} <span className="text-xs text-slate-400 font-normal">m</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Jarak ke target goal</div>
        </div>

        <div className="glass-panel p-4 rounded-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Log Telemetri</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono text-cyan-300 tabular-nums">
            {kpi.totalTelemetry}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Record terakhir di DB</div>
        </div>
      </div>

      {/* Main Table Panel */}
      <div className="glass-panel p-6 rounded-xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-semibold text-slate-100">
                PostgreSQL / Supabase Mission &amp; Telemetry Logs
              </h3>
              <p className="text-[11px] text-slate-400">
                Riwayat penerbangan, log telemetri sensor, dan job klasifikasi AI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 transition text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={fetchHistory}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 transition text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Sub Tabs + Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex gap-4 text-xs font-semibold text-slate-400">
            <button
              type="button"
              onClick={() => {
                setActiveTab("missions");
                setStatusFilter("all");
              }}
              className={`pb-1.5 transition-all ${
                activeTab === "missions"
                  ? "text-cyan-400 border-b-2 border-cyan-400"
                  : "hover:text-slate-200"
              }`}
            >
              Flight Missions ({data.missions.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("telemetry");
                setStatusFilter("all");
              }}
              className={`pb-1.5 transition-all ${
                activeTab === "telemetry"
                  ? "text-cyan-400 border-b-2 border-cyan-400"
                  : "hover:text-slate-200"
              }`}
            >
              Telemetry Records ({data.telemetryLogs.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("harvest");
                setStatusFilter("all");
              }}
              className={`pb-1.5 transition-all ${
                activeTab === "harvest"
                  ? "text-cyan-400 border-b-2 border-cyan-400"
                  : "hover:text-slate-200"
              }`}
            >
              AI Jobs ({data.harvestJobs.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari drone, mode, ID..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-cyan-500/60 w-44 sm:w-52"
              />
            </div>

            {activeTab !== "telemetry" && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status"
                className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-200 outline-none focus:border-cyan-500/60"
              >
                <option value="all">Semua Status</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="failed">Failed</option>
                <option value="aborted">Aborted</option>
              </select>
            )}
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto max-h-96">
          {activeTab === "missions" && (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 uppercase text-[10px] text-slate-400 border-b border-slate-800 sticky top-0">
                <tr>
                  <th className="p-2.5">ID</th>
                  <th className="p-2.5">Drone</th>
                  <th className="p-2.5">Mode</th>
                  <th className="p-2.5">Jarak Goal</th>
                  <th className="p-2.5">Durasi</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Start Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredMissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      Tidak ada misi yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredMissions.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-800/35 transition">
                      <td className="p-2.5 font-mono text-slate-400">#{m.id}</td>
                      <td className="p-2.5 font-medium text-slate-200">
                        {m.drone_name || "X500 SITL"}
                      </td>
                      <td className="p-2.5 uppercase font-mono font-semibold text-cyan-300">
                        {m.flight_mode}
                      </td>
                      <td className="p-2.5 font-mono text-amber-300 tabular-nums">
                        {typeof m.goal_distance_m === "number"
                          ? `${m.goal_distance_m.toFixed(1)} m`
                          : "—"}
                        {m.goal_distance_source && (
                          <span className="ml-1.5 text-[10px] text-slate-500 uppercase">
                            {m.goal_distance_source}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 font-mono text-slate-300 tabular-nums">
                        {formatDuration(m.total_duration_sec)}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadgeStyle(
                            m.status
                          )}`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-slate-400">
                        {new Date(m.start_time).toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "telemetry" && (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 uppercase text-[10px] text-slate-400 border-b border-slate-800 sticky top-0">
                <tr>
                  <th className="p-2.5">Recorded At</th>
                  <th className="p-2.5">X, Y, Z (m)</th>
                  <th className="p-2.5">Lat / Lon</th>
                  <th className="p-2.5">Speed (m/s)</th>
                  <th className="p-2.5">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredTelemetry.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      Belum ada log telemetri di database.
                    </td>
                  </tr>
                ) : (
                  filteredTelemetry.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/35 transition">
                      <td className="p-2.5 font-mono text-slate-400">
                        {new Date(t.recorded_at).toLocaleTimeString("id-ID")}
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">
                        {t.x?.toFixed(1) ?? "0.0"}, {t.y?.toFixed(1) ?? "0.0"},{" "}
                        {t.z?.toFixed(1) ?? "0.0"}
                      </td>
                      <td className="p-2.5 font-mono text-slate-400 tabular-nums">
                        {typeof t.latitude === "number" && typeof t.longitude === "number"
                          ? `${t.latitude.toFixed(5)}, ${t.longitude.toFixed(5)}`
                          : "—"}
                      </td>
                      <td className="p-2.5 font-mono text-emerald-300 tabular-nums">
                        {t.speed_mps?.toFixed(1) || "0.0"}
                      </td>
                      <td className="p-2.5 uppercase font-mono">{t.flight_mode || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "harvest" && (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 uppercase text-[10px] text-slate-400 border-b border-slate-800 sticky top-0">
                <tr>
                  <th className="p-2.5">Job ID</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Total Area (m²)</th>
                  <th className="p-2.5">Est. Yield (Ton)</th>
                  <th className="p-2.5">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredHarvest.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      Belum ada job klasifikasi AI tercatat.
                    </td>
                  </tr>
                ) : (
                  filteredHarvest.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-800/35 transition">
                      <td className="p-2.5 font-mono text-slate-200">{j.id.slice(0, 12)}…</td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadgeStyle(
                            j.status
                          )}`}
                        >
                          {j.status}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono tabular-nums">{j.total_area_m2 || 0}</td>
                      <td className="p-2.5 font-mono text-cyan-300 tabular-nums">
                        {j.estimated_yield_tons || 0}
                      </td>
                      <td className="p-2.5 font-mono text-slate-400">
                        {new Date(j.created_at).toLocaleDateString("id-ID")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

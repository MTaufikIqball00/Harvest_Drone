"use client";

/**
 * app/page.tsx
 * =============================================================================
 * Shell dashboard Modern Tactical GCS.
 *
 * Arsitektur performa: halaman ini TIDAK menyimpan telemetry 20Hz. Komponen HUD
 * (TelemetryPanel, TelemetryAlertBanner, PreFlightChecklist) berlangganan store
 * secara langsung agar render frekuensi tinggi terisolasi dan UI tetap 60fps.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRos, useVehicleState } from "@/lib/useRos";
import type { Waypoint } from "@/lib/telemetryStore";
import { completeMissionGoal, recordMissionGoal } from "@/lib/missionLog";
import type { ClassificationResult } from "@/lib/api";
import { TelemetryPanel } from "@/components/TelemetryPanel";
import { TelemetryAlertBanner } from "@/components/TelemetryAlertBanner";
import { PreFlightChecklist } from "@/components/PreFlightChecklist";
import { DroneController } from "@/components/DroneController";
import { InteractiveMap } from "@/components/InteractiveMap";
import { GazeboMapView } from "@/components/GazeboMapView";
import { ObstacleAvoidanceBar } from "@/components/ObstacleAvoidanceBar";
import { HarvestUploader } from "@/components/HarvestUploader";
import { ClassificationResults } from "@/components/ClassificationResults";
import { HarvestHistory } from "@/components/HarvestHistory";
import { MissionHistory } from "@/components/MissionHistory";
import { SystemStatus } from "@/components/SystemStatus";
import { SessionBadge } from "@/components/SessionBadge";
import {
  LayoutDashboard,
  MapPin,
  Sparkles,
  Database,
  Activity,
  ShieldCheck,
  Radio,
  Cpu,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Keyboard,
} from "lucide-react";

type TabId = "overview" | "map" | "harvest" | "history" | "system";

const TABS: { id: TabId; label: string; shortLabel: string; Icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview & Control", shortLabel: "Overview", Icon: LayoutDashboard },
  { id: "map", label: "Peta Leaflet & GIS", shortLabel: "Peta GIS", Icon: MapPin },
  { id: "harvest", label: "Klasifikasi Panen AI", shortLabel: "Panen AI", Icon: Sparkles },
  { id: "history", label: "Mission Logs & DB", shortLabel: "Logs DB", Icon: Database },
  { id: "system", label: "Dual Bridge Health", shortLabel: "System", Icon: Activity },
];

const GazeboMapSection = React.memo(function GazeboMapSection({
  waypoints,
  connected,
  onSetTargetWaypoint,
  onSendGoal,
  onClearWaypoints,
}: {
  waypoints: Waypoint[];
  connected: boolean;
  onSetTargetWaypoint: (wp: Waypoint | null) => void;
  onSendGoal: (wp: Waypoint) => void;
  onClearWaypoints: () => void;
}) {
  const { advancedFeaturesSupported } = useVehicleState();
  if (!advancedFeaturesSupported) return null;

  return (
    <div>
      <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-2">
        <Cpu className="w-4 h-4 text-emerald-400" /> 1. Peta Simulasi Gazebo
      </h2>
      <GazeboMapView
        waypoints={waypoints}
        connected={connected}
        onSetTargetWaypoint={onSetTargetWaypoint}
        onSendGoal={onSendGoal}
        onClearWaypoints={onClearWaypoints}
      />
      <div className="mt-3">
        <ObstacleAvoidanceBar />
      </div>
    </div>
  );
});

const PHASE_LABEL: Record<string, string> = {
  idle: "ROSBRIDGE IDLE",
  connecting: "CONNECTING...",
  connected: "ROSBRIDGE ONLINE",
  reconnecting: "RECONNECTING...",
  failed: "ROSBRIDGE OFFLINE",
};

export default function Home() {
  const {
    connected,
    phase,
    waypoints,
    arm,
    disarm,
    takeoff,
    land,
    rth,
    emergencyStop,
    forceArmTakeoff,
    startAutoSurvey,
    sendVelocity,
    setGoal,
    setTargetLocal,
    clearWaypoints,
    sendWaypoints,
    vehicle,
  } = useRos();

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [classificationResult, setClassificationResult] = useState<ClassificationResult | null>(
    null
  );
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // Keyboard shortcuts untuk navigasi cepat GCS (aman dari WASD kontrol drone).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Escape") {
        setShortcutsOpen(false);
        setMobileMenuOpen(false);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === "[") {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
        return;
      }
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < TABS.length) {
        setActiveTab(TABS[idx].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handlePlaceTarget = useCallback(
    (wp: Waypoint | null) => {
      if (wp) setTargetLocal(wp);
      else clearWaypoints();
    },
    [setTargetLocal, clearWaypoints]
  );

  const handleSendGoal = useCallback(
    (wp: Waypoint) => {
      const ok = setGoal(wp);
      if (ok) recordMissionGoal(wp);
      return ok;
    },
    [setGoal]
  );

  const handleSendMapGoal = useCallback(
    (wp: Waypoint) => {
      const seq = sendWaypoints([wp]);
      if (seq) recordMissionGoal(wp, seq);
      return seq;
    },
    [sendWaypoints]
  );

  useEffect(() => {
    if (vehicle.completedSeq > 0) completeMissionGoal(vehicle.completedSeq);
  }, [vehicle.completedSeq]);

  const handleClassificationDone = useCallback((res: ClassificationResult) => {
    setClassificationResult(res);
    setHistoryRefreshKey((k) => k + 1);
  }, []);

  const handleSelectHistoryResult = useCallback((res: ClassificationResult) => {
    setClassificationResult(res);
  }, []);

  const handleOpenMapTab = useCallback(() => {
    setActiveTab("map");
  }, []);

  const handleSelectTab = useCallback((id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  }, []);

  const visualizationUrl = classificationResult?.visualization_url;
  const statusLabel = PHASE_LABEL[phase] ?? PHASE_LABEL.failed;

  const sidebarItems = useMemo(
    () =>
      TABS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectTab(id)}
            title={sidebarCollapsed ? label : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              sidebarCollapsed ? "justify-center" : ""
            } ${
              isActive
                ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shadow-md shadow-emerald-950/30"
                : "text-slate-400 border border-transparent hover:text-slate-100 hover:bg-slate-800/60"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">{label}</span>}
          </button>
        );
      }),
    [activeTab, sidebarCollapsed, handleSelectTab]
  );

  return (
    <div className="min-h-screen bg-[#070b14] bg-tactical-grid text-slate-100 flex flex-col">
      {/* Top Tactical Header */}
      <header className="glass-panel border-b border-slate-800/80 sticky top-0 z-[1100] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu navigasi"
            className="md:hidden p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Desktop sidebar collapse toggle */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="hidden md:flex p-2 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-100 transition"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 shrink-0">
            <Radio className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>

          <div className="min-w-0">
            <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-white flex items-center gap-2 truncate">
              HARVEST DRONE GCS
              <span className="hidden sm:inline-block text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/35 text-cyan-300">
                v2 • ROS 2 + AI
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 hidden sm:block truncate">
              Autonomous Drone Telemetry &amp; Rice Harvest Classification Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Pintasan Keyboard (?)"
            aria-label="Pintasan Keyboard"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full glass-panel border border-slate-700/80 text-slate-400 hover:text-slate-100 hover:border-slate-500 transition"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <kbd className="font-mono text-[10px] text-slate-300">?</kbd>
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel border border-slate-700/80">
            <span
              className={`w-2 h-2 rounded-full ${
                connected
                  ? "bg-emerald-400 shadow-[0_0_8px_#10b981]"
                  : phase === "reconnecting" || phase === "connecting"
                    ? "bg-amber-400 animate-pulse"
                    : "bg-red-500"
              }`}
            />
            <span className="font-mono text-[11px] font-semibold text-slate-200 hidden sm:inline">
              {statusLabel}
            </span>
          </div>

          <SessionBadge />
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden glass-panel border-b border-slate-800 px-4 py-3 flex flex-col gap-1.5 z-[1050]">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === id
                  ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300"
                  : "text-slate-300 hover:bg-slate-800/60"
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`${
            sidebarCollapsed ? "w-[4.5rem]" : "w-64"
          } glass-panel border-r border-slate-800/80 p-3.5 flex-col justify-between hidden md:flex transition-all duration-200 shrink-0`}
        >
          <nav className="flex flex-col gap-1.5">
            {!sidebarCollapsed && (
              <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-3 mb-1">
                Navigasi GCS
              </div>
            )}
            {sidebarItems}
          </nav>

          {!sidebarCollapsed ? (
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 text-[10px] font-mono text-slate-400 flex flex-col gap-1">
              <div className="font-sans font-semibold text-slate-200 flex items-center gap-1.5 mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Stack Runtime
              </div>
              <div>ROS 2 Jazzy • PX4 / ArduPilot / DJI</div>
              <div>FastAPI AI • PostgreSQL</div>
            </div>
          ) : (
            <div
              className="flex justify-center p-2 rounded-xl bg-slate-950/70 border border-slate-800"
              title="ROS 2 Jazzy • FastAPI AI • PostgreSQL"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto flex flex-col gap-5">
          {/* Realtime Safety Alerts (terisolasi dari render page.tsx) */}
          <TelemetryAlertBanner connected={connected} />

          {/* HUD Telemetry Strip (satu-satunya komponen yang render 20Hz) */}
          <TelemetryPanel />

          {activeTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 flex flex-col gap-6">
                <GazeboMapSection
                  waypoints={waypoints}
                  connected={connected}
                  onSetTargetWaypoint={handlePlaceTarget}
                  onSendGoal={handleSendGoal}
                  onClearWaypoints={clearWaypoints}
                />

                <div>
                  <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-cyan-400" /> 2. Peta Asli (Satellite &amp; GIS)
                  </h2>
                  <InteractiveMap
                    waypoints={waypoints}
                    connected={connected}
                    classificationUrl={visualizationUrl}
                    onSetTargetWaypoint={handlePlaceTarget}
                    onSendGoal={handleSendMapGoal}
                    onClearWaypoints={clearWaypoints}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-5">
                <PreFlightChecklist connected={connected} />

                <DroneController
                  waypoints={waypoints}
                  connected={connected}
                  onArm={arm}
                  onDisarm={disarm}
                  onTakeoff={takeoff}
                  onLand={land}
                  onRth={rth}
                  onForceArmTakeoff={forceArmTakeoff}
                  onStartAutoSurvey={startAutoSurvey}
                  onEmergencyStop={emergencyStop}
                  onSendVelocity={sendVelocity}
                  onSendWaypoints={sendWaypoints}
                  onClearWaypoints={clearWaypoints}
                />
              </div>
            </div>
          )}

          {activeTab === "map" && (
            <InteractiveMap classificationUrl={visualizationUrl} hideTargetOverlay />
          )}

          {activeTab === "harvest" && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <HarvestUploader onClassificationDone={handleClassificationDone} />
                <ClassificationResults
                  result={classificationResult}
                  onOpenMap={handleOpenMapTab}
                />
              </div>
              <HarvestHistory
                onSelectResult={handleSelectHistoryResult}
                refreshTrigger={historyRefreshKey}
              />
            </div>
          )}

          {activeTab === "history" && <MissionHistory />}

          {activeTab === "system" && <SystemStatus rosConnected={connected} />}
        </main>
      </div>

      {/* Keyboard Shortcuts Help Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[2000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="glass-panel rounded-2xl p-5 w-full max-w-md flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Keyboard className="w-4 h-4 text-emerald-400" />
                Pintasan Keyboard GCS
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Tutup bantuan pintasan"
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Navigasi Dashboard
              </div>
              {[
                { key: "1 – 5", desc: "Pindah cepat antar tab (Overview, Peta, AI, Logs, System)" },
                { key: "[", desc: "Ciutkan / perluas sidebar navigasi" },
                { key: "?", desc: "Buka / tutup jendela bantuan pintasan ini" },
                { key: "Esc", desc: "Tutup modal atau menu mobile" },
              ].map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between py-1.5 border-b border-slate-800/60"
                >
                  <span className="text-slate-300">{s.desc}</span>
                  <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300">
                    {s.key}
                  </kbd>
                </div>
              ))}

              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mt-2">
                Kendali Manual Drone (Saat Aktif)
              </div>
              {[
                { key: "W / S / A / D", desc: "Maju / Mundur / Geser Kiri / Geser Kanan" },
                { key: "R / F", desc: "Naik (Altitude +) / Turun (Altitude -)" },
                { key: "Q / E", desc: "Putar Yaw Kiri / Kanan" },
              ].map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between py-1.5 border-b border-slate-800/60 last:border-b-0"
                >
                  <span className="text-slate-300">{s.desc}</span>
                  <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

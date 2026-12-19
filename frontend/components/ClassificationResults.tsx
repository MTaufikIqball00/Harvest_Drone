"use client";

/**
 * components/ClassificationResults.tsx
 * =============================================================================
 * Panel hasil klasifikasi AI dengan fitur export laporan (JSON & CSV),
 * preview visualisasi citra, dan tombol langsung buka di Peta GIS.
 */

import React, { useState } from "react";
import type { ClassificationResult } from "@/lib/api";
import {
  CheckCircle2,
  AlertCircle,
  PieChart,
  BarChart3,
  Sprout,
  Scale,
  Info,
  Download,
  FileSpreadsheet,
  MapPin,
  Maximize2,
  X,
} from "lucide-react";

interface Props {
  result: ClassificationResult | null;
  onOpenMap?: () => void;
}

const nf = new Intl.NumberFormat("id-ID");

function formatArea(area: number | null | undefined, pixels?: number): string {
  if (typeof area === "number" && Number.isFinite(area)) return `${nf.format(Math.round(area))} m²`;
  if (typeof pixels === "number") return `${nf.format(pixels)} px`;
  return "—";
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ClassificationResults({ result, onOpenMap }: Props) {
  const [previewOpen, setPreviewOpen] = useState(false);

  if (!result) {
    return (
      <div className="glass-panel p-8 rounded-xl border flex flex-col items-center justify-center text-slate-400 min-h-[18rem] text-sm text-center">
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 mb-3">
          <PieChart className="w-9 h-9 text-slate-500 stroke-1.5" />
        </div>
        <p className="font-semibold text-slate-300">Belum ada hasil klasifikasi aktif</p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs">
          Unggah citra udara drone di sebelah kiri atau pilih arsip dari panel Riwayat Analisis di
          bawah.
        </p>
      </div>
    );
  }

  const isSiap = result.verdict === "SIAP PANEN";
  const summary = result.summary;
  const classes = result.classes ?? [];
  const areaAvailable = Boolean(summary?.total_area_m2);
  const readyPct = summary?.harvest_ready_percentage ?? result.yellow_pct_of_rice ?? 0;

  const handleExportJson = () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    triggerDownload(
      JSON.stringify(result, null, 2),
      `harvest-classification-${stamp}.json`,
      "application/json;charset=utf-8"
    );
  };

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const headers = ["Kelas", "Piksel", "Luas_m2", "Persentase"];
    const rows = classes.map((c) => [
      `"${c.name.replace(/"/g, '""')}"`,
      c.pixels,
      c.area_m2 ?? "",
      c.percentage.toFixed(2),
    ]);
    const meta = [
      `"Verdict","${result.verdict}"`,
      `"Siap_Panen_Persen","${readyPct.toFixed(2)}"`,
      `"Luas_Total_m2","${summary?.total_area_m2 ?? ""}"`,
      `"Estimasi_Hasil_Ton_GKP","${summary?.estimated_yield_tons ?? ""}"`,
      "",
      headers.join(","),
      ...rows.map((r) => r.join(",")),
    ].join("\n");

    triggerDownload(meta, `harvest-classification-${stamp}.csv`, "text/csv;charset=utf-8");
  };

  return (
    <div className="glass-panel p-6 rounded-xl flex flex-col gap-4">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Laporan Klasifikasi AI
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {result.visualization_url && onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-semibold flex items-center gap-1.5 transition"
            >
              <MapPin className="w-3.5 h-3.5" /> Lihat di Peta GIS
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" /> JSON
          </button>
        </div>
      </div>

      {/* Verdict Banner */}
      <div
        className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
          isSiap
            ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
            : "bg-emerald-500/10 border-emerald-500/40 text-emerald-300"
        }`}
      >
        <div className="flex items-center gap-3">
          {isSiap ? (
            <CheckCircle2 className="w-7 h-7 text-amber-400 shrink-0" />
          ) : (
            <AlertCircle className="w-7 h-7 text-emerald-400 shrink-0" />
          )}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
              Keputusan AI Panen Padi
            </div>
            <div className="text-xl font-extrabold tracking-tight">{result.verdict}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {readyPct.toFixed(1)}%
          </div>
          <div className="text-[10px] opacity-75">Padi matang dari total padi</div>
        </div>
      </div>

      {!areaAvailable && (
        <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
          <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-cyan-400" />
          <span>
            Luas dalam m² tidak dapat dihitung karena CRS orthophoto tidak terproyeksi. Nilai
            ditampilkan dalam jumlah piksel.
          </span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
          <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
            <Sprout className="w-3.5 h-3.5 text-emerald-400" /> Luas Total Valid
          </div>
          <div className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
            {formatArea(summary?.total_area_m2, result.n_pixels_valid)}
          </div>
          {areaAvailable && summary?.total_area_m2 && (
            <div className="text-[10px] text-slate-500 font-mono">
              {(summary.total_area_m2 / 10000).toFixed(2)} Hektar
            </div>
          )}
        </div>

        <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
          <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Luas Siap Panen
          </div>
          <div className="text-lg font-bold font-mono text-amber-300 mt-1 tabular-nums">
            {formatArea(summary?.harvest_ready_m2, result.n_pixels_yellow)}
          </div>
          <div className="text-[10px] text-slate-500 font-mono tabular-nums">
            {readyPct.toFixed(1)}% dari area padi
          </div>
        </div>

        <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
          <div className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-cyan-400" /> Estimasi Hasil
          </div>
          <div className="text-lg font-bold font-mono text-cyan-300 mt-1 tabular-nums">
            {typeof summary?.estimated_yield_tons === "number"
              ? `${summary.estimated_yield_tons.toFixed(1)} `
              : "— "}
            <span className="text-xs text-slate-400 font-sans font-normal">Ton GKP</span>
          </div>
          <div className="text-[10px] text-slate-500">Asumsi 6 ton/ha</div>
        </div>
      </div>

      {/* Visualization Preview Thumbnail */}
      {result.visualization_url && (
        <div className="relative group rounded-xl overflow-hidden border border-slate-800 bg-slate-950/70">
          <img
            src={result.visualization_url}
            alt="Overlay Klasifikasi Kesiapan Panen Padi"
            className="w-full max-h-48 object-contain bg-slate-950"
          />
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md transition"
          >
            <Maximize2 className="w-3.5 h-3.5 text-cyan-400" /> Perbesar Citra
          </button>
        </div>
      )}

      {/* Class Breakdown Bars */}
      {classes.length > 0 && (
        <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
          <div className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-emerald-400" /> Distribusi Kematangan &amp; Tutupan
            Lahan
          </div>

          <div className="flex flex-col gap-2.5 mt-1">
            {classes.map((cls, idx) => {
              const pct = Number.isFinite(cls.percentage) ? cls.percentage : 0;
              return (
                <div key={`${cls.name}-${idx}`} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm inline-block"
                        style={{ backgroundColor: cls.color || "#10b981" }}
                      />
                      {cls.name}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {formatArea(cls.area_m2, cls.pixels)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, pct))}%`,
                        backgroundColor: cls.color || "#10b981",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {typeof result.duration_seconds === "number" && (
        <div className="text-[10px] font-mono text-slate-500 text-right">
          Diproses dalam {result.duration_seconds.toFixed(1)} detik
        </div>
      )}

      {/* Lightbox Modal */}
      {previewOpen && result.visualization_url && (
        <div
          className="fixed inset-0 z-[2000] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full glass-panel rounded-2xl p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="text-xs font-bold text-slate-200">
                Visualisasi Klasifikasi — {result.verdict} ({readyPct.toFixed(1)}%)
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Tutup preview"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={result.visualization_url}
              alt="Visualisasi Klasifikasi Penuh"
              className="w-full max-h-[75vh] object-contain rounded-lg bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}

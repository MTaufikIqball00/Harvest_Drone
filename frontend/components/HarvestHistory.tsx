"use client";

/**
 * components/HarvestHistory.tsx
 * =============================================================================
 * Galeri riwayat hasil klasifikasi AI dari endpoint GET /api/ai/results.
 * Memungkinkan operator meninjau, memfilter, dan memuat ulang hasil analisis
 * terdahulu beserta overlay petanya tanpa harus mengulang proses stitching.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type ClassificationResult, type ResultSummaryItem } from "@/lib/api";
import {
  History,
  RefreshCw,
  CheckCircle2,
  Sprout,
  Loader2,
  Eye,
  Filter,
  AlertTriangle,
} from "lucide-react";

interface Props {
  onSelectResult: (result: ClassificationResult) => void;
  refreshTrigger?: number;
}

function formatTimestamp(ts?: string | null): string {
  if (!ts) return "—";
  // Format backend umumnya YYYYMMDD_HHMMSS
  const match = ts.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (match) {
    const [, y, m, d, hh, mm] = match;
    return `${d}/${m}/${y} ${hh}:${mm}`;
  }
  return ts;
}

export function HarvestHistory({ onSelectResult, refreshTrigger = 0 }: Props) {
  const [items, setItems] = useState<ResultSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingFile, setLoadingFile] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "siap" | "belum">("all");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadList = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await api.listResults(controller.signal);
      setItems(data.results || []);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "Gagal memuat riwayat klasifikasi dari FastAPI.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
    return () => abortRef.current?.abort();
  }, [loadList, refreshTrigger]);

  const handleLoadDetail = async (item: ResultSummaryItem) => {
    setLoadingFile(item.filename);
    setError(null);
    try {
      const detail = await api.getResultDetail(item.filename);
      setSelectedFile(item.filename);
      onSelectResult(detail);
    } catch (e: any) {
      setError(e?.message || `Gagal memuat detail ${item.filename}`);
    } finally {
      setLoadingFile(null);
    }
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === "siap") return item.verdict === "SIAP PANEN";
      if (filter === "belum") return item.verdict !== "SIAP PANEN";
      return true;
    });
  }, [items, filter]);

  return (
    <div className="glass-panel p-5 rounded-xl flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-400" />
          <div>
            <h3 className="font-semibold text-sm text-slate-100">
              Riwayat Analisis Kesiapan Panen ({items.length})
            </h3>
            <p className="text-[11px] text-slate-400">
              Klik salah satu hasil untuk memuat ulang statistik &amp; overlay peta GIS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-slate-950/70 border border-slate-800 p-0.5 text-[11px]">
            <span className="px-2 text-slate-500 hidden sm:inline-flex items-center gap-1">
              <Filter className="w-3 h-3" />
            </span>
            {(
              [
                { id: "all", label: "Semua" },
                { id: "siap", label: "Siap Panen" },
                { id: "belum", label: "Belum" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  filter === opt.id
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadList}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
          Memuat riwayat dari FastAPI AI Engine...
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          Belum ada arsip hasil klasifikasi untuk filter ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
          {filtered.map((item) => {
            const isSiap = item.verdict === "SIAP PANEN";
            const isSelected = selectedFile === item.filename;
            const isLoadingThis = loadingFile === item.filename;
            const pct = typeof item.yellow_pct === "number" ? item.yellow_pct : 0;

            return (
              <button
                key={item.filename}
                type="button"
                onClick={() => handleLoadDetail(item)}
                disabled={Boolean(loadingFile)}
                className={`text-left p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                  isSelected
                    ? "bg-emerald-500/15 border-emerald-500/50 shadow-md shadow-emerald-950/30"
                    : "bg-slate-950/50 border-slate-800 hover:border-slate-600 hover:bg-slate-900/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isSiap
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                        : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    }`}
                  >
                    {isSiap ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Sprout className="w-3 h-3" />
                    )}
                    {item.verdict || "UNKNOWN"}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-200 tabular-nums">
                    {pct.toFixed(1)}%
                  </span>
                </div>

                <div className="text-[11px] font-mono text-slate-300 truncate" title={item.filename}>
                  {item.filename}
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
                  <span className="font-mono">{formatTimestamp(item.timestamp)}</span>
                  <span className="inline-flex items-center gap-1 text-cyan-400 font-semibold">
                    {isLoadingThis ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    {isSelected ? "Aktif" : "Muat"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

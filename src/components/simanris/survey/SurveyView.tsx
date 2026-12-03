"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardCheck, FileSpreadsheet, History, Loader2, ShieldCheck, User } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import type { SurveyCampaignDetail, SurveyCampaignSummary } from "../types";
import { SurveyFillForm } from "./SurveyFillForm";
import { SurveyHistoryPanel } from "./SurveyHistoryPanel";
import { SurveyManagePanel, SurveyStatusBadge } from "./SurveyManagePanel";
import { SurveyResponsesPanel } from "./SurveyResponsesPanel";
import { SurveyResultsPanel } from "./SurveyResultsPanel";

type TabKey = "isi" | "riwayat" | "hasil" | "respons" | "kelola";

/**
 * Menu Survei MR:
 * - Isi Survei       : semua pegawai (sekali per periode, anonim)
 * - Riwayat Isian    : semua pegawai — hanya jawaban milik sendiri (hanya-baca)
 * - Hasil & Analisis : Admin MR, PIC SIMANRIS, Pimpinan
 * - Daftar Respons   : Admin MR, PIC SIMANRIS, Pimpinan — nama selalu "Anonim #n"
 * - Kelola Kampanye  : Admin MR
 */
export function SurveyView() {
  const { can } = useSimanrisActor();
  const canResults = can("survey.results");
  const canManage = can("survey.manage");

  const [campaigns, setCampaigns] = useState<SurveyCampaignSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [identity, setIdentity] = useState<SurveyCampaignDetail["identity_config"] | null>(null);
  const [tab, setTab] = useState<TabKey>("isi");
  // Kampanye yang langsung dibuka di tab riwayat (dari tombol "Lihat Jawaban Saya").
  const [historyCampaignId, setHistoryCampaignId] = useState<number | null>(null);
  const [historyNonce, setHistoryNonce] = useState(0);

  const openHistory = useCallback((campaignId?: number) => {
    setHistoryCampaignId(campaignId ?? null);
    setHistoryNonce((n) => n + 1);
    setTab("riwayat");
  }, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCampaigns = useCallback(async () => {
    setError(null);
    try {
      const list = await simanrisApi.listSurveys();
      setCampaigns(list);
      setSelectedId((current) => {
        if (current && list.some((c) => c.id === current)) return current;
        const preferred = list.find((c) => c.status === "open") ?? list[0];
        return preferred?.id ?? null;
      });
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal memuat daftar survei."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const selected = useMemo(() => campaigns.find((c) => c.id === selectedId) ?? null, [campaigns, selectedId]);

  // Opsi filter fungsi/masa kerja untuk tab hasil & respons.
  useEffect(() => {
    if (!selectedId || !canResults) return;
    let active = true;
    simanrisApi
      .getSurvey(selectedId)
      .then((d) => active && setIdentity(d.identity_config))
      .catch(() => active && setIdentity(null));
    return () => {
      active = false;
    };
  }, [selectedId, canResults]);

  const tabs: { key: TabKey; label: string; icon: typeof ClipboardCheck; show: boolean }[] = [
    { key: "isi", label: "Isi Survei", icon: ClipboardCheck, show: true },
    { key: "riwayat", label: "Riwayat Isian Saya", icon: History, show: true },
    { key: "hasil", label: "Hasil & Analisis", icon: FileSpreadsheet, show: canResults },
    { key: "respons", label: "Daftar Respons (Anonim)", icon: User, show: canResults },
    { key: "kelola", label: "Kelola Kampanye", icon: ShieldCheck, show: canManage },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat survei...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="min-w-0">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Kampanye survei</label>
          {campaigns.length > 0 ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <select
                value={selectedId ?? ""}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="max-w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-[#005baa] focus:outline-none"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              {selected && <SurveyStatusBadge status={selected.status} />}
              {selected?.has_submitted ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Sudah mengisi</span>
              ) : (
                selected?.has_submitted_in_period && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Periode {selected.year} sudah diisi
                  </span>
                )
              )}
            </div>
          ) : (
            <p className="mt-1 text-sm text-slate-600">Belum ada kampanye survei yang dibuka.</p>
          )}
        </div>
        {selected && canResults && (
          <p className="text-xs text-slate-500">
            <span className="text-lg font-bold text-[#004281]">{selected.response_count}</span> responden
          </p>
        )}
      </div>

      <nav className="flex flex-wrap gap-1.5 border-b border-slate-200">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => (t.key === "riwayat" ? openHistory() : setTab(t.key))}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold ${
                tab === t.key ? "border-[#005baa] text-[#004281]" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
      </nav>

      {tab === "isi" &&
        (selected ? (
          <SurveyFillForm
            key={selected.id}
            campaignId={selected.id}
            onSubmitted={() => void loadCampaigns()}
            onViewHistory={openHistory}
          />
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">Belum ada survei untuk diisi.</p>
        ))}

      {tab === "riwayat" && (
        <SurveyHistoryPanel key={historyNonce} initialCampaignId={historyCampaignId} onGoFill={() => setTab("isi")} />
      )}

      {tab === "hasil" && canResults && selected && (
        <SurveyResultsPanel
          key={selected.id}
          campaign={selected}
          functionOptions={identity?.function_options ?? []}
          tenureOptions={identity?.tenure_options ?? []}
        />
      )}

      {tab === "respons" && canResults && selected && (
        <SurveyResponsesPanel
          key={selected.id}
          campaign={selected}
          functionOptions={identity?.function_options ?? []}
          tenureOptions={identity?.tenure_options ?? []}
        />
      )}

      {tab === "kelola" && canManage && <SurveyManagePanel campaigns={campaigns} onChanged={() => void loadCampaigns()} />}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, ClipboardCheck, Clock, Lock, X } from "lucide-react";
import { simanrisApi } from "../lib/simanrisApi";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import type { SurveyCampaignSummary } from "../types";

const SURVEY_PATH = "/simanris/survei";
const DISMISS_KEY_PREFIX = "simanris:survey-reminder:";

function wasDismissed(campaignId: number): boolean {
  try {
    return window.sessionStorage.getItem(`${DISMISS_KEY_PREFIX}${campaignId}`) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(campaignId: number): void {
  try {
    window.sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${campaignId}`, "1");
  } catch {
    // sessionStorage tidak tersedia (mode privat dsb.) — pop-up cukup ditutup untuk halaman ini.
  }
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Makassar" });
}

/**
 * Pop-up pengingat survei MR saat pegawai masuk ke SIMANRIS.
 * - Muncul bila ada survei terbuka yang BELUM diisi untuk periode tersebut.
 * - "Nanti saja" menutup pop-up sampai sesi browser berikutnya (sessionStorage).
 * - "Isi Survei Sekarang" mengarahkan ke menu Survei MR.
 * - Tidak muncul di halaman Survei MR itu sendiri.
 */
export function SurveyReminderModal() {
  const pathname = usePathname();
  const router = useRouter();
  const { status, can } = useSimanrisActor();
  const enabled = status === "ready" && can("survey.fill");
  const onSurveyPage = Boolean(pathname?.startsWith(SURVEY_PATH));

  const [pending, setPending] = useState<SurveyCampaignSummary | null>(null);
  // true bila tidak perlu mengingatkan lagi di sesi ini (sudah ditutup / tidak ada survei tertunda).
  const settledRef = useRef(false);

  useEffect(() => {
    if (!enabled || onSurveyPage || settledRef.current) {
      setPending(null);
      return;
    }

    let active = true;
    simanrisApi
      .getPendingSurvey()
      .then((survey) => {
        if (!active) return;
        if (!survey || wasDismissed(survey.id)) {
          settledRef.current = true;
          setPending(null);
          return;
        }
        setPending(survey);
      })
      .catch(() => {
        // Pengingat bersifat opsional; kegagalan tidak boleh mengganggu halaman.
        if (active) setPending(null);
      });

    return () => {
      active = false;
    };
  }, [enabled, onSurveyPage, pathname]);

  const close = useCallback(() => {
    if (pending) rememberDismissed(pending.id);
    settledRef.current = true;
    setPending(null);
  }, [pending]);

  const goToSurvey = useCallback(() => {
    close();
    router.push(SURVEY_PATH);
  }, [close, router]);

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, close]);

  if (!pending) return null;

  const deadline = formatDate(pending.ends_at);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={close}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-reminder-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Tutup pengingat survei"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-gradient-to-br from-[#005baa] to-[#004281] px-6 pb-5 pt-6 text-white">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <ClipboardCheck className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-blue-100">Pengingat Survei MR</p>
          <h2 id="survey-reminder-title" className="mt-0.5 text-lg font-bold leading-snug">
            {pending.title}
          </h2>
        </div>

        <div className="space-y-3 px-6 py-5 text-sm text-slate-700">
          <p>
            Anda belum mengisi survei manajemen risiko untuk periode <strong>{pending.year}</strong>. Survei ini cukup diisi{" "}
            <strong>sekali</strong> untuk periode tersebut.
          </p>
          <ul className="space-y-1.5 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Jawaban Anda anonim: PIC hanya melihat &ldquo;Anonim #n&rdquo;, bukan nama Anda.
            </li>
            {deadline && (
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                Batas pengisian: {deadline}
              </li>
            )}
          </ul>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Nanti saja
          </button>
          <button
            type="button"
            onClick={goToSurvey}
            autoFocus
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#005baa] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004281]"
          >
            Isi Survei Sekarang
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

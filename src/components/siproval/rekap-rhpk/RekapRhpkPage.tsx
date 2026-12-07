"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@iconify/react";
import RekapRhpkModule from "./RekapRhpkModule";
import TestLocalTableKatim from "@/components/siproval/katim/TestLocalTableKatim";

type RekapRhpkView = "rekap_balai" | "rekap";

const VIEW_OPTIONS: { id: RekapRhpkView; label: string; icon: string }[] = [
  { id: "rekap_balai", label: "Tabel File Rekap Balai", icon: "solar:table-2-bold" },
  { id: "rekap", label: "Rekap RHPK Digital", icon: "solar:clipboard-check-bold" },
];

const ACTOR_LABEL: Record<"katim" | "tu", string> = {
  katim: "Katim",
  tu: "TU",
};

/**
 * Halaman menu "Rekap RHPK" (Katim & TU, tampilan sama):
 * - Tabel File Rekap Balai: rekap capaian seluruh IKSK dalam satu tabel (baca saja), tampil pertama kali;
 * - Rekap RHPK Digital: tempat pengisian catatan kendala & RTL per IKSK.
 * Tautan ber-?iksk_id (mis. tombol "Lihat IKSK" di Dashboard TU) membuka lembar IKSK tersebut (baca saja).
 */
export default function RekapRhpkPage({ actorMode }: { actorMode: "katim" | "tu" }) {
  const [activeView, setActiveView] = useState<RekapRhpkView>("rekap_balai");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Dibaca sekali saat halaman dibuka: pilihan IKSK di dalam tabel juga menulis ?iksk_id ke alamat,
  // dan itu tidak boleh memindahkan tampilan Tabel File Rekap Balai ke lembar per IKSK.
  const [requestedIksk, setRequestedIksk] = useState<string | null>(
    () => searchParams?.get("iksk_id") || searchParams?.get("iksk") || null
  );
  // Alamat tanpa iksk_id lagi (mis. menu sidebar Rekap RHPK diklik) -> kembali ke tampilan rekap
  const hasIkskParam = Boolean(searchParams?.get("iksk_id") || searchParams?.get("iksk"));
  useEffect(() => {
    if (!hasIkskParam) {
      setRequestedIksk(null);
    }
  }, [hasIkskParam]);
  const backToRekap = () => {
    router.replace(pathname || "/siproval");
    setRequestedIksk(null);
    setActiveView("rekap_balai");
  };

  if (requestedIksk) {
    return (
      <div className="w-full min-w-0">
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Memuat lembar RHPK IKSK {requestedIksk} (baca saja)...
            </div>
          }
        >
          <TestLocalTableKatim
            isKabalaiReadOnly={true}
            headerRightSlot={
              <button
                type="button"
                onClick={backToRekap}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#005baa] shadow-2xs transition hover:bg-blue-50 cursor-pointer"
              >
                <Icon icon="solar:arrow-left-linear" width={14} />
                <span>Kembali ke Rekap RHPK</span>
              </button>
            }
          />
        </Suspense>
      </div>
    );
  }

  const viewSwitcher = (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1">
      {VIEW_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setActiveView(opt.id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
            activeView === opt.id
              ? "bg-white text-[#005baa] shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Icon icon={opt.icon} width={14} />
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="w-full min-w-0">
      {activeView === "rekap" ? (
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Memuat modul Rekap RHPK {ACTOR_LABEL[actorMode]}...
            </div>
          }
        >
          <RekapRhpkModule
            actorMode={actorMode}
            activeView="rekap"
            onChangeView={(v) => setActiveView(v === "sheet" ? "rekap_balai" : "rekap")}
            sheetViewLabel="Tabel File Rekap Balai"
          />
        </Suspense>
      ) : (
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Memuat tabel file Rekap Data RHPK Balai (baca-saja)...
            </div>
          }
        >
          <TestLocalTableKatim
            isKabalaiReadOnly={true}
            rekapBalaiOnly={true}
            rekapBalaiCapaianOnly={true}
            headerRightSlot={viewSwitcher}
          />
        </Suspense>
      )}
    </div>
  );
}

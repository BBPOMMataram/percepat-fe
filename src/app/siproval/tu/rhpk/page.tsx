import { Suspense } from "react";
import RekapRhpkPage from "@/components/siproval/rekap-rhpk/RekapRhpkPage";

// Menu Rekap RHPK aktor TU: tampilan sama dengan Katim (Tabel File Rekap Balai lebih dulu, baca saja)
export default function TuRhpkViewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          Memuat Rekap RHPK...
        </div>
      }
    >
      <RekapRhpkPage actorMode="tu" />
    </Suspense>
  );
}

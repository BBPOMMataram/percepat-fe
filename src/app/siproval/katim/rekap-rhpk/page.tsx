import { Suspense } from "react";
import RekapRhpkPage from "@/components/siproval/rekap-rhpk/RekapRhpkPage";

export default function KatimRekapRhpkPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          Memuat Rekap RHPK...
        </div>
      }
    >
      <RekapRhpkPage actorMode="katim" />
    </Suspense>
  );
}

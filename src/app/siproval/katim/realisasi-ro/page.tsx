import { Suspense } from "react";
import RealisasiRoTable from "@/components/siproval/tu/RealisasiRoTable";

export const metadata = {
  title: "Realisasi RO | SIPROVAL BBPOM Mataram",
  description: "Pemantauan Realisasi Rincian Output (RO) BBPOM di Mataram (baca saja untuk Ketua Tim)",
};

// Katim: tampilan baca saja. Pengisian & unggah Realisasi RO tetap oleh Tata Usaha.
export default function KatimRealisasiRoPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Memuat data Realisasi RO...</div>}>
      <RealisasiRoTable
        readOnly
        apiPrefix="/api/katim"
        pagePath="/siproval/katim/realisasi-ro"
        parentHref="/siproval/katim"
        parentLabel="Ketua Tim"
      />
    </Suspense>
  );
}

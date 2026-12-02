import { Suspense } from "react";
import TabelEfisiensiTu from "@/components/siproval/tu/efisiensi/TabelEfisiensiTu";

export default function TabelEfisiensiTuPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-slate-500">
          Memuat Tabel Efisiensi...
        </div>
      }
    >
      <TabelEfisiensiTu />
    </Suspense>
  );
}

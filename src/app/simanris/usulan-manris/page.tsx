import { ManrisProposalView } from "@/components/simanris/proposal/ManrisProposalView";

export const metadata = {
  title: "Usulan Manris — SIMANRIS BBPOM di Mataram",
  description: "Laporan inisiasi manajemen risiko per fungsi: jumlah risiko, perubahan, data dukung, dan notulensi.",
};

export default function SimanrisUsulanManrisPage() {
  return <ManrisProposalView />;
}

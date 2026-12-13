import type { Metadata } from 'next';
import MonevKerjasamaApp from '@/components/monev-kerjasama/MonevKerjasamaApp';

export const metadata: Metadata = {
  title: 'Monev Kerja Sama — BBPOM di Mataram',
  description:
    'Portal Monitoring dan Evaluasi Kerja Sama (MoU/PKS), Realisasi Implementasi Program, Instansi Mitra, dan Arsip Dokumen BBPOM di Mataram.',
};

export default function MonevKerjasamaPage() {
  return <MonevKerjasamaApp />;
}

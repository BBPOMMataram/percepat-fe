export type MonevRole = 'admin' | 'ketua' | 'petugas' | 'user';

export type MonevTab = 'dash' | 'ks' | 'impl' | 'ins' | 'dok' | 'users' | 'imp';

export type KsStatusFilter =
  | 'all'
  | 'aktif'
  | 'hampir_berakhir'
  | 'kedaluwarsa'
  | 'tanpa_batas';

export interface MonevUser {
  username: string;
  role: MonevRole;
  instansi_id?: string;
  nama?: string;
}

export interface InstansiItem {
  id: string;
  nama: string;
  jenis: string;
  kontak?: string;
}

export interface KerjasamaItem {
  id: string;
  nomor: string;
  jenis: string;
  instansi_id: string;
  instansi_nama?: string;
  judul: string;
  tgl_ttd?: string;
  tgl_mulai?: string;
  tgl_selesai?: string;
  tanpa_batas?: boolean;
  pic?: string;
  file_ttd_id?: string;
  file_ttd_nama?: string;
  status: 'aktif' | 'hampir_berakhir' | 'kedaluwarsa' | 'tanpa_batas' | string;
}

export interface ImplementasiItem {
  id: string;
  kerjasama_id: string;
  tanggal: string;
  kegiatan: string;
  realisasi?: string;
  hasil?: string;
  evaluasi?: string;
  bukti_id?: string;
  bukti_nama?: string;
}

export interface DokumenItem {
  id?: string;
  kerjasama_id: string;
  kategori: string;
  nama_file: string;
  drive_id: string;
  tanggal?: string;
}

export interface DashboardData {
  total_ks: number;
  total_instansi: number;
  total_impl: number;
  status: {
    aktif?: number;
    hampir_berakhir?: number;
    kedaluwarsa?: number;
    tanpa_batas?: number;
  };
  per_bulan: Record<string, number>;
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'info' | 'error';
}

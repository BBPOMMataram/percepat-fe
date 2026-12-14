'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  MONEV_API_URL,
  MONEV_TOKEN_KEY,
  fileToDataUrl,
  monevApi,
  parseCsvFile,
  triggerBase64Download,
} from './api';
import {
  DashboardData,
  DokumenItem,
  ImplementasiItem,
  InstansiItem,
  KerjasamaItem,
  KsStatusFilter,
  MonevRole,
  MonevTab,
  MonevUser,
  ToastMessage,
} from './types';
import TrendChart from './TrendChart';
import {
  ConfirmDialog,
  DokumenModal,
  ImplementasiModal,
  InstansiModal,
  KerjasamaModal,
  UserModal,
} from './MonevModals';
import ExcelImportModal from './ExcelImportModal';

const BREADCRUMB_NAMES: Record<MonevTab, string> = {
  dash: 'Dashboard',
  ks: 'Daftar MoU & PKS',
  impl: 'Implementasi Program',
  ins: 'Instansi Mitra',
  dok: 'Arsip Dokumen',
  users: 'Pengguna Sistem',
  imp: 'Impor Massal',
};

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 disabled:bg-slate-50 disabled:text-slate-400';
const labelCls = 'mb-1.5 block text-[12px] font-semibold text-slate-700';

function canRole(role: MonevRole | undefined, action: string): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  if (action === 'ks_add' || action === 'ins') return role === 'ketua';
  if (action === 'impl_add') return role === 'petugas' || role === 'user';
  return false;
}

function getStatusBadgeClasses(status: string): { wrap: string; dot: string; label: string } {
  switch (status) {
    case 'aktif':
      return {
        wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
        dot: 'bg-emerald-600',
        label: 'aktif',
      };
    case 'hampir_berakhir':
      return {
        wrap: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dot: 'bg-amber-600',
        label: 'hampir berakhir',
      };
    case 'kedaluwarsa':
      return {
        wrap: 'bg-rose-50 text-rose-700 border-rose-200/80',
        dot: 'bg-rose-600',
        label: 'kedaluwarsa',
      };
    case 'tanpa_batas':
      return {
        wrap: 'bg-sky-50 text-sky-800 border-sky-200/80',
        dot: 'bg-sky-600',
        label: 'tanpa batas',
      };
    default:
      return {
        wrap: 'bg-slate-100 text-slate-700 border-slate-200',
        dot: 'bg-slate-500',
        label: (status || '-').replace(/_/g, ' '),
      };
  }
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-slate-100 p-4">
      {[1, 2, 3, 4, 5].map((n) => (
        <div key={n} className="flex items-center gap-4 py-3.5">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200/80" />
          <div className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200/70" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export default function MonevKerjasamaApp() {
  // Auth state
  const [checkingSession, setCheckingSession] = useState(true);
  const [token, setToken] = useState('');
  const [me, setMe] = useState<MonevUser | null>(null);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Navigation & layout
  const [activeTab, setActiveTab] = useState<MonevTab>('dash');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [syncingCount, setSyncingCount] = useState(0);
  const [loadedTabs, setLoadedTabs] = useState<Record<string, boolean>>({});

  // Cached domain data
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [ksList, setKsList] = useState<KerjasamaItem[]>([]);
  const [insList, setInsList] = useState<InstansiItem[]>([]);
  const [implList, setImplList] = useState<ImplementasiItem[]>([]);
  const [dokList, setDokList] = useState<DokumenItem[]>([]);
  const [userList, setUserList] = useState<MonevUser[]>([]);

  // Filters & search
  const [trenTahun, setTrenTahun] = useState('');
  const [ksSearch, setKsSearch] = useState('');
  const [ksFilter, setKsFilter] = useState<KsStatusFilter>('all');
  const [implSearch, setImplSearch] = useState('');
  const [implFilterIns, setImplFilterIns] = useState('');
  const [insSearch, setInsSearch] = useState('');
  const [insFilterJenis, setInsFilterJenis] = useState('');
  const [dokSearch, setDokSearch] = useState('');

  // Modals state
  const [ksModal, setKsModal] = useState<{ open: boolean; item: Partial<KerjasamaItem> | null }>({
    open: false,
    item: null,
  });
  const [implModal, setImplModal] = useState<{ open: boolean; item: Partial<ImplementasiItem> | null }>({
    open: false,
    item: null,
  });
  const [insModal, setInsModal] = useState<{ open: boolean; item: Partial<InstansiItem> | null }>({
    open: false,
    item: null,
  });
  const [dokModalOpen, setDokModalOpen] = useState(false);
  const [dokStatusText, setDokStatusText] = useState('');
  const [userModal, setUserModal] = useState<{ open: boolean; item: Partial<MonevUser> | null }>({
    open: false,
    item: null,
  });
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);

  // Confirm delete dialog
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    loading: boolean;
    onConfirm: (() => Promise<void>) | null;
  }>({ open: false, title: '', message: '', loading: false, onConfirm: null });

  // CSV Bulk Import state
  const [csvFiles, setCsvFiles] = useState<{
    instansi: File | null;
    kerjasama: File | null;
    ruanglingkup: File | null;
    implementasi: File | null;
  }>({ instansi: null, kerjasama: null, ruanglingkup: null, implementasi: null });
  const [impLoading, setImpLoading] = useState(false);
  const [impMsg, setImpMsg] = useState('Siap mengunggah data CSV.');

  // Downloading file indicator (per drive_id)
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeq = useRef(0);

  const showToast = useCallback((message: string, type: 'info' | 'error' = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Track in-flight loads per tab to avoid redundant calls
  const inFlightRef = useRef<Record<string, boolean>>({});

  const loadView = useCallback(
    async (view: MonevTab, activeToken?: string, force = false) => {
      const tk = activeToken ?? token;
      if (!tk || view === 'imp') return;
      if (inFlightRef.current[view] && !force) return;

      inFlightRef.current[view] = true;
      setSyncingCount((c) => c + 1);

      try {
        if (view === 'dash') {
          const r = await monevApi<DashboardData>('dashboard', {}, tk);
          if (!r.ok) {
            showToast(r.error || 'Gagal memuat dashboard', 'error');
          } else if (r.data) {
            setDashboard(r.data);
          }
        } else if (view === 'ks') {
          const [rKs, rIns] = await Promise.all([
            monevApi<KerjasamaItem[]>('list_kerjasama', {}, tk),
            monevApi<InstansiItem[]>('list_instansi', {}, tk),
          ]);
          if (!rKs.ok) {
            showToast(rKs.error || 'Gagal memuat MoU & PKS', 'error');
          } else {
            setKsList(rKs.data || []);
          }
          if (rIns.ok) setInsList(rIns.data || []);
        } else if (view === 'impl') {
          const [rImpl, rKs, rIns] = await Promise.all([
            monevApi<ImplementasiItem[]>('list_implementasi', {}, tk),
            monevApi<KerjasamaItem[]>('list_kerjasama', {}, tk),
            monevApi<InstansiItem[]>('list_instansi', {}, tk),
          ]);
          if (!rImpl.ok) {
            showToast(rImpl.error || 'Gagal memuat implementasi', 'error');
          } else {
            setImplList(rImpl.data || []);
          }
          if (rKs.ok) setKsList(rKs.data || []);
          if (rIns.ok) setInsList(rIns.data || []);
        } else if (view === 'ins') {
          const [rIns, rKs] = await Promise.all([
            monevApi<InstansiItem[]>('list_instansi', {}, tk),
            monevApi<KerjasamaItem[]>('list_kerjasama', {}, tk),
          ]);
          if (!rIns.ok) {
            showToast(rIns.error || 'Gagal memuat instansi', 'error');
          } else {
            setInsList(rIns.data || []);
          }
          if (rKs.ok) setKsList(rKs.data || []);
        } else if (view === 'dok') {
          const [rDok, rKs] = await Promise.all([
            monevApi<DokumenItem[]>('list_dokumen', {}, tk),
            monevApi<KerjasamaItem[]>('list_kerjasama', {}, tk),
          ]);
          if (!rDok.ok) {
            showToast(rDok.error || 'Gagal memuat dokumen', 'error');
          } else {
            setDokList(rDok.data || []);
          }
          if (rKs.ok) setKsList(rKs.data || []);
        } else if (view === 'users') {
          const [rUsers, rIns] = await Promise.all([
            monevApi<MonevUser[]>('list_users', {}, tk),
            monevApi<InstansiItem[]>('list_instansi', {}, tk),
          ]);
          if (!rUsers.ok) {
            showToast(rUsers.error || 'Gagal memuat pengguna', 'error');
          } else {
            setUserList(rUsers.data || []);
          }
          if (rIns.ok) setInsList(rIns.data || []);
        }

        setLoadedTabs((prev) => ({ ...prev, [view]: true }));
      } catch (err: any) {
        showToast(`Gagal menghubungi server: ${err?.message || err}`, 'error');
      } finally {
        inFlightRef.current[view] = false;
        setSyncingCount((c) => Math.max(0, c - 1));
      }
    },
    [token, showToast],
  );

  // Restore session on mount
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(MONEV_TOKEN_KEY) || '' : '';
    if (!saved) {
      setCheckingSession(false);
      return;
    }

    monevApi('me', {}, saved)
      .then((r) => {
        if (r.ok && r.me) {
          setToken(saved);
          setMe(r.me);
          loadView('dash', saved);
        } else {
          localStorage.removeItem(MONEV_TOKEN_KEY);
        }
      })
      .catch(() => {
        localStorage.removeItem(MONEV_TOKEN_KEY);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, [loadView]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoginLoading(true);
    try {
      const r = await monevApi('login', {
        username: loginUser.trim(),
        password: loginPass,
      }, '');
      if (!r.ok || !r.token || !r.me) {
        setLoginErr(r.error || 'Login gagal. Periksa kembali username dan kata sandi.');
        return;
      }
      localStorage.setItem(MONEV_TOKEN_KEY, r.token);
      setToken(r.token);
      setMe(r.me);
      setActiveTab('dash');
      loadView('dash', r.token, true);
    } catch (err: any) {
      setLoginErr(`Gagal menghubungi server: ${err?.message || err}`);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    if (token) {
      monevApi('logout', {}, token).catch(() => {});
    }
    localStorage.removeItem(MONEV_TOKEN_KEY);
    setToken('');
    setMe(null);
    setDashboard(null);
    setKsList([]);
    setInsList([]);
    setImplList([]);
    setDokList([]);
    setUserList([]);
    setLoadedTabs({});
    setActiveTab('dash');
  };

  const switchNav = (tab: MonevTab, filterPreset?: KsStatusFilter) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
    if (tab === 'ks' && filterPreset) {
      setKsFilter(filterPreset);
    }
    // Stale-while-revalidate: UI switches instantly, background sync keeps data fresh
    loadView(tab);
  };

  const handleDownload = async (driveId: string) => {
    if (!driveId || downloadingId) return;
    setDownloadingId(driveId);
    showToast('Menyiapkan unduhan...', 'info');
    try {
      const r = await monevApi('download', { drive_id: driveId }, token);
      if (!r.ok || !r.base64 || !r.nama) {
        showToast(r.error || 'Gagal mengunduh berkas', 'error');
        return;
      }
      triggerBase64Download(r.mime || 'application/octet-stream', r.base64, r.nama);
      showToast(`Berkas ${r.nama} berhasil diunduh.`, 'info');
    } catch (err: any) {
      showToast(`Kesalahan unduh: ${err?.message || err}`, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Derived Memoized Data (Zero Jank Filtering)                              */
  /* ------------------------------------------------------------------------ */

  const trenYears = useMemo(() => {
    const src = dashboard?.per_bulan || {};
    const years = Array.from(
      new Set(
        Object.keys(src)
          .map((k) => k.slice(0, 4))
          .filter(Boolean),
      ),
    ).sort();
    return years;
  }, [dashboard]);

  const filteredTrenData = useMemo(() => {
    const src = dashboard?.per_bulan || {};
    if (!trenTahun) return src;
    const out: Record<string, number> = {};
    Object.keys(src).forEach((k) => {
      if (k.startsWith(trenTahun)) out[k] = src[k];
    });
    return out;
  }, [dashboard, trenTahun]);

  const ksById = useMemo(() => {
    const map: Record<string, KerjasamaItem> = {};
    ksList.forEach((k) => {
      map[k.id] = k;
    });
    return map;
  }, [ksList]);

  const insById = useMemo(() => {
    const map: Record<string, InstansiItem> = {};
    insList.forEach((i) => {
      map[i.id] = i;
    });
    return map;
  }, [insList]);

  const filteredKs = useMemo(() => {
    const q = ksSearch.toLowerCase().trim();
    return ksList.filter((k) => {
      if (ksFilter !== 'all' && k.status !== ksFilter) return false;
      if (!q) return true;
      const hay = [k.nomor, k.judul, k.instansi_nama, k.pic, k.jenis]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [ksList, ksFilter, ksSearch]);

  const filteredImpl = useMemo(() => {
    const q = implSearch.toLowerCase().trim();
    return implList.filter((x) => {
      const k = ksById[x.kerjasama_id];
      if (implFilterIns && (!k || k.instansi_id !== implFilterIns)) return false;
      if (!q) return true;
      const hay = [x.kegiatan, x.hasil, x.evaluasi, x.tanggal, x.realisasi, k?.judul || '']
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [implList, ksById, implFilterIns, implSearch]);

  const insMeta = useMemo(() => {
    const count: Record<string, number> = {};
    const level: Record<string, string> = {};
    ksList.forEach((k) => {
      count[k.instansi_id] = (count[k.instansi_id] || 0) + 1;
      if (k.jenis === 'MoU') level[k.instansi_id] = 'MoU';
      else if (!level[k.instansi_id]) level[k.instansi_id] = 'PKS';
    });
    return { count, level };
  }, [ksList]);

  const filteredIns = useMemo(() => {
    const q = insSearch.toLowerCase().trim();
    return insList.filter((x) => {
      if (insFilterJenis && x.jenis !== insFilterJenis) return false;
      if (!q) return true;
      return [x.nama, x.jenis, x.kontak].join(' ').toLowerCase().includes(q);
    });
  }, [insList, insFilterJenis, insSearch]);

  const filteredDok = useMemo(() => {
    const q = dokSearch.toLowerCase().trim();
    if (!q) return dokList;
    return dokList.filter((x) =>
      [x.nama_file, x.kategori, x.tanggal].join(' ').toLowerCase().includes(q),
    );
  }, [dokList, dokSearch]);

  /* ------------------------------------------------------------------------ */
  /* CRUD Submit Handlers                                                     */
  /* ------------------------------------------------------------------------ */

  const handleSaveKs = async (payload: Record<string, any>, pdfFile: File | null) => {
    if (pdfFile && !/\.pdf$/i.test(pdfFile.name)) {
      showToast('Naskah MoU/PKS harus berformat .pdf', 'error');
      return;
    }
    setModalSubmitting(true);
    try {
      const dataToSave = { ...payload };
      if (pdfFile) {
        showToast('Mengunggah naskah PDF ke Drive...', 'info');
        const b64 = await fileToDataUrl(pdfFile);
        const up = await monevApi('upload', {
          nama: pdfFile.name,
          mime: 'application/pdf',
          base64: b64,
        }, token);
        if (!up.ok) {
          showToast(`Gagal unggah naskah: ${up.error}`, 'error');
          return;
        }
        dataToSave.file_ttd_id = up.drive_id;
        dataToSave.file_ttd_nama = up.nama;
      }

      const r = await monevApi('save_kerjasama', { data: dataToSave }, token);
      if (!r.ok) {
        showToast(r.error || 'Gagal menyimpan kerja sama', 'error');
      } else {
        showToast('Data kerja sama berhasil disimpan.', 'info');
        setKsModal({ open: false, item: null });
        loadView('ks', token, true);
      }
    } catch (err: any) {
      showToast(`Gagal menyimpan: ${err?.message || err}`, 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleSaveImpl = async (payload: Record<string, any>, buktiFile: File | null) => {
    setModalSubmitting(true);
    try {
      const dataToSave = { ...payload };
      if (buktiFile) {
        showToast('Mengunggah bukti ke Google Drive...', 'info');
        const b64 = await fileToDataUrl(buktiFile);
        const up = await monevApi('upload', {
          nama: buktiFile.name,
          mime: buktiFile.type || 'application/octet-stream',
          base64: b64,
        }, token);
        if (!up.ok) {
          showToast(`Gagal unggah: ${up.error}`, 'error');
          return;
        }
        dataToSave.bukti_id = up.drive_id;
        dataToSave.bukti_nama = up.nama;
      }

      const r = await monevApi('save_implementasi', { data: dataToSave }, token);
      if (!r.ok) {
        showToast(r.error || 'Gagal menyimpan implementasi', 'error');
      } else {
        showToast('Implementasi berhasil dicatat.', 'info');
        setImplModal({ open: false, item: null });
        loadView('impl', token, true);
      }
    } catch (err: any) {
      showToast(`Gagal menyimpan: ${err?.message || err}`, 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleSaveIns = async (payload: {
    id: string;
    nama: string;
    jenis: string;
    kontak: string;
  }) => {
    setModalSubmitting(true);
    try {
      const r = await monevApi('save_instansi', { data: payload }, token);
      if (!r.ok) {
        showToast(r.error || 'Gagal menyimpan instansi', 'error');
      } else {
        showToast('Instansi mitra berhasil disimpan.', 'info');
        setInsModal({ open: false, item: null });
        loadView('ins', token, true);
      }
    } catch (err: any) {
      showToast(`Gagal menyimpan: ${err?.message || err}`, 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleSaveDok = async (kerjasama_id: string, kategori: string, file: File) => {
    setModalSubmitting(true);
    setDokStatusText('Mengunggah berkas ke Google Drive...');
    try {
      const b64 = await fileToDataUrl(file);
      const up = await monevApi('upload', {
        nama: file.name,
        mime: file.type || 'application/octet-stream',
        base64: b64,
      }, token);
      if (!up.ok) {
        setDokStatusText(`Gagal upload: ${up.error}`);
        showToast(up.error || 'Gagal upload', 'error');
        return;
      }

      setDokStatusText('Menyimpan metadata dokumen...');
      const r2 = await monevApi('save_dokumen', {
        data: {
          kerjasama_id,
          kategori,
          nama_file: up.nama,
          drive_id: up.drive_id,
        },
      }, token);
      if (!r2.ok) {
        setDokStatusText(r2.error || 'Gagal menyimpan dokumen');
        showToast(r2.error || 'Gagal menyimpan dokumen', 'error');
      } else {
        showToast('Dokumen berhasil diunggah.', 'info');
        setDokModalOpen(false);
        setDokStatusText('');
        loadView('dok', token, true);
      }
    } catch (err: any) {
      setDokStatusText(`Gagal memproses berkas: ${err?.message || err}`);
      showToast(`Gagal memproses berkas: ${err?.message || err}`, 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleSaveUser = async (payload: {
    username: string;
    password: string;
    role: string;
    instansi_id: string;
    nama: string;
  }) => {
    setModalSubmitting(true);
    try {
      const r = await monevApi('save_user', { data: payload }, token);
      if (!r.ok) {
        showToast(r.error || 'Gagal menyimpan pengguna', 'error');
      } else {
        showToast('Akun pengguna berhasil disimpan.', 'info');
        setUserModal({ open: false, item: null });
        loadView('users', token, true);
      }
    } catch (err: any) {
      showToast(`Gagal menyimpan: ${err?.message || err}`, 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const askDelete = (title: string, message: string, onConfirm: () => Promise<void>) => {
    setConfirmState({ open: true, title, message, loading: false, onConfirm });
  };

  const executeConfirm = async () => {
    if (!confirmState.onConfirm) return;
    setConfirmState((prev) => ({ ...prev, loading: true }));
    try {
      await confirmState.onConfirm();
      setConfirmState({ open: false, title: '', message: '', loading: false, onConfirm: null });
    } catch {
      setConfirmState((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleWaPic = (picRaw?: string, judul?: string) => {
    let num = (picRaw || '').replace(/\D/g, '');
    if (num.startsWith('08')) num = '62' + num.slice(1);
    if (!num) {
      showToast('Kontak PIC belum memiliki nomor WhatsApp.', 'error');
      return;
    }
    const text = `Halo, terkait kerja sama dengan BBPOM Mataram mengenai "${judul || ''}", kami ingin berkoordinasi mengenai tindak lanjut masa berlaku dokumen. Terima kasih.`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleBulkImport = async () => {
    const entries: Array<{ key: keyof typeof csvFiles; file: File | null }> = [
      { key: 'instansi', file: csvFiles.instansi },
      { key: 'kerjasama', file: csvFiles.kerjasama },
      { key: 'ruanglingkup', file: csvFiles.ruanglingkup },
      { key: 'implementasi', file: csvFiles.implementasi },
    ];

    if (!entries.some((e) => e.file)) {
      showToast('Pilih minimal satu file CSV untuk diimpor.', 'error');
      return;
    }

    setImpLoading(true);
    setImpMsg('Memulai proses impor...');
    const hasil: string[] = [];

    try {
      for (const entry of entries) {
        if (!entry.file) continue;
        const rows = await parseCsvFile(entry.file);
        if (!rows.length) continue;
        setImpMsg(`Mengirim ${entry.key} (${rows.length} baris)...`);
        const body: Record<string, any> = { action: 'bulk_import', token };
        body[entry.key] = rows;
        const res = await fetch(MONEV_API_URL, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        const r2 = await res.json();
        hasil.push(`${entry.key}: ${r2.ok ? `Sukses ${JSON.stringify(r2.imported)}` : r2.error}`);
        setImpMsg(hasil.join(' | '));
      }
      showToast('Impor CSV selesai.', 'info');
    } catch (err: any) {
      setImpMsg(`${hasil.join(' | ')} Gagal: ${err?.message || err}`);
      showToast(`Gagal impor: ${err?.message || err}`, 'error');
    } finally {
      setImpLoading(false);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Render: Checking Session / Login Screen                                  */
  /* ------------------------------------------------------------------------ */

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0f2a43] to-[#0f172a] p-5">
        <div className="flex flex-col items-center gap-3 text-white">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-emerald-400/30 border-t-emerald-400" />
          <p className="text-[13px] font-medium text-slate-300">Memeriksa sesi Monev Kerja Sama...</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0f2a43] to-[#0f172a] p-5 font-sans">
        <div className="w-full max-w-[420px] rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <Link
              href="/"
              title="Kembali ke Halaman Utama"
              className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-md ring-1 ring-slate-200 transition-transform hover:scale-105"
            >
              <img
                src="/assets/images/bpomri_without_label.png"
                alt="Logo BPOM"
                className="h-full w-full object-contain"
              />
            </Link>
            <h1 className="text-[20px] font-extrabold tracking-tight text-slate-900">
              Monev Kerja Sama
            </h1>
            <p className="mt-1 text-[12.5px] text-slate-500">
              Balai Besar Pengawas Obat dan Makanan di Mataram
            </p>
          </div>

          {loginErr && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] font-semibold text-rose-800"
            >
              {loginErr}
            </div>
          )}

          <form onSubmit={handleLogin} className="grid gap-4">
            <div>
              <label className={labelCls} htmlFor="monev-u">
                Nama Pengguna (Username)
              </label>
              <input
                id="monev-u"
                autoComplete="username"
                required
                autoFocus
                className={inputCls}
                placeholder="Masukkan username akun..."
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="monev-p">
                Kata Sandi
              </label>
              <input
                id="monev-p"
                type="password"
                autoComplete="current-password"
                required
                className={inputCls}
                placeholder="Masukkan kata sandi..."
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={loginLoading}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {loginLoading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              )}
              {loginLoading ? 'Memverifikasi...' : 'Masuk Aplikasi →'}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4 text-center text-[12px] text-slate-500">
            <p>
              Lupa kata sandi?{' '}
              <a
                href="https://wa.me/6287871500533?text=Halo%20Admin%2C%20mohon%20reset%20kata%20sandi%20akun%20Monev%20Kerja%20Sama%20BBPOM%20Mataram%20saya.%20Username%3A%20"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-emerald-600 hover:underline"
              >
                Minta reset via WhatsApp
              </a>
            </p>
            <p className="mt-2 text-[11px] text-slate-400">
              Akun contoh: admin/admin123, ketua/ketua123, petugas/petugas123, uin/uin123
            </p>
            <div className="mt-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-500 transition hover:text-slate-800"
              >
                ← Kembali ke SIMANDALIKA
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Render: Authenticated App Layout                                         */
  /* ------------------------------------------------------------------------ */

  const mainNavItems: Array<{ id: MonevTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'dash',
      label: 'Dashboard',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      id: 'ks',
      label: 'MoU & PKS',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      id: 'impl',
      label: 'Implementasi',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      id: 'ins',
      label: 'Instansi Mitra',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
    },
    {
      id: 'dok',
      label: 'Dokumen Bukti',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
        </svg>
      ),
    },
  ];

  const adminNavItems: Array<{ id: MonevTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'users',
      label: 'Pengguna',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      id: 'imp',
      label: 'Impor CSV Massal',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      ),
    },
  ];

  const userInitials = (me.nama || me.username || 'AD').slice(0, 2).toUpperCase();
  const isSyncing = syncingCount > 0;

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-sans text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar (Dark Navy Slate #0f172a) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] shrink-0 flex-col bg-[#0f172a] text-slate-300 transition-transform duration-200 will-change-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <Link
            href="/"
            title="Kembali ke Halaman Utama"
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-sm transition-transform hover:scale-105"
          >
            <img
              src="/assets/images/bpomri_without_label.png"
              alt="Logo BPOM"
              className="h-full w-full object-contain"
            />
          </Link>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-bold tracking-tight text-white">
              Monev Kerja Sama
            </div>
            <div className="truncate text-[11px] font-medium text-slate-400">
              BBPOM di Mataram
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            Menu Utama
          </div>
          <nav className="flex flex-col gap-1">
            {mainNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchNav(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                    active
                      ? 'bg-emerald-600/20 font-semibold text-white ring-1 ring-emerald-500/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-emerald-400' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {me.role === 'admin' && (
            <div className="mt-5">
              <div className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Administrasi
              </div>
              <nav className="flex flex-col gap-1">
                {adminNavItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchNav(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                        active
                          ? 'bg-emerald-600/20 font-semibold text-white ring-1 ring-emerald-500/30'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className={active ? 'text-emerald-400' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          <div className="mt-6 border-t border-white/10 pt-4">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Kembali ke SIMANDALIKA</span>
            </Link>
          </div>
        </div>

        {/* User Footer Card */}
        <div className="border-t border-white/10 p-3.5">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-[12px] font-bold text-white">
                {userInitials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-bold text-white">
                  {me.nama || me.username}
                </div>
                <div className="truncate text-[11px] font-medium capitalize text-emerald-400">
                  {me.role}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
            >
              <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar (64px) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Toggle Menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="flex items-center gap-2 text-[13px] text-slate-500">
              <span>Portal Monev</span>
              <span>›</span>
              <strong className="font-bold text-slate-900">{BREADCRUMB_NAMES[activeTab]}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition ${
                isSyncing
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {isSyncing ? (
                <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-amber-400 border-t-amber-700" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              )}
              <span className="hidden sm:inline">
                {isSyncing ? 'Menyinkronkan data...' : 'Google Apps Script Live'}
              </span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-7">
          {/* ================= DASHBOARD VIEW ================= */}
          {activeTab === 'dash' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Dashboard Monitoring & Evaluasi
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Ringkasan real-time status kerja sama, masa aktif MoU/PKS, dan realisasi program lintas sektor.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadView('dash', token, true)}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Segarkan Data
                </button>
              </div>

              {/* H-90 Urgent Banner */}
              {(dashboard?.status?.hampir_berakhir || 0) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300/80 bg-amber-50 px-5 py-4">
                  <div className="flex items-start gap-3.5">
                    <span className="inline-flex shrink-0 items-center rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white">
                      ⚠ H-90 Kritis
                    </span>
                    <div>
                      <div className="text-[14px] font-bold text-amber-950">
                        {dashboard?.status?.hampir_berakhir} Kerja Sama Memerlukan Tindak Lanjut Segera (H-90)
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-amber-800">
                        Perlu koordinasi segera dengan mitra untuk perpanjangan atau penyusunan adendum.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchNav('ks', 'hampir_berakhir')}
                    className="rounded-lg bg-amber-600 px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:bg-amber-700"
                  >
                    Tinjau Dokumen →
                  </button>
                </div>
              )}

              {/* KPI Metrics Row */}
              {!dashboard && !loadedTabs.dash ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <div key={i} className="h-[116px] animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      title: 'Total Kerja Sama',
                      val: dashboard?.total_ks ?? 0,
                      meta: 'MoU & PKS tercatat',
                      accent: 'border-t-slate-700',
                      iconBg: 'bg-slate-100 text-slate-700',
                    },
                    {
                      title: 'Status Aktif',
                      val: dashboard?.status?.aktif ?? 0,
                      meta: 'Masa berlaku aman',
                      accent: 'border-t-emerald-600',
                      iconBg: 'bg-emerald-50 text-emerald-600',
                    },
                    {
                      title: 'H-90 Hampir Habis',
                      val: dashboard?.status?.hampir_berakhir ?? 0,
                      meta: 'Kurang dari 90 hari',
                      accent: 'border-t-amber-500',
                      iconBg: 'bg-amber-50 text-amber-600',
                    },
                    {
                      title: 'Kedaluwarsa',
                      val: dashboard?.status?.kedaluwarsa ?? 0,
                      meta: 'Perlu adendum/reviu',
                      accent: 'border-t-rose-600',
                      iconBg: 'bg-rose-50 text-rose-600',
                    },
                    {
                      title: 'Tanpa Batas',
                      val: dashboard?.status?.tanpa_batas ?? 0,
                      meta: 'Perjanjian permanen',
                      accent: 'border-t-sky-600',
                      iconBg: 'bg-sky-50 text-sky-600',
                    },
                    {
                      title: 'Instansi Mitra',
                      val: dashboard?.total_instansi ?? 0,
                      meta: 'Pemda, Kampus, Profesi',
                      accent: 'border-t-slate-700',
                      iconBg: 'bg-slate-100 text-slate-700',
                    },
                    {
                      title: 'Implementasi',
                      val: dashboard?.total_impl ?? 0,
                      meta: 'Realisasi program selesai',
                      accent: 'border-t-emerald-600',
                      iconBg: 'bg-emerald-50 text-emerald-600',
                    },
                  ].map((m) => (
                    <div
                      key={m.title}
                      className={`rounded-xl border border-slate-200 border-t-[3px] ${m.accent} bg-white p-5 shadow-xs transition hover:shadow-md`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-slate-500">{m.title}</span>
                      </div>
                      <div className="mt-2.5 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
                        {m.val}
                      </div>
                      <div className="mt-2 text-[11.5px] text-slate-500">{m.meta}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Trend Chart Card */}
              <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                  <span className="text-[14px] font-bold text-slate-900">
                    Tren Implementasi Kegiatan per Bulan
                  </span>
                  <select
                    value={trenTahun}
                    onChange={(e) => setTrenTahun(e.target.value)}
                    className="w-[130px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 outline-none focus:border-emerald-600"
                  >
                    <option value="">Semua Tahun</option>
                    {trenYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-5">
                  <TrendChart data={filteredTrenData} color="#059669" />
                </div>
              </div>
            </section>
          )}

          {/* ================= MOU / PKS VIEW ================= */}
          {activeTab === 'ks' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Daftar Dokumen MoU & PKS
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Kelola naskah kesepahaman dan perjanjian kerja sama, pantau masa berlaku, dan kontak PIC.
                  </p>
                </div>
                {(canRole(me.role, 'ks_add') || me.role === 'admin') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExcelImportOpen(true)}
                      className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-semibold text-emerald-800 shadow-xs transition hover:bg-emerald-100"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      Impor Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() => setKsModal({ open: true, item: null })}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                    >
                      <span>+</span>
                      Tambah Kerja Sama
                    </button>
                  </div>
                )}
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] flex-1">
                  <svg
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={ksSearch}
                    onChange={(e) => setKsSearch(e.target.value)}
                    placeholder="Cari nomor, judul, instansi, atau PIC..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-[13px] outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'Semua'],
                      ['aktif', 'Aktif'],
                      ['hampir_berakhir', 'H-90 (Kritis)'],
                      ['kedaluwarsa', 'Kedaluwarsa'],
                      ['tanpa_batas', 'Tanpa Batas'],
                    ] as Array<[KsStatusFilter, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setKsFilter(val)}
                      className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
                        ksFilter === val
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {!loadedTabs.ks && !ksList.length ? (
                  <TableSkeleton />
                ) : !filteredKs.length ? (
                  <div className="px-5 py-12 text-center text-[13px] text-slate-500">
                    Tidak ada data kerja sama yang cocok dengan pencarian atau filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Nomor & Jenis</th>
                          <th className="px-4 py-3">Instansi Mitra</th>
                          <th className="px-4 py-3">Judul / Ruang Lingkup</th>
                          <th className="px-4 py-3">Masa Berlaku</th>
                          <th className="px-4 py-3 text-center">Naskah</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredKs.map((k) => {
                          const badge = getStatusBadgeClasses(k.status);
                          const mulai = (k.tgl_mulai || '').replace(/-/g, '/');
                          const selesai = (k.tgl_selesai || '').replace(/-/g, '/');
                          const period = `${mulai || '-'} s/d ${selesai || (k.tanpa_batas ? 'Tanpa Batas' : '-')}`;

                          return (
                            <tr key={k.id} className="transition hover:bg-slate-50/70">
                              <td className="px-4 py-3.5 align-top">
                                <div className="font-bold text-slate-900">{k.nomor}</div>
                                <div className="text-[11.5px] font-bold text-slate-500">{k.jenis}</div>
                              </td>
                              <td className="px-4 py-3.5 align-top font-semibold text-slate-800">
                                {k.instansi_nama || insById[k.instansi_id]?.nama || '-'}
                              </td>
                              <td className="max-w-[340px] px-4 py-3.5 align-top">
                                <div className="text-slate-800">{k.judul}</div>
                                <div className="mt-0.5 text-[11.5px] text-slate-500">
                                  PIC: {k.pic || '-'}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 align-top text-slate-700">
                                {period}
                              </td>
                              <td className="px-4 py-3.5 text-center align-top">
                                {k.file_ttd_id ? (
                                  <button
                                    type="button"
                                    disabled={downloadingId === k.file_ttd_id}
                                    onClick={() => handleDownload(k.file_ttd_id!)}
                                    title="Lihat / Unduh naskah PDF"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                                  >
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                  </button>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 align-top">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold capitalize ${badge.wrap}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                  {badge.label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-center align-top">
                                <div className="inline-flex items-center gap-1">
                                  {me.role === 'admin' && (
                                    <>
                                      <button
                                        type="button"
                                        title="Ubah"
                                        onClick={() => setKsModal({ open: true, item: k })}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                                      >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        title="Hapus"
                                        onClick={() =>
                                          askDelete(
                                            'Hapus MoU / PKS?',
                                            'Hapus MoU/PKS ini beserta ruang lingkupnya? Tindakan ini tidak dapat dibatalkan.',
                                            async () => {
                                              const r = await monevApi('del_kerjasama', { id: k.id }, token);
                                              if (!r.ok) showToast(r.error || 'Gagal menghapus', 'error');
                                              else {
                                                showToast('MoU/PKS dihapus.', 'info');
                                                loadView('ks', token, true);
                                              }
                                            },
                                          )
                                        }
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                      >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    title="Hubungi PIC via WhatsApp"
                                    onClick={() => handleWaPic(k.pic, k.judul)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-600 transition hover:border-emerald-200 hover:bg-emerald-50"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h8m-8 4h8m-8-8h8M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= IMPLEMENTASI VIEW ================= */}
          {activeTab === 'impl' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Realisasi & Implementasi Program
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Pencatatan kegiatan nyata di lapangan, progres capaian kerja sama, dan arsip bukti pelaksanaan.
                  </p>
                </div>
                {canRole(me.role, 'impl_add') && (
                  <button
                    type="button"
                    onClick={() => setImplModal({ open: true, item: null })}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                  >
                    <span>+</span>
                    Catat Realisasi
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] flex-1">
                  <svg
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={implSearch}
                    onChange={(e) => setImplSearch(e.target.value)}
                    placeholder="Cari kegiatan, hasil, evaluasi..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-[13px] outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
                <select
                  value={implFilterIns}
                  onChange={(e) => setImplFilterIns(e.target.value)}
                  className="w-full max-w-[240px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-emerald-600"
                >
                  <option value="">Semua instansi</option>
                  {insList.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {!loadedTabs.impl && !implList.length ? (
                  <TableSkeleton />
                ) : !filteredImpl.length ? (
                  <div className="px-5 py-12 text-center text-[13px] text-slate-500">
                    Belum ada catatan implementasi program.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Tanggal</th>
                          <th className="px-4 py-3">Kegiatan</th>
                          <th className="px-4 py-3">MoU/PKS</th>
                          <th className="px-4 py-3">Realisasi</th>
                          <th className="px-4 py-3">Hasil & Evaluasi</th>
                          <th className="px-4 py-3 text-center">Bukti</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredImpl.map((x) => {
                          const k = ksById[x.kerjasama_id];
                          return (
                            <tr key={x.id} className="transition hover:bg-slate-50/70">
                              <td className="whitespace-nowrap px-4 py-3.5 align-top font-bold text-slate-900">
                                {x.tanggal}
                              </td>
                              <td className="px-4 py-3.5 align-top font-semibold text-slate-900">
                                {x.kegiatan}
                              </td>
                              <td className="px-4 py-3.5 align-top text-slate-700">
                                {k ? k.judul : '-'}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 align-top">
                                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-700">
                                  {x.realisasi || '-'}
                                </span>
                              </td>
                              <td className="max-w-[340px] px-4 py-3.5 align-top text-slate-700">
                                <div>{x.hasil || '-'}</div>
                                {x.evaluasi && (
                                  <div className="mt-1 text-[11.5px] text-slate-500">
                                    Evaluasi: {x.evaluasi}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-center align-top">
                                {x.bukti_id ? (
                                  <button
                                    type="button"
                                    disabled={downloadingId === x.bukti_id}
                                    onClick={() => handleDownload(x.bukti_id!)}
                                    title="Lihat / Unduh bukti"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                                  >
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setImplModal({ open: true, item: x })}
                                    title="Unggah bukti"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                  </button>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-center align-top">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    title="Ubah"
                                    onClick={() => setImplModal({ open: true, item: x })}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    title="Hapus"
                                    onClick={() =>
                                      askDelete(
                                        'Hapus Implementasi?',
                                        'Hapus catatan implementasi kegiatan ini?',
                                        async () => {
                                          const r = await monevApi('del_implementasi', { id: x.id }, token);
                                          if (!r.ok) showToast(r.error || 'Gagal menghapus', 'error');
                                          else {
                                            showToast('Catatan dihapus.', 'info');
                                            loadView('impl', token, true);
                                          }
                                        },
                                      )
                                    }
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= INSTANSI MITRA VIEW ================= */}
          {activeTab === 'ins' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Instansi Mitra Strategis
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Basis data pemangku kepentingan (Pemda NTB, Universitas/Kampus, Organisasi Profesi, dan Lembaga Vertikal).
                  </p>
                </div>
                {(canRole(me.role, 'ins') || me.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => setInsModal({ open: true, item: null })}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                  >
                    <span>+</span>
                    Tambah Mitra
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] flex-1">
                  <svg
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={insSearch}
                    onChange={(e) => setInsSearch(e.target.value)}
                    placeholder="Cari nama instansi, kategori..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-[13px] outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
                <select
                  value={insFilterJenis}
                  onChange={(e) => setInsFilterJenis(e.target.value)}
                  className="w-full max-w-[220px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-emerald-600"
                >
                  <option value="">Semua kategori</option>
                  <option value="Pemda">Pemda</option>
                  <option value="Kampus">Kampus</option>
                  <option value="Profesi">Profesi</option>
                  <option value="Vertikal">Vertikal</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              {!loadedTabs.ins && !insList.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-[150px] animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
                  ))}
                </div>
              ) : !filteredIns.length ? (
                <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-[13px] text-slate-500">
                  Belum ada data instansi mitra terdaftar.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredIns.map((x) => {
                    const lvl = insMeta.level[x.id] || '-';
                    const jml = insMeta.count[x.id] || 0;
                    const isMou = lvl === 'MoU';
                    return (
                      <div
                        key={x.id}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
                      >
                        <div>
                          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-400">
                            {x.jenis}
                          </div>
                          <div className="mt-1 text-[15px] font-bold text-slate-900">{x.nama}</div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                isMou
                                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              Level: {lvl}
                            </span>
                            <span className="text-[12px] text-slate-500">{jml} kerja sama</span>
                          </div>
                          <div className="mt-2.5 text-[12px] text-slate-500">{x.kontak || '-'}</div>
                        </div>

                        {me.role === 'admin' && (
                          <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3">
                            <button
                              type="button"
                              title="Ubah"
                              onClick={() => setInsModal({ open: true, item: x })}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                            >
                              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              title="Hapus"
                              onClick={() =>
                                askDelete(
                                  'Hapus Instansi Mitra?',
                                  'Hapus instansi ini? Kerja sama terkait ikut tidak tampil.',
                                  async () => {
                                    const r = await monevApi('del_instansi', { id: x.id }, token);
                                    if (!r.ok) showToast(r.error || 'Gagal menghapus', 'error');
                                    else {
                                      showToast('Instansi dihapus.', 'info');
                                      loadView('ins', token, true);
                                    }
                                  },
                                )
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================= DOKUMEN VIEW ================= */}
          {activeTab === 'dok' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Arsip Dokumen Pendukung
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Penyimpanan naskah TTD, telaah hukum, kajian, rencana aksi, dokumentasi kegiatan, dan laporan berkala.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDokStatusText('');
                    setDokModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                  Unggah Berkas
                </button>
              </div>

              <div className="relative max-w-[420px]">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={dokSearch}
                  onChange={(e) => setDokSearch(e.target.value)}
                  placeholder="Cari nama file, kategori..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-[13px] outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {!loadedTabs.dok && !dokList.length ? (
                  <TableSkeleton />
                ) : !filteredDok.length ? (
                  <div className="px-5 py-12 text-center text-[13px] text-slate-500">
                    Belum ada arsip berkas yang diunggah.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Tanggal Unggah</th>
                          <th className="px-4 py-3">Kategori Berkas</th>
                          <th className="px-4 py-3">Nama File</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDok.map((x, idx) => (
                          <tr key={x.id || `${x.drive_id}-${idx}`} className="transition hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                              {x.tanggal || '-'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-sky-800">
                                {x.kategori}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-900">
                              {x.nama_file}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <button
                                type="button"
                                disabled={downloadingId === x.drive_id}
                                onClick={() => handleDownload(x.drive_id)}
                                title="Unduh berkas"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                              >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= PENGGUNA VIEW (ADMIN) ================= */}
          {activeTab === 'users' && me.role === 'admin' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900">
                    Manajemen Akun Pengguna
                  </h1>
                  <p className="mt-1 text-[13px] text-slate-500">
                    Otorisasi hak akses dan peran (Administrator, Ketua Tim, Petugas BBPOM, dan Mitra Eksternal).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUserModal({ open: true, item: null })}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <span>+</span>
                  Tambah Pengguna
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {!loadedTabs.users && !userList.length ? (
                  <TableSkeleton />
                ) : !userList.length ? (
                  <div className="px-5 py-12 text-center text-[13px] text-slate-500">
                    Belum ada data pengguna.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Nama Pengguna (Username)</th>
                          <th className="px-4 py-3">Nama Lengkap</th>
                          <th className="px-4 py-3">Role Akses</th>
                          <th className="px-4 py-3">Instansi Terkait</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {userList.map((u) => (
                          <tr key={u.username} className="transition hover:bg-slate-50/70">
                            <td className="px-4 py-3.5 font-bold text-slate-900">{u.username}</td>
                            <td className="px-4 py-3.5 text-slate-700">{u.nama || '-'}</td>
                            <td className="px-4 py-3.5">
                              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold capitalize text-emerald-700">
                                {u.role}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-slate-600">
                              {u.instansi_id
                                ? insById[u.instansi_id]?.nama || u.instansi_id
                                : '-'}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <button
                                type="button"
                                title="Ubah"
                                onClick={() => setUserModal({ open: true, item: u })}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                              >
                                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= IMPOR MASSAL VIEW (ADMIN) ================= */}
          {activeTab === 'imp' && me.role === 'admin' && (
            <section className="mx-auto max-w-[820px]">
              <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                  <span className="text-[15px] font-bold text-slate-900">
                    Impor Data Massal (CSV)
                  </span>
                  <span className="text-[12px] text-slate-500">Migrasi Arsip Lama</span>
                </div>
                <div className="p-6">
                  <p className="mb-5 text-[13px] leading-relaxed text-slate-600">
                    Gunakan formulir ini untuk melakukan impor massal 4 berkas CSV hasil pemindaian arsip lama. Baris data dengan ID yang telah ada di Google Sheet akan otomatis dilewati sehingga aman diulang tanpa risiko duplikasi data.
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>1. File Instansi (.csv)</label>
                      <input
                        type="file"
                        accept=".csv"
                        className={inputCls}
                        onChange={(e) =>
                          setCsvFiles((p) => ({ ...p, instansi: e.target.files?.[0] || null }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>2. File Kerja Sama (.csv)</label>
                      <input
                        type="file"
                        accept=".csv"
                        className={inputCls}
                        onChange={(e) =>
                          setCsvFiles((p) => ({ ...p, kerjasama: e.target.files?.[0] || null }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>3. File Ruang Lingkup (.csv)</label>
                      <input
                        type="file"
                        accept=".csv"
                        className={inputCls}
                        onChange={(e) =>
                          setCsvFiles((p) => ({
                            ...p,
                            ruanglingkup: e.target.files?.[0] || null,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>4. File Implementasi (.csv)</label>
                      <input
                        type="file"
                        accept=".csv"
                        className={inputCls}
                        onChange={(e) =>
                          setCsvFiles((p) => ({
                            ...p,
                            implementasi: e.target.files?.[0] || null,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      disabled={impLoading}
                      onClick={handleBulkImport}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {impLoading && (
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      )}
                      {impLoading ? 'Mengimpor...' : 'Mulai Impor CSV'}
                    </button>
                    <span className="text-[12.5px] font-semibold text-slate-600">{impMsg}</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Modals */}
      <KerjasamaModal
        open={ksModal.open}
        initial={ksModal.item}
        instansiList={insList}
        submitting={modalSubmitting}
        onClose={() => setKsModal({ open: false, item: null })}
        onSubmit={handleSaveKs}
      />

      <ImplementasiModal
        open={implModal.open}
        initial={implModal.item}
        kerjasamaList={ksList}
        instansiList={insList}
        submitting={modalSubmitting}
        onClose={() => setImplModal({ open: false, item: null })}
        onSubmit={handleSaveImpl}
      />

      <InstansiModal
        open={insModal.open}
        initial={insModal.item}
        submitting={modalSubmitting}
        onClose={() => setInsModal({ open: false, item: null })}
        onSubmit={handleSaveIns}
      />

      <DokumenModal
        open={dokModalOpen}
        kerjasamaList={ksList}
        submitting={modalSubmitting}
        statusText={dokStatusText}
        onClose={() => setDokModalOpen(false)}
        onSubmit={handleSaveDok}
      />

      <UserModal
        open={userModal.open}
        initial={userModal.item}
        instansiList={insList}
        submitting={modalSubmitting}
        onClose={() => setUserModal({ open: false, item: null })}
        onSubmit={handleSaveUser}
      />

      <ExcelImportModal
        open={excelImportOpen}
        token={token}
        role={me.role}
        existingInstansi={insList}
        existingKerjasama={ksList}
        onClose={() => setExcelImportOpen(false)}
        onSuccess={({ instansiAdded, kerjasamaAdded, rlAdded }) => {
          setExcelImportOpen(false);
          showToast(
            `Berhasil mengimpor ${kerjasamaAdded} MoU/PKS (${instansiAdded} mitra baru, ${rlAdded} ruang lingkup).`,
            'info',
          );
          loadView('ks', token, true);
          loadView('dash', token, true);
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        loading={confirmState.loading}
        onCancel={() =>
          setConfirmState({ open: false, title: '', message: '', loading: false, onConfirm: null })
        }
        onConfirm={executeConfirm}
      />

      {/* Bottom-Right Toasts */}
      <div className="pointer-events-none fixed bottom-6 right-6 z-[70] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border-l-4 bg-[#0f172a] px-4 py-3 text-[12.5px] font-medium text-white shadow-xl ${
              t.type === 'error' ? 'border-l-rose-500' : 'border-l-emerald-500'
            }`}
          >
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

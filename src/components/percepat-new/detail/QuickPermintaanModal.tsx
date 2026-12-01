'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import {
    X,
    Search,
    QrCode,
    Plus,
    Minus,
    Trash2,
    Send,
    Loader2,
    CheckCircle2,
    AlertTriangle,
    ShoppingCart,
    ChevronDown,
} from 'lucide-react';
import api from '@/utils/api';
import { AppDispatch, RootState } from '@/redux/store';
import { getUser } from '@/features/authSlice';
import { showAlert } from '@/features/alertSlice';
import PercepatQRScannerModal from '@/components/percepat-new/stok-opname/PercepatQRScannerModal';

export type QuickPermintaanCategory =
    | 'reagen'
    | 'baku-pembanding'
    | 'atk'
    | 'suku-cadang'
    | 'perlengkapan';

export interface QuickPermintaanItem {
    id: number;
    name: string;
    code?: string | null;
    kode_baru?: string | null;
    satuan?: string | null;
    letak?: string | null;
    stock: number;
}

interface CartItem extends QuickPermintaanItem {
    jumlah: number;
    keterangan: string;
}

interface KatimOption {
    id: string;
    name: string;
    subtitle?: string;
}

interface QuickPermintaanModalProps {
    isOpen: boolean;
    onClose: () => void;
    category: QuickPermintaanCategory;
    initialItem: QuickPermintaanItem;
}

const CATEGORY_CONFIG: Record<
    QuickPermintaanCategory,
    {
        label: string;
        jenisBarang: string;
        endpoint: string;
        redirectUrl: string;
        lookupType: string;
    }
> = {
    reagen: {
        label: 'Reagen',
        jenisBarang: 'reagen',
        endpoint: '/api/v1/permintaan-reagen',
        redirectUrl: '/percepat-new/permintaan/reagen',
        lookupType: 'reagen',
    },
    'baku-pembanding': {
        label: 'Baku Pembanding',
        jenisBarang: 'baku pembanding',
        endpoint: '/api/v1/permintaan-baku-pembanding',
        redirectUrl: '/percepat-new/permintaan/baku-pembanding',
        lookupType: 'baku-pembanding',
    },
    atk: {
        label: 'ATK',
        jenisBarang: 'atk',
        endpoint: '/api/v1/permintaan-atk',
        redirectUrl: '/percepat-new/permintaan/atk',
        lookupType: 'atk',
    },
    'suku-cadang': {
        label: 'Suku Cadang',
        jenisBarang: 'suku cadang',
        endpoint: '/api/v1/permintaan-suku-cadang',
        redirectUrl: '/percepat-new/permintaan/suku-cadang',
        lookupType: 'suku-cadang',
    },
    perlengkapan: {
        label: 'Perlengkapan Kebersihan',
        jenisBarang: 'perlengkapan kebersihan',
        endpoint: '/api/v1/permintaan-perlengkapan-kebersihan',
        redirectUrl: '/percepat-new/permintaan/perlengkapan-kebersihan',
        lookupType: 'perlengkapan',
    },
};

export default function QuickPermintaanModal({
    isOpen,
    onClose,
    category,
    initialItem,
}: QuickPermintaanModalProps) {
    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();
    const { user } = useSelector((state: RootState) => state.auth);
    const config = CATEGORY_CONFIG[category];

    const [listKaTim, setListKaTim] = useState<KatimOption[]>([]);
    const [loadingKatim, setLoadingKatim] = useState(false);
    const [katimId, setKatimId] = useState<string>('');
    const [katimDropdownOpen, setKatimDropdownOpen] = useState(false);
    const [katimSearchQuery, setKatimSearchQuery] = useState('');
    const [tanggal, setTanggal] = useState<string>(dayjs().format('YYYY-MM-DD'));
    const [cartItems, setCartItems] = useState<CartItem[]>([]);

    // Search & Scan to add more items
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<QuickPermintaanItem[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const searchContainerRef = useRef<HTMLDivElement | null>(null);
    const katimDropdownRef = useRef<HTMLDivElement | null>(null);
    const katimSearchInputRef = useRef<HTMLInputElement | null>(null);

    // Initialize cart when modal opens
    useEffect(() => {
        if (!isOpen) return;
        if (!user) {
            dispatch(getUser());
        }
        setFeedbackMsg(null);
        setSearchQuery('');
        setSearchResults([]);
        setDropdownOpen(false);
        setTanggal(dayjs().format('YYYY-MM-DD'));
        setCartItems(
            initialItem.stock > 0
                ? [
                      {
                          ...initialItem,
                          jumlah: 1,
                          keterangan: '',
                      },
                  ]
                : []
        );
    }, [isOpen, initialItem, user, dispatch]);

    // Fetch Katim & KaTU list (same as Form.tsx: employee records with user_id & user.name)
    useEffect(() => {
        if (!isOpen || listKaTim.length > 0) return;
        const fetchKatim = async () => {
            setLoadingKatim(true);
            try {
                const authBase = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || '';
                const [katimRes, katuRes] = await Promise.all([
                    api.get(`${authBase}/api/get-katim`),
                    api.get(`${authBase}/api/get-katu`),
                ]);
                const katim = Array.isArray(katimRes.data) ? katimRes.data : [];
                const katu = Array.isArray(katuRes.data)
                    ? katuRes.data
                    : katuRes.data
                      ? [katuRes.data]
                      : [];
                const merged = [...katim, ...katu].reverse();

                const seen = new Set<string>();
                const normalized: KatimOption[] = [];
                for (const row of merged) {
                    const resolvedId = String(row?.user_id || row?.user?.id || row?.id || '').trim();
                    const resolvedName = String(row?.user?.name || row?.name || '').trim();
                    if (!resolvedId || !resolvedName || seen.has(resolvedId)) continue;
                    seen.add(resolvedId);
                    const subtitle = String(row?.jabatan || row?.fungsi?.name || '').trim();
                    normalized.push({
                        id: resolvedId,
                        name: resolvedName,
                        subtitle: subtitle || undefined,
                    });
                }
                setListKaTim(normalized);
            } catch (err) {
                console.error('Gagal memuat daftar Katim:', err);
            } finally {
                setLoadingKatim(false);
            }
        };
        fetchKatim();
    }, [isOpen, listKaTim.length]);

    // Close Katim dropdown on outside click
    useEffect(() => {
        if (!katimDropdownOpen) return;
        katimSearchInputRef.current?.focus();
        const onDown = (e: MouseEvent) => {
            if (
                katimDropdownRef.current &&
                !katimDropdownRef.current.contains(e.target as Node)
            ) {
                setKatimDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [katimDropdownOpen]);

    // Close search dropdown on outside click
    useEffect(() => {
        if (!dropdownOpen) return;
        const onDown = (e: MouseEvent) => {
            if (
                searchContainerRef.current &&
                !searchContainerRef.current.contains(e.target as Node)
            ) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [dropdownOpen]);

    // Debounced search for adding more items (same category)
    useEffect(() => {
        if (!isOpen) return;
        const q = searchQuery.trim();
        if (q.length < 1) {
            setSearchResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const base = process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT || '';
                const res = await api.get(`${base}/api/v1/stok-opname/lookup`, {
                    params: { query: q, type: config.lookupType },
                });
                const rows = Array.isArray(res.data?.data) ? res.data.data : [];
                setSearchResults(
                    rows.map((r: any) => ({
                        id: Number(r.id),
                        name: r.name || '-',
                        code: r.code || null,
                        kode_baru: r.kode_baru || null,
                        satuan: r.satuan || null,
                        letak: r.lokasi || null,
                        stock: Number(r.stock ?? 0),
                    }))
                );
            } catch (err) {
                console.error('Gagal mencari barang tambahan:', err);
            } finally {
                setIsSearching(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [isOpen, searchQuery, config.lookupType]);

    if (!isOpen) return null;

    const showFeedback = (type: 'success' | 'error', text: string) => {
        setFeedbackMsg({ type, text });
    };

    const handleAddItemToCart = (item: QuickPermintaanItem, sourceLabel?: string) => {
        if (item.stock <= 0) {
            showFeedback('error', `Stok "${item.name}" habis (0) dan tidak dapat diminta.`);
            return;
        }

        setCartItems((prev) => {
            const idx = prev.findIndex((c) => c.id === item.id);
            if (idx >= 0) {
                const existing = prev[idx];
                if (existing.jumlah >= item.stock) {
                    showFeedback(
                        'error',
                        `Jumlah "${item.name}" sudah mencapai batas stok tersedia (${item.stock}).`
                    );
                    return prev;
                }
                const next = [...prev];
                next[idx] = { ...existing, jumlah: existing.jumlah + 1 };
                showFeedback(
                    'success',
                    `Jumlah "${item.name}" ditambah menjadi ${existing.jumlah + 1}${sourceLabel ? ` (${sourceLabel})` : ''}.`
                );
                return next;
            }
            showFeedback(
                'success',
                `"${item.name}" ditambahkan ke daftar permintaan${sourceLabel ? ` (${sourceLabel})` : ''}.`
            );
            return [...prev, { ...item, jumlah: 1, keterangan: '' }];
        });

        setSearchQuery('');
        setSearchResults([]);
        setDropdownOpen(false);
    };

    const handleScanAddItem = async (rawQr: string) => {
        setScannerOpen(false);
        const trimmed = rawQr.trim();
        if (!trimmed) return;

        setIsSearching(true);
        try {
            const base = process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT || '';
            const res = await api.get(`${base}/api/v1/stok-opname/lookup`, {
                params: { query: trimmed, type: 'all' },
            });
            const rows = Array.isArray(res.data?.data) ? res.data.data : [];
            if (rows.length === 0) {
                showFeedback('error', 'Barang dari hasil scan QR tidak ditemukan di database.');
                return;
            }

            const matched = rows[0];
            const matchedType = String(matched.barang_type || '').toLowerCase();
            const normalizedMatchedType =
                matchedType === 'perlengkapan-kebersihan' ? 'perlengkapan' : matchedType;

            if (normalizedMatchedType && normalizedMatchedType !== config.lookupType) {
                showFeedback(
                    'error',
                    `"${matched.name}" termasuk kategori ${matched.barang_type_label || matchedType}. Satu pengajuan hanya bisa menggabungkan kategori ${config.label}.`
                );
                return;
            }

            handleAddItemToCart(
                {
                    id: Number(matched.id),
                    name: matched.name || '-',
                    code: matched.code || null,
                    kode_baru: matched.kode_baru || null,
                    satuan: matched.satuan || null,
                    letak: matched.lokasi || null,
                    stock: Number(matched.stock ?? 0),
                },
                'via Scan QR'
            );
        } catch (err: any) {
            showFeedback(
                'error',
                err?.response?.data?.message || 'Gagal membaca data barang dari hasil scan QR.'
            );
        } finally {
            setIsSearching(false);
        }
    };

    const handleUpdateQty = (id: number, nextQty: number) => {
        setCartItems((prev) =>
            prev.map((it) => {
                if (it.id !== id) return it;
                const clamped = Math.max(1, Math.min(it.stock, nextQty || 1));
                return { ...it, jumlah: clamped };
            })
        );
    };

    const handleUpdateKeterangan = (id: number, text: string) => {
        setCartItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, keterangan: text } : it))
        );
    };

    const handleRemoveItem = (id: number) => {
        setCartItems((prev) => prev.filter((it) => it.id !== id));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!user) {
            const currentPath =
                typeof window !== 'undefined' ? window.location.pathname : '/percepat-new';
            router.push(`/login?redirectUrl=${encodeURIComponent(currentPath)}`);
            return;
        }
        if (!katimId) {
            showFeedback('error', 'Silakan pilih Ketua Tim (Katim) terlebih dahulu.');
            return;
        }
        if (cartItems.length === 0) {
            showFeedback('error', 'Tambahkan minimal 1 barang yang akan diminta.');
            return;
        }

        const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT || '';
        setIsSubmitting(true);
        setFeedbackMsg(null);

        const payload = {
            jenisBarang: config.jenisBarang,
            listBarang: cartItems.map((it) => ({
                id: it.id,
                nama: it.name,
                kode_baru: it.kode_baru || '',
                letak: it.letak || '',
                satuan: it.satuan || '',
                jumlah: it.jumlah,
                keterangan: it.keterangan || '',
            })),
            pemohon: user,
            katimId,
            createdAt: tanggal,
        };

        try {
            const res = await api.post(`${baseUrl}${config.endpoint}`, payload);
            dispatch(
                showAlert({
                    type: 'success',
                    message:
                        res.data?.msg ||
                        res.data?.message ||
                        `Berhasil mengajukan Permintaan ${config.label}`,
                    description: `${cartItems.length} barang berhasil diajukan dan notifikasi telah dikirim ke Ketua Tim.`,
                })
            );
            onClose();
            router.push(config.redirectUrl);
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                err?.response?.data?.msg ||
                err?.message ||
                'Terjadi kesalahan saat mengajukan permintaan.';
            showFeedback('error', msg);
            dispatch(
                showAlert({
                    type: 'error',
                    message: 'Gagal Mengajukan Permintaan',
                    description: msg,
                })
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const selectedKatim = listKaTim.find((kt) => kt.id === katimId) || null;
    const filteredKatim = listKaTim.filter((kt) => {
        const q = katimSearchQuery.trim().toLowerCase();
        if (!q) return true;
        const hay = `${kt.name} ${kt.subtitle || ''}`.toLowerCase();
        return q.split(/\s+/).every((tok) => hay.includes(tok));
    });

    return (
        <>
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
                <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150">
                    {/* Header */}
                    <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 bg-slate-50 border-b border-slate-200">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                                <ShoppingCart size={18} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold text-slate-900 truncate">
                                    Ajukan Permintaan {config.label}
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Data langsung masuk ke alur persetujuan &amp; riwayat permintaan PERCEPAT
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors"
                            aria-label="Tutup modal"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Body */}
                    <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
                        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                            {/* Feedback Banner */}
                            {feedbackMsg && (
                                <div
                                    className={`rounded-xl px-3.5 py-2.5 flex items-start gap-2 border text-xs ${
                                        feedbackMsg.type === 'success'
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                            : 'bg-rose-50 border-rose-200 text-rose-800'
                                    }`}
                                >
                                    {feedbackMsg.type === 'success' ? (
                                        <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                                    ) : (
                                        <AlertTriangle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                                    )}
                                    <span className="flex-1 leading-relaxed">{feedbackMsg.text}</span>
                                </div>
                            )}

                            {/* 1. Katim & Tanggal */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div ref={katimDropdownRef} className="relative">
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Ketua Tim (Katim) <span className="text-rose-500">*</span>
                                    </label>
                                    <button
                                        type="button"
                                        disabled={loadingKatim}
                                        onClick={() => setKatimDropdownOpen((prev) => !prev)}
                                        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-left focus:border-sky-600 focus:outline-none disabled:opacity-60"
                                    >
                                        <span className={`truncate ${selectedKatim ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                                            {loadingKatim
                                                ? 'Memuat daftar Katim...'
                                                : selectedKatim
                                                  ? selectedKatim.name
                                                  : '-- Cari & Pilih Ketua Tim --'}
                                        </span>
                                        <ChevronDown
                                            size={15}
                                            className={`shrink-0 text-slate-400 transition-transform ${katimDropdownOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    {katimDropdownOpen && (
                                        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                                            <div className="p-2 border-b border-slate-100 bg-slate-50/80">
                                                <div className="relative">
                                                    <Search
                                                        size={13}
                                                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                                    />
                                                    <input
                                                        ref={katimSearchInputRef}
                                                        type="text"
                                                        value={katimSearchQuery}
                                                        onChange={(e) => setKatimSearchQuery(e.target.value)}
                                                        placeholder="Ketik nama Ketua Tim..."
                                                        className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-sky-600 focus:outline-none"
                                                    />
                                                    {katimSearchQuery && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setKatimSearchQuery('');
                                                                katimSearchInputRef.current?.focus();
                                                            }}
                                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                                        >
                                                            <X size={13} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                                                {filteredKatim.length === 0 ? (
                                                    <div className="p-3 text-center text-slate-400 text-xs">
                                                        Ketua Tim tidak ditemukan.
                                                    </div>
                                                ) : (
                                                    filteredKatim.map((kt) => {
                                                        const isSelected = kt.id === katimId;
                                                        return (
                                                            <button
                                                                key={kt.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    setKatimId(kt.id);
                                                                    setKatimDropdownOpen(false);
                                                                    setKatimSearchQuery('');
                                                                }}
                                                                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition ${
                                                                    isSelected
                                                                        ? 'bg-sky-50 text-sky-800 font-bold'
                                                                        : 'text-slate-700 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="truncate">{kt.name}</div>
                                                                    {kt.subtitle && (
                                                                        <div className="text-[10px] text-slate-400 font-normal truncate">
                                                                            {kt.subtitle}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                {isSelected && (
                                                                    <CheckCircle2
                                                                        size={14}
                                                                        className="shrink-0 text-sky-600"
                                                                    />
                                                                )}
                                                            </button>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Tanggal Permintaan <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        value={tanggal}
                                        onChange={(e) => setTanggal(e.target.value)}
                                        required
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                                    />
                                </div>
                            </div>

                            {/* 2. Tambah Barang Lain (Ketik / Scan QR) */}
                            <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-sky-900">
                                        Tambah Barang {config.label} Lainnya (Opsional)
                                    </span>
                                    <span className="text-[10px] text-sky-700">
                                        Bisa ketik atau scan QR
                                    </span>
                                </div>

                                <div className="flex items-center gap-2" ref={searchContainerRef}>
                                    <div className="relative flex-1">
                                        <Search
                                            size={14}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                        />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onFocus={() => setDropdownOpen(true)}
                                            onChange={(e) => {
                                                setSearchQuery(e.target.value);
                                                setDropdownOpen(true);
                                            }}
                                            placeholder={`Ketik nama atau kode ${config.label.toLowerCase()}...`}
                                            className="w-full rounded-xl border border-sky-200 bg-white pl-8 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-sky-600 focus:outline-none"
                                        />
                                        {isSearching && (
                                            <Loader2
                                                size={14}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-sky-600"
                                            />
                                        )}

                                        {/* Dropdown Hasil Pencarian */}
                                        {dropdownOpen && searchQuery.trim().length > 0 && (
                                            <div className="absolute left-0 right-0 top-full mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl z-40 divide-y divide-slate-100">
                                                {isSearching ? (
                                                    <div className="p-3 text-center text-slate-400">
                                                        Mencari barang...
                                                    </div>
                                                ) : searchResults.length === 0 ? (
                                                    <div className="p-3 text-center text-slate-400">
                                                        Barang tidak ditemukan pada kategori {config.label}.
                                                    </div>
                                                ) : (
                                                    searchResults.map((item) => {
                                                        const outOfStock = item.stock <= 0;
                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                disabled={outOfStock}
                                                                onClick={() => handleAddItemToCart(item)}
                                                                className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition ${
                                                                    outOfStock
                                                                        ? 'opacity-50 cursor-not-allowed bg-slate-50'
                                                                        : 'hover:bg-sky-50'
                                                                }`}
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="font-semibold text-slate-800 truncate">
                                                                        {item.name}
                                                                    </div>
                                                                    <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                                                                        {(item.kode_baru || item.code) && (
                                                                            <span className="font-mono text-sky-700">
                                                                                {item.kode_baru || item.code}
                                                                            </span>
                                                                        )}
                                                                        <span>
                                                                            Stok: <strong>{item.stock}</strong> {item.satuan || ''}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <span
                                                                    className={`text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-md ${
                                                                        outOfStock
                                                                            ? 'bg-rose-50 text-rose-600'
                                                                            : 'bg-sky-100 text-sky-700'
                                                                    }`}
                                                                >
                                                                    {outOfStock ? 'Habis' : '+ Tambah'}
                                                                </span>
                                                            </button>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setScannerOpen(true)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs shrink-0 transition-colors"
                                        title="Scan QR barang lain untuk ditambahkan"
                                    >
                                        <QrCode size={15} />
                                        <span>Scan QR</span>
                                    </button>
                                </div>
                            </div>

                            {/* 3. Daftar Barang yang Akan Diajukan */}
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-bold text-slate-900">
                                        Daftar Barang Diajukan ({cartItems.length})
                                    </h4>
                                </div>

                                {cartItems.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-slate-500">
                                        Belum ada barang di daftar. Cari atau scan QR barang yang tersedia untuk ditambahkan.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {cartItems.map((item) => (
                                            <div
                                                key={item.id}
                                                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 leading-snug">
                                                            {item.name}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                                                            {(item.kode_baru || item.code) && (
                                                                <span className="font-mono bg-slate-100 px-1.5 py-0.2 rounded text-slate-700">
                                                                    {item.kode_baru || item.code}
                                                                </span>
                                                            )}
                                                            <span>
                                                                Stok tersedia:{' '}
                                                                <strong className="text-emerald-700">
                                                                    {item.stock} {item.satuan || ''}
                                                                </strong>
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveItem(item.id)}
                                                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
                                                        title="Hapus barang ini"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                                    <div className="sm:col-span-4 flex items-center gap-1.5">
                                                        <span className="text-[11px] font-semibold text-slate-600 mr-1">
                                                            Jumlah:
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleUpdateQty(item.id, item.jumlah - 1)
                                                            }
                                                            disabled={item.jumlah <= 1}
                                                            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40"
                                                        >
                                                            <Minus size={12} />
                                                        </button>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            max={item.stock}
                                                            value={item.jumlah}
                                                            onChange={(e) =>
                                                                handleUpdateQty(
                                                                    item.id,
                                                                    parseInt(e.target.value, 10)
                                                                )
                                                            }
                                                            className="w-14 text-center rounded-lg border border-slate-300 py-1 text-xs font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleUpdateQty(item.id, item.jumlah + 1)
                                                            }
                                                            disabled={item.jumlah >= item.stock}
                                                            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40"
                                                        >
                                                            <Plus size={12} />
                                                        </button>
                                                    </div>

                                                    <div className="sm:col-span-8">
                                                        <input
                                                            type="text"
                                                            value={item.keterangan}
                                                            onChange={(e) =>
                                                                handleUpdateKeterangan(
                                                                    item.id,
                                                                    e.target.value
                                                                )
                                                            }
                                                            placeholder="Keterangan / keperluan (opsional)..."
                                                            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-sky-600 focus:outline-none"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="shrink-0 flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting || cartItems.length === 0 || !katimId}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <Loader2 size={14} className="animate-spin" />
                                ) : (
                                    <Send size={14} />
                                )}
                                <span>
                                    {isSubmitting
                                        ? 'Mengajukan...'
                                        : `Ajukan Permintaan (${cartItems.length} Barang)`}
                                </span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Modal Scanner QR untuk Tambah Barang */}
            <PercepatQRScannerModal
                open={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onScan={handleScanAddItem}
            />
        </>
    );
}

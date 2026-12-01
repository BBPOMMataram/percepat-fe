'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import {
    ArrowLeft,
    CheckCircle2,
    XCircle,
    Tag,
    QrCode,
    Printer,
    MapPin,
    Package,
    PenTool,
    Wrench,
    Copy,
    Check,
    Clock,
    ShoppingCart,
} from 'lucide-react';
import api from '@/utils/api';
import LabelStikerModal, { LabelStikerItem } from '@/components/percepat-new/label/LabelStikerModal';
import QuickPermintaanModal from '@/components/percepat-new/detail/QuickPermintaanModal';

dayjs.locale('id');

export type InventoryDetailCategory = 'atk' | 'suku-cadang' | 'perlengkapan';

interface InventoryDetail {
    id: number;
    name: string;
    code?: string | null;
    kode_baru?: string | null;
    stock: number;
    satuan?: string | null;
    letak?: string | null;
    created_at?: string;
    updated_at?: string;
}

const CATEGORY_META: Record<
    InventoryDetailCategory,
    { label: string; badgeClass: string; Icon: any; defaultSatuan: string }
> = {
    atk: {
        label: 'ATK',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        Icon: PenTool,
        defaultSatuan: 'Pcs',
    },
    'suku-cadang': {
        label: 'Suku Cadang',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        Icon: Wrench,
        defaultSatuan: 'Unit',
    },
    perlengkapan: {
        label: 'Perlengkapan Kebersihan',
        badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
        Icon: Package,
        defaultSatuan: 'Pcs',
    },
};

export default function DetailInventoryItem({ category }: { category: InventoryDetailCategory }) {
    const params = useParams();
    const id = params?.id as string;
    const meta = CATEGORY_META[category];
    const CategoryIcon = meta.Icon;

    const [data, setData] = useState<InventoryDetail | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [labelModalOpen, setLabelModalOpen] = useState<boolean>(false);
    const [permintaanModalOpen, setPermintaanModalOpen] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);

    useEffect(() => {
        if (!id) return;

        setLoading(true);
        const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT || '';
        api.get(`${backendBase}/api/v1/detail/${category}/${id}`)
            .then((res: any) => {
                setData(res.data);
                setError(null);
            })
            .catch((err: any) => {
                console.error(err);
                setError(`Data ${meta.label} tidak ditemukan atau terjadi kesalahan server.`);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [category, id, meta.label]);

    const handleCopyLink = () => {
        if (typeof window !== 'undefined') {
            navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    if (loading) {
        return (
            <div className="max-w-5xl mx-auto py-12 px-4 bg-slate-50 min-h-screen">
                <div className="animate-pulse space-y-6">
                    <div className="h-6 bg-slate-200 rounded w-1/4"></div>
                    <div className="h-12 bg-slate-200 rounded w-3/4"></div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="h-40 bg-slate-200 rounded-2xl"></div>
                        <div className="h-40 bg-slate-200 rounded-2xl"></div>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="max-w-2xl mx-auto py-16 px-4 text-center">
                <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <XCircle size={32} />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                    {meta.label} Tidak Ditemukan
                </h1>
                <p className="text-slate-500 mb-6">
                    {error || `Data ${meta.label} dengan kode ini tidak tersedia di database.`}
                </p>
                <Link
                    href="/percepat-new"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-medium shadow-sm transition-colors"
                >
                    <ArrowLeft size={16} /> Kembali ke Beranda Percepat
                </Link>
            </div>
        );
    }

    const displayCode = data.kode_baru || data.code || `${category.toUpperCase()}-${data.id}`;
    const displaySatuan = data.satuan || meta.defaultSatuan;
    const stockCount = Number(data.stock ?? 0);

    const labelItem: LabelStikerItem = {
        id: data.id,
        name: data.name,
        code: data.code || undefined,
        kode_baru: data.kode_baru || undefined,
        letak: data.letak || undefined,
        satuan: displaySatuan,
        category,
        isFromMaster: true,
    };

    return (
        <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 text-slate-800">
            <div className="max-w-5xl mx-auto">
                {/* Top Navigation & Breadcrumb */}
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Link
                            href="/percepat-new"
                            className="flex items-center gap-1.5 hover:text-sky-600 transition-colors font-medium text-slate-600"
                        >
                            <ArrowLeft size={16} /> Beranda Percepat
                        </Link>
                        <span>/</span>
                        <span className="text-slate-700 font-medium">{meta.label}</span>
                        <span>/</span>
                        <span className="text-slate-400 truncate max-w-[200px]">#{data.id}</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 shadow-xs transition-colors"
                            title="Salin Link Halaman Ini"
                        >
                            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            {copied ? 'Tersalin!' : 'Salin URL'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setPermintaanModalOpen(true)}
                            disabled={stockCount <= 0}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <ShoppingCart size={15} />
                            {stockCount > 0 ? 'Ajukan Permintaan' : 'Stok Habis'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setLabelModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors"
                        >
                            <QrCode size={15} />
                            Cetak Label Barang
                        </button>
                    </div>
                </div>

                {/* Main Title Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm mb-6 relative overflow-hidden">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 relative z-10">
                        <div className="space-y-3 flex-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${meta.badgeClass}`}>
                                    <CategoryIcon size={14} />
                                    {meta.label}
                                </span>

                                {stockCount > 0 ? (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 size={14} /> Stok Tersedia
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                                        <XCircle size={14} /> Stok Habis
                                    </span>
                                )}
                            </div>

                            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                                {data.name}
                            </h1>

                            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-500 pt-1">
                                <div className="flex items-center gap-1.5 font-mono bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700 font-semibold border border-slate-200/80">
                                    <Tag size={14} className="text-sky-600" />
                                    Kode {meta.label}: {displayCode}
                                </div>
                            </div>
                        </div>

                        {/* Stock counter highlight */}
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-right shrink-0 min-w-[210px]">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                Sisa Stok {meta.label}
                            </div>
                            <div className="flex items-baseline justify-end gap-1.5">
                                <span className={`text-4xl font-black ${stockCount > 0 ? 'text-sky-600' : 'text-red-500'}`}>
                                    {stockCount}
                                </span>
                                <span className="text-sm font-bold text-slate-700">
                                    {displaySatuan}
                                </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                                {stockCount > 0 ? 'Tersedia di gudang persediaan' : 'Stok kosong di persediaan'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Grid Information Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                            <span className="p-2.5 bg-sky-50 text-sky-600 rounded-xl border border-sky-100">
                                <MapPin size={20} />
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                Lokasi / Letak Penyimpanan
                            </span>
                        </div>
                        <div>
                            <div className="text-xl font-black text-slate-900">
                                {data.letak || 'Belum Ditentukan'}
                            </div>
                            <div className="text-xs font-medium text-slate-500 mt-1">
                                Rak / area penyimpanan barang di gudang
                            </div>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                            <span className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                                <Clock size={20} />
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                Pembaruan Terakhir
                            </span>
                        </div>
                        <div>
                            <div className="text-xl font-black text-slate-900">
                                {data.updated_at ? dayjs(data.updated_at).format('DD MMMM YYYY') : '-'}
                            </div>
                            <div className="text-xs font-medium text-slate-500 mt-1">
                                {data.updated_at ? dayjs(data.updated_at).format('HH:mm [WITA]') : 'Informasi stok terkini'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sticker Label Banner */}
                <div className="bg-gradient-to-r from-sky-600 to-blue-700 text-white rounded-2xl p-6 sm:p-7 shadow-sm">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                        <div className="space-y-2 text-center sm:text-left max-w-xl">
                            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-white/20 backdrop-blur-xs rounded-full text-xs font-bold uppercase tracking-wider">
                                <QrCode size={14} /> Label Barcode {meta.label}
                            </div>
                            <h2 className="text-xl font-extrabold tracking-tight">
                                Cetak Label Inventaris Gudang
                            </h2>
                            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                                Memuat QR Code yang mengarah ke halaman informasi stok barang ini untuk memudahkan pengecekan dan opname.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setLabelModalOpen(true)}
                            className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-sky-700 font-bold shadow-sm transition-colors inline-flex items-center gap-2 shrink-0 text-sm"
                        >
                            <Printer size={16} />
                            Tampilkan &amp; Cetak Label
                        </button>
                    </div>
                </div>

                {/* Sticker Modal */}
                <LabelStikerModal
                    isOpen={labelModalOpen}
                    onClose={() => setLabelModalOpen(false)}
                    item={labelItem}
                />

                {/* Quick Permintaan Modal */}
                <QuickPermintaanModal
                    isOpen={permintaanModalOpen}
                    onClose={() => setPermintaanModalOpen(false)}
                    category={category}
                    initialItem={{
                        id: data.id,
                        name: data.name,
                        code: data.code || null,
                        kode_baru: data.kode_baru || null,
                        satuan: displaySatuan,
                        letak: data.letak || null,
                        stock: stockCount,
                    }}
                />
            </div>
        </div>
    );
}

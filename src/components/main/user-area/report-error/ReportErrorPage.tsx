"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
    AlertCircle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Image as ImageIcon,
    MessageSquarePlus,
    Pencil,
    Plus,
    Search,
    Trash2,
    Upload,
    X,
    Wrench,
} from "lucide-react";
import api from "@/utils/axios";
import { showAlert } from "@/features/alertSlice";
import type { User } from "@/types/auth";

interface SiteOption {
    id: number;
    name: string;
    link?: string;
}

interface ErrorReportItem {
    id: number;
    user_id: string;
    site_id: number | null;
    module_name: string;
    description: string;
    screenshot_path: string | null;
    screenshot_url: string | null;
    screenshots?: string[] | null;
    screenshot_urls?: string[];
    status: "open" | "in_progress" | "resolved";
    admin_note: string | null;
    created_at: string;
    updated_at: string;
    user?: {
        id: string;
        name: string;
        call_name?: string | null;
        email?: string | null;
    } | null;
    site?: {
        id: number;
        name: string;
    } | null;
}

const MAX_SCREENSHOTS = 5;

function getReportScreenshots(item: ErrorReportItem): string[] {
    if (Array.isArray(item.screenshot_urls) && item.screenshot_urls.length > 0) {
        return item.screenshot_urls;
    }
    return item.screenshot_url ? [item.screenshot_url] : [];
}

const STATUS_META: Record<
    string,
    { label: string; className: string; icon: typeof Clock }
> = {
    open: {
        label: "Menunggu",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        icon: Clock,
    },
    in_progress: {
        label: "Diproses",
        className: "bg-blue-50 text-[#005baa] border-blue-200",
        icon: Wrench,
    },
    resolved: {
        label: "Selesai",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: CheckCircle2,
    },
};

function formatDateTime(iso: string): string {
    try {
        return new Date(iso).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return iso;
    }
}

export default function ReportErrorPage({ user }: { user: User }) {
    const dispatch = useDispatch();
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [reports, setReports] = useState<ErrorReportItem[]>([]);
    const [sites, setSites] = useState<SiteOption[]>([]);
    const [loading, setLoading] = useState(true);

    // Filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [filterModule, setFilterModule] = useState("all");
    const [filterStatus, setFilterStatus] = useState("all");

    // Modal Create/Edit state (mendukung banyak screenshot sekaligus)
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<ErrorReportItem | null>(null);
    const [selectedSiteKey, setSelectedSiteKey] = useState<string>("");
    const [customModuleName, setCustomModuleName] = useState("");
    const [description, setDescription] = useState("");
    const [existingScreenshots, setExistingScreenshots] = useState<string[]>([]);
    const [newScreenshotFiles, setNewScreenshotFiles] = useState<File[]>([]);
    const [newScreenshotPreviews, setNewScreenshotPreviews] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Modal Preview (Galeri) & Delete state
    const [previewGallery, setPreviewGallery] = useState<{ urls: string[]; index: number } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ErrorReportItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Modal Tambah Keluhan Lanjutan (untuk laporan Selesai jika eror yang sama terulang)
    const [followUpTarget, setFollowUpTarget] = useState<ErrorReportItem | null>(null);
    const [followUpDesc, setFollowUpDesc] = useState("");
    const [followUpFiles, setFollowUpFiles] = useState<File[]>([]);
    const [followUpPreviews, setFollowUpPreviews] = useState<string[]>([]);
    const [followUpError, setFollowUpError] = useState<string | null>(null);
    const [submittingFollowUp, setSubmittingFollowUp] = useState(false);
    const followUpFileRef = useRef<HTMLInputElement | null>(null);

    const fetchSites = useCallback(async () => {
        try {
            const res = await api.get(`${authUrl}/api/site`);
            const raw = res.data?.data ?? res.data;
            if (Array.isArray(raw)) {
                setSites(
                    raw.map((s: any) => ({
                        id: Number(s.id),
                        name: String(s.name || ""),
                        link: s.link || "",
                    }))
                );
            }
        } catch (err) {
            console.error("Gagal memuat daftar aplikasi/modul:", err);
        }
    }, [authUrl]);

    const fetchReports = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${authUrl}/api/error-reports`);
            setReports(Array.isArray(res.data?.data) ? res.data.data : []);
        } catch (err: any) {
            console.error("Gagal memuat laporan eror:", err);
            const msg =
                err?.response?.data?.message ||
                "Gagal memuat data laporan eror.";
            dispatch(showAlert({ type: "error", message: "Gagal Memuat", description: msg }));
        } finally {
            setLoading(false);
        }
    }, [authUrl, dispatch]);

    useEffect(() => {
        fetchSites();
        fetchReports();
    }, [fetchSites, fetchReports]);

    const revokeUrls = (urls: string[]) => {
        urls.forEach((u) => {
            if (u.startsWith("blob:")) URL.revokeObjectURL(u);
        });
    };

    const openFollowUpModal = (item: ErrorReportItem) => {
        revokeUrls(followUpPreviews);
        setFollowUpTarget(item);
        setFollowUpDesc("");
        setFollowUpFiles([]);
        setFollowUpPreviews([]);
        setFollowUpError(null);
        if (followUpFileRef.current) followUpFileRef.current.value = "";
    };

    const closeFollowUpModal = () => {
        if (submittingFollowUp) return;
        revokeUrls(followUpPreviews);
        setFollowUpTarget(null);
        setFollowUpDesc("");
        setFollowUpFiles([]);
        setFollowUpPreviews([]);
        setFollowUpError(null);
    };

    const handleSelectFollowUpFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length === 0) return;

        const remaining = MAX_SCREENSHOTS - followUpFiles.length;
        if (remaining <= 0) {
            setFollowUpError(`Maksimal ${MAX_SCREENSHOTS} gambar per pengiriman.`);
            if (followUpFileRef.current) followUpFileRef.current.value = "";
            return;
        }

        const validFiles: File[] = [];
        const validPreviews: string[] = [];
        for (const file of picked.slice(0, remaining)) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                setFollowUpError("Format screenshot harus JPG, PNG, atau WEBP.");
                continue;
            }
            if (file.size > 5 * 1024 * 1024) {
                setFollowUpError("Ukuran tiap file screenshot maksimal 5 MB.");
                continue;
            }
            validFiles.push(file);
            validPreviews.push(URL.createObjectURL(file));
        }

        if (validFiles.length > 0) {
            setFollowUpError(
                picked.length > remaining
                    ? `Maksimal ${MAX_SCREENSHOTS} gambar. Hanya ${validFiles.length} gambar pertama yang ditambahkan.`
                    : null
            );
            setFollowUpFiles((prev) => [...prev, ...validFiles]);
            setFollowUpPreviews((prev) => [...prev, ...validPreviews]);
        }
        if (followUpFileRef.current) followUpFileRef.current.value = "";
    };

    const handleRemoveFollowUpFile = (idx: number) => {
        const target = followUpPreviews[idx];
        if (target && target.startsWith("blob:")) URL.revokeObjectURL(target);
        setFollowUpFiles((prev) => prev.filter((_, i) => i !== idx));
        setFollowUpPreviews((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleSubmitFollowUp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!followUpTarget || submittingFollowUp) return;
        const cleanDesc = followUpDesc.trim();
        if (cleanDesc.length < 5) {
            setFollowUpError("Uraian keluhan tambahan minimal 5 karakter.");
            return;
        }

        const fd = new FormData();
        fd.append("description", cleanDesc);
        followUpFiles.forEach((f) => fd.append("screenshots[]", f));

        setSubmittingFollowUp(true);
        setFollowUpError(null);
        try {
            const res = await api.post(
                `${authUrl}/api/error-reports/${followUpTarget.id}/follow-up`,
                fd,
                { headers: { "Content-Type": "multipart/form-data" } }
            );
            const updated: ErrorReportItem | undefined = res.data?.data;
            if (updated) {
                setReports((prev) =>
                    prev.map((r) => (r.id === updated.id ? updated : r))
                );
            } else {
                await fetchReports();
            }
            dispatch(
                showAlert({
                    type: "success",
                    message: "Keluhan Lanjutan Terkirim",
                    description:
                        "Keluhan tambahan berhasil dikirim dan laporan kembali menunggu respon Administrator.",
                })
            );
            revokeUrls(followUpPreviews);
            setFollowUpTarget(null);
            setFollowUpDesc("");
            setFollowUpFiles([]);
            setFollowUpPreviews([]);
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                "Gagal mengirim keluhan lanjutan.";
            setFollowUpError(msg);
        } finally {
            setSubmittingFollowUp(false);
        }
    };

    const moduleFilterOptions = useMemo(() => {
        const names = new Set<string>();
        reports.forEach((r) => {
            if (r.module_name) names.add(r.module_name);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [reports]);

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return reports.filter((item) => {
            if (filterStatus !== "all" && item.status !== filterStatus) return false;
            if (filterModule !== "all" && item.module_name !== filterModule) return false;
            if (q) {
                const hay = [
                    item.module_name,
                    item.description,
                    item.admin_note,
                    item.user?.name,
                    item.user?.call_name,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [reports, searchQuery, filterModule, filterStatus]);

    const resetForm = () => {
        revokeUrls(newScreenshotPreviews);
        setEditingItem(null);
        setSelectedSiteKey("");
        setCustomModuleName("");
        setDescription("");
        setExistingScreenshots([]);
        setNewScreenshotFiles([]);
        setNewScreenshotPreviews([]);
        setFormError(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const openCreateModal = () => {
        resetForm();
        setModalOpen(true);
    };

    const openEditModal = (item: ErrorReportItem) => {
        resetForm();
        setEditingItem(item);
        if (item.site_id) {
            setSelectedSiteKey(`site:${item.site_id}`);
        } else if (item.module_name === "Portal SIMANDALIKA (Umum)") {
            setSelectedSiteKey("portal");
        } else {
            setSelectedSiteKey("other");
            setCustomModuleName(item.module_name || "");
        }
        setDescription(item.description || "");
        setExistingScreenshots(getReportScreenshots(item));
        setModalOpen(true);
    };

    const closeModal = () => {
        if (submitting) return;
        setModalOpen(false);
        resetForm();
    };

    const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length === 0) return;

        const currentTotal = existingScreenshots.length + newScreenshotFiles.length;
        const remaining = MAX_SCREENSHOTS - currentTotal;
        if (remaining <= 0) {
            setFormError(`Maksimal ${MAX_SCREENSHOTS} gambar screenshot per laporan.`);
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        const validFiles: File[] = [];
        const validPreviews: string[] = [];
        for (const file of picked.slice(0, remaining)) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                setFormError("Format screenshot harus JPG, PNG, atau WEBP.");
                continue;
            }
            if (file.size > 5 * 1024 * 1024) {
                setFormError("Ukuran tiap file screenshot maksimal 5 MB.");
                continue;
            }
            validFiles.push(file);
            validPreviews.push(URL.createObjectURL(file));
        }

        if (validFiles.length > 0) {
            setFormError(
                picked.length > remaining
                    ? `Maksimal ${MAX_SCREENSHOTS} gambar. Hanya ${validFiles.length} gambar pertama yang ditambahkan.`
                    : null
            );
            setNewScreenshotFiles((prev) => [...prev, ...validFiles]);
            setNewScreenshotPreviews((prev) => [...prev, ...validPreviews]);
        }
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleRemoveExistingScreenshot = (idx: number) => {
        setExistingScreenshots((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleRemoveNewScreenshot = (idx: number) => {
        const target = newScreenshotPreviews[idx];
        if (target && target.startsWith("blob:")) URL.revokeObjectURL(target);
        setNewScreenshotFiles((prev) => prev.filter((_, i) => i !== idx));
        setNewScreenshotPreviews((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        let siteId: string | null = null;
        let moduleName = "";

        if (!selectedSiteKey) {
            setFormError("Silakan pilih aplikasi/modul yang mengalami kendala.");
            return;
        }

        if (selectedSiteKey.startsWith("site:")) {
            siteId = selectedSiteKey.replace("site:", "");
            const matched = sites.find((s) => String(s.id) === siteId);
            moduleName = matched?.name || "";
        } else if (selectedSiteKey === "portal") {
            moduleName = "Portal SIMANDALIKA (Umum)";
        } else {
            moduleName = customModuleName.trim();
            if (!moduleName) {
                setFormError("Tuliskan nama aplikasi atau modul yang dilaporkan.");
                return;
            }
        }

        const cleanDesc = description.trim();
        if (cleanDesc.length < 5) {
            setFormError("Uraian kendala minimal 5 karakter.");
            return;
        }

        const fd = new FormData();
        if (siteId) fd.append("site_id", siteId);
        fd.append("module_name", moduleName);
        fd.append("description", cleanDesc);

        if (editingItem) {
            if (existingScreenshots.length === 0 && newScreenshotFiles.length === 0) {
                fd.append("remove_screenshot", "1");
            } else {
                existingScreenshots.forEach((url) => fd.append("keep_screenshots[]", url));
            }
        }
        newScreenshotFiles.forEach((f) => fd.append("screenshots[]", f));

        setSubmitting(true);
        try {
            if (editingItem) {
                const res = await api.post(
                    `${authUrl}/api/error-reports/${editingItem.id}`,
                    fd,
                    { headers: { "Content-Type": "multipart/form-data" } }
                );
                const updated: ErrorReportItem | undefined = res.data?.data;
                if (updated) {
                    setReports((prev) =>
                        prev.map((r) => (r.id === updated.id ? updated : r))
                    );
                } else {
                    await fetchReports();
                }
                dispatch(
                    showAlert({
                        type: "success",
                        message: "Laporan Diperbarui",
                        description: "Perubahan laporan eror berhasil disimpan.",
                    })
                );
            } else {
                const res = await api.post(`${authUrl}/api/error-reports`, fd, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                const created: ErrorReportItem | undefined = res.data?.data;
                if (created) {
                    setReports((prev) => [created, ...prev]);
                } else {
                    await fetchReports();
                }
                dispatch(
                    showAlert({
                        type: "success",
                        message: "Laporan Terkirim",
                        description: "Laporan eror berhasil dicatat. Terima kasih atas masukan Anda.",
                    })
                );
            }
            setModalOpen(false);
            resetForm();
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                "Gagal menyimpan laporan eror. Silakan coba lagi.";
            setFormError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        try {
            await api.delete(`${authUrl}/api/error-reports/${deleteTarget.id}`);
            setReports((prev) => prev.filter((r) => r.id !== deleteTarget.id));
            setDeleteTarget(null);
            dispatch(
                showAlert({
                    type: "success",
                    message: "Laporan Dihapus",
                    description: "Laporan eror berhasil dihapus.",
                })
            );
        } catch (err: any) {
            const msg =
                err?.response?.data?.message || "Gagal menghapus laporan eror.";
            dispatch(showAlert({ type: "error", message: "Gagal Menghapus", description: msg }));
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-6 select-text">
            {/* Header Section */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
                <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                        <AlertCircle className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                            Laporan Eror Aplikasi
                        </h1>
                        <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                            Laporkan kendala atau bug pada aplikasi/modul Portal SIMANDALIKA beserta screenshot pendukung.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#00448a] cursor-pointer"
                >
                    <Plus className="h-4 w-4" />
                    <span>Buat Laporan Eror</span>
                </button>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari kendala atau nama modul..."
                        className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    />
                </div>

                <select
                    value={filterModule}
                    onChange={(e) => setFilterModule(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                >
                    <option value="all">Semua Aplikasi / Modul</option>
                    {moduleFilterOptions.map((mod) => (
                        <option key={mod} value={mod}>
                            {mod}
                        </option>
                    ))}
                </select>

                <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                >
                    <option value="all">Semua Status</option>
                    <option value="open">Menunggu</option>
                    <option value="in_progress">Diproses</option>
                    <option value="resolved">Selesai</option>
                </select>

                <span className="ml-auto text-xs text-slate-500">
                    Total: <strong className="text-slate-800">{filteredReports.length}</strong> laporan
                </span>
            </div>

            {/* Tabel Laporan Eror */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                                <th className="w-12 px-4 py-3 text-center">No</th>
                                <th className="px-4 py-3">Aplikasi / Modul</th>
                                <th className="px-4 py-3">Kendala</th>
                                <th className="px-4 py-3 text-center">Screenshot</th>
                                <th className="px-4 py-3 text-center">Status</th>
                                <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                                <th className="px-4 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-12 text-center text-slate-400"
                                    >
                                        Memuat data laporan eror...
                                    </td>
                                </tr>
                            ) : filteredReports.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-12 text-center text-slate-400"
                                    >
                                        <div className="flex flex-col items-center gap-2">
                                            <AlertCircle className="h-7 w-7 text-slate-300" />
                                            <p className="font-semibold text-slate-500">
                                                Belum ada laporan eror
                                            </p>
                                            <p className="text-[11px] text-slate-400">
                                                Klik tombol &ldquo;Buat Laporan Eror&rdquo; untuk melaporkan kendala aplikasi.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredReports.map((item, idx) => {
                                    const meta = STATUS_META[item.status] || STATUS_META.open;
                                    const StatusIcon = meta.icon;
                                    const isOwner = String(item.user_id) === String(user.id);
                                    const hasFollowUp = String(item.description || "").includes(
                                        "[Keluhan Lanjutan"
                                    );
                                    const isResponded =
                                        item.status !== "open" ||
                                        Boolean(item.admin_note && item.admin_note.trim() !== "") ||
                                        hasFollowUp;
                                    const canEdit = isOwner && item.status !== "resolved";
                                    const canDelete = isOwner && !isResponded;
                                    const canFollowUp = isOwner && item.status === "resolved";

                                    return (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-slate-50/70 transition-colors align-top"
                                        >
                                            <td className="px-4 py-3.5 text-center font-mono text-slate-400">
                                                {idx + 1}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="inline-flex rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-bold text-[#005baa] whitespace-nowrap">
                                                    {item.module_name}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 max-w-md">
                                                <p className="whitespace-pre-line leading-relaxed text-slate-800">
                                                    {item.description}
                                                </p>
                                                {item.admin_note && (
                                                    <div className="mt-2 rounded-lg bg-blue-50/60 border border-blue-100 px-2.5 py-1.5 text-[11px] text-slate-700">
                                                        <strong className="text-[#005baa]">Respon Administrator:</strong>{" "}
                                                        {item.admin_note}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                {(() => {
                                                    const imgs = getReportScreenshots(item);
                                                    if (imgs.length === 0) {
                                                        return (
                                                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                                                                <ImageIcon className="h-3.5 w-3.5" />
                                                                -
                                                            </span>
                                                        );
                                                    }
                                                    return (
                                                        <div className="inline-flex items-center justify-center gap-1.5">
                                                            {imgs.slice(0, 2).map((url, imgIdx) => (
                                                                <button
                                                                    key={`${item.id}-img-${imgIdx}`}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPreviewGallery({ urls: imgs, index: imgIdx })
                                                                    }
                                                                    className="group relative inline-block overflow-hidden rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
                                                                    title={`Lihat screenshot ${imgIdx + 1} dari ${imgs.length}`}
                                                                >
                                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                    <img
                                                                        src={url}
                                                                        alt={`Screenshot ${imgIdx + 1}`}
                                                                        className="h-12 w-14 object-cover transition group-hover:scale-105"
                                                                    />
                                                                    {imgIdx === 1 && imgs.length > 2 && (
                                                                        <span className="absolute inset-0 flex items-center justify-center bg-slate-900/65 text-xs font-extrabold text-white">
                                                                            +{imgs.length - 2}
                                                                        </span>
                                                                    )}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${meta.className}`}
                                                >
                                                    <StatusIcon className="h-3 w-3" />
                                                    {meta.label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                                                {formatDateTime(item.created_at)}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                {canEdit ? (
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition cursor-pointer"
                                                            title="Edit laporan / tambah keluhan atau foto"
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                            <span>Edit</span>
                                                        </button>
                                                        {canDelete && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setDeleteTarget(item)}
                                                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                                                                title="Hapus laporan"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                <span>Hapus</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : canFollowUp ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => openFollowUpModal(item)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#005baa] hover:bg-blue-100 transition cursor-pointer whitespace-nowrap"
                                                        title="Tambahkan keluhan lanjutan jika eror yang sama masih terjadi"
                                                    >
                                                        <MessageSquarePlus className="h-3.5 w-3.5" />
                                                        <span>Tambah Keluhan</span>
                                                    </button>
                                                ) : (
                                                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                                                        {item.status === "open"
                                                            ? "Menunggu Respon"
                                                            : "Sudah Direspon"}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Buat / Edit Laporan Eror */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeModal();
                    }}
                >
                    <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    {editingItem ? "Edit Laporan Eror" : "Buat Laporan Eror Baru"}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Pilih aplikasi/modul dan jelaskan kendala yang ditemukan.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
                            {formError && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                                    {formError}
                                </div>
                            )}

                            {/* Pilih Aplikasi / Modul */}
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">
                                    Aplikasi / Modul <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={selectedSiteKey}
                                    onChange={(e) => setSelectedSiteKey(e.target.value)}
                                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                    required
                                >
                                    <option value="">-- Pilih Aplikasi / Modul --</option>
                                    {sites.map((site) => (
                                        <option key={site.id} value={`site:${site.id}`}>
                                            {site.name}
                                        </option>
                                    ))}
                                    <option value="portal">Portal SIMANDALIKA (Umum)</option>
                                    <option value="other">Lainnya...</option>
                                </select>
                            </div>

                            {selectedSiteKey === "other" && (
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1.5">
                                        Nama Aplikasi / Modul Lainnya{" "}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={customModuleName}
                                        onChange={(e) => setCustomModuleName(e.target.value)}
                                        placeholder="Contoh: Halaman Login / Profile / Modul lainnya"
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                        required
                                    />
                                </div>
                            )}

                            {/* Kendala */}
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">
                                    Kendala / Deskripsi Eror{" "}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Jelaskan halaman yang diakses, langkah yang dilakukan, dan pesan eror/kendala yang muncul..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                    required
                                />
                            </div>

                            {/* Screenshot (Opsional, Bisa Banyak Gambar) */}
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <label className="block font-semibold text-slate-700">
                                        Screenshot Bukti{" "}
                                        <span className="font-normal text-slate-400">
                                            (Opsional, maks. {MAX_SCREENSHOTS} gambar • 5 MB/gambar)
                                        </span>
                                    </label>
                                    <span className="text-[11px] font-bold text-slate-500">
                                        {existingScreenshots.length + newScreenshotFiles.length}/{MAX_SCREENSHOTS}
                                    </span>
                                </div>

                                {(existingScreenshots.length > 0 || newScreenshotPreviews.length > 0) && (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-2.5">
                                        {existingScreenshots.map((url, idx) => (
                                            <div
                                                key={`exist-${idx}`}
                                                className="relative group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 aspect-[4/3]"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={url}
                                                    alt={`Screenshot tersimpan ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveExistingScreenshot(idx)}
                                                    title="Hapus gambar ini"
                                                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 p-1 text-white shadow hover:bg-rose-700 transition cursor-pointer"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                        {newScreenshotPreviews.map((url, idx) => (
                                            <div
                                                key={`new-${idx}`}
                                                className="relative group overflow-hidden rounded-xl border border-blue-200 bg-blue-50/40 aspect-[4/3]"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={url}
                                                    alt={`Screenshot baru ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <span className="absolute bottom-1.5 left-1.5 rounded bg-[#005baa]/85 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                                    Baru
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveNewScreenshot(idx)}
                                                    title="Hapus gambar ini"
                                                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 p-1 text-white shadow hover:bg-rose-700 transition cursor-pointer"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {existingScreenshots.length + newScreenshotFiles.length < MAX_SCREENSHOTS && (
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 py-5 text-slate-500 hover:border-[#005baa]/50 hover:bg-blue-50/30 hover:text-[#005baa] transition cursor-pointer"
                                    >
                                        <Upload className="h-5 w-5" />
                                        <span className="font-semibold">
                                            {existingScreenshots.length + newScreenshotFiles.length > 0
                                                ? "Tambah gambar screenshot lainnya"
                                                : "Klik untuk unggah screenshot (bisa pilih beberapa gambar)"}
                                        </span>
                                        <span className="text-[11px] text-slate-400">
                                            Format JPG, PNG, WEBP • Maksimal {MAX_SCREENSHOTS} gambar
                                        </span>
                                    </button>
                                )}

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleSelectFiles}
                                    className="hidden"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={closeModal}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-xl bg-[#005baa] px-5 py-2 text-xs font-semibold text-white hover:bg-[#00448a] transition disabled:opacity-60 cursor-pointer"
                                >
                                    {submitting
                                        ? "Menyimpan..."
                                        : editingItem
                                          ? "Simpan Perubahan"
                                          : "Kirim Laporan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tambah Keluhan Lanjutan (Eror Sama Terulang) */}
            {followUpTarget && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeFollowUpModal();
                    }}
                >
                    <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Tambah Keluhan Lanjutan
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Modul <strong>{followUpTarget.module_name}</strong> • Status akan kembali ke Menunggu untuk ditindaklanjuti Administrator.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeFollowUpModal}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitFollowUp} className="p-6 space-y-4 text-xs">
                            {followUpError && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                                    {followUpError}
                                </div>
                            )}

                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Riwayat Laporan Sebelumnya
                                </div>
                                <p className="whitespace-pre-line text-xs text-slate-700 max-h-32 overflow-y-auto">
                                    {followUpTarget.description}
                                </p>
                                {followUpTarget.admin_note && (
                                    <div className="mt-1.5 rounded-lg bg-blue-50/70 border border-blue-100 px-2.5 py-1.5 text-[11px] text-slate-700">
                                        <strong className="text-[#005baa]">Respon Administrator:</strong>{" "}
                                        {followUpTarget.admin_note}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">
                                    Keluhan Tambahan <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    value={followUpDesc}
                                    onChange={(e) => setFollowUpDesc(e.target.value)}
                                    placeholder="Jelaskan bahwa eror yang sama masih muncul atau detail kendala terbaru..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                    required
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <label className="block font-semibold text-slate-700">
                                        Screenshot Terbaru{" "}
                                        <span className="font-normal text-slate-400">
                                            (Opsional, maks. {MAX_SCREENSHOTS} gambar)
                                        </span>
                                    </label>
                                    <span className="text-[11px] font-bold text-slate-500">
                                        {followUpFiles.length}/{MAX_SCREENSHOTS}
                                    </span>
                                </div>

                                {followUpPreviews.length > 0 && (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-2.5">
                                        {followUpPreviews.map((url, idx) => (
                                            <div
                                                key={`fu-${idx}`}
                                                className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 aspect-[4/3]"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={url}
                                                    alt={`Preview screenshot lanjutan ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveFollowUpFile(idx)}
                                                    title="Hapus gambar"
                                                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 p-1 text-white shadow hover:bg-rose-700 transition cursor-pointer"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {followUpFiles.length < MAX_SCREENSHOTS && (
                                    <button
                                        type="button"
                                        onClick={() => followUpFileRef.current?.click()}
                                        className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 py-4 text-slate-500 hover:border-[#005baa]/50 hover:bg-blue-50/30 hover:text-[#005baa] transition cursor-pointer"
                                    >
                                        <Upload className="h-4 w-4" />
                                        <span className="font-semibold">
                                            {followUpFiles.length > 0
                                                ? "Tambah gambar lainnya"
                                                : "Unggah screenshot baru (bisa pilih beberapa gambar)"}
                                        </span>
                                    </button>
                                )}

                                <input
                                    ref={followUpFileRef}
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleSelectFollowUpFiles}
                                    className="hidden"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    disabled={submittingFollowUp}
                                    onClick={closeFollowUpModal}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingFollowUp}
                                    className="rounded-xl bg-[#005baa] px-5 py-2 text-xs font-semibold text-white hover:bg-[#00448a] transition disabled:opacity-60 cursor-pointer"
                                >
                                    {submittingFollowUp ? "Mengirim..." : "Kirim Keluhan Lanjutan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Preview Galeri Screenshot */}
            {previewGallery && previewGallery.urls.length > 0 && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-[2px]"
                    onClick={() => setPreviewGallery(null)}
                >
                    <div
                        className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-2 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setPreviewGallery(null)}
                            className="absolute right-3 top-3 z-10 rounded-full bg-slate-900/75 p-1.5 text-white hover:bg-slate-900 cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        {previewGallery.urls.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPreviewGallery((prev) =>
                                            prev
                                                ? {
                                                      ...prev,
                                                      index:
                                                          (prev.index - 1 + prev.urls.length) %
                                                          prev.urls.length,
                                                  }
                                                : null
                                        )
                                    }
                                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900 cursor-pointer"
                                    title="Gambar sebelumnya"
                                >
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPreviewGallery((prev) =>
                                            prev
                                                ? {
                                                      ...prev,
                                                      index: (prev.index + 1) % prev.urls.length,
                                                  }
                                                : null
                                        )
                                    }
                                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900 cursor-pointer"
                                    title="Gambar berikutnya"
                                >
                                    <ChevronRight className="h-5 w-5" />
                                </button>
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-bold text-white">
                                    {previewGallery.index + 1} / {previewGallery.urls.length}
                                </div>
                            </>
                        )}

                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={previewGallery.urls[previewGallery.index]}
                            alt={`Screenshot ${previewGallery.index + 1}`}
                            className="max-h-[85vh] w-auto rounded-xl object-contain"
                        />
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Hapus Modern */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !deleting) {
                            setDeleteTarget(null);
                        }
                    }}
                >
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                                <AlertCircle className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Hapus Laporan Eror?
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Laporan kendala pada modul{" "}
                                    <strong>{deleteTarget.module_name}</strong> beserta
                                    screenshotnya akan dihapus permanen.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleConfirmDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition disabled:opacity-60 cursor-pointer"
                            >
                                {deleting ? "Menghapus..." : "Ya, Hapus"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

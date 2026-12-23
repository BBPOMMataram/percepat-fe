"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Clock,
    Heart,
    History,
    Lock,
    LockOpen,
    MessageCircle,
    Pencil,
    RefreshCw,
    Repeat2,
    Search,
    Trash2,
    X,
} from "lucide-react";
import api from "@/utils/axios";
import { getUserPhotoUrl } from "@/utils/userPhoto";
import PaginationBar from "@/components/common/PaginationBar";

interface AuditUser {
    id: string;
    name: string;
    call_name?: string | null;
    email?: string | null;
    photo_path?: string | null;
    role?: { level?: string | null } | null;
    employee?: {
        jabatan?: string | null;
        gelar_depan?: string | null;
        gelar_belakang?: string | null;
        fungsi?: { name?: string | null } | null;
    } | null;
}

interface ForumEditHistoryItem {
    id: number;
    target_type: string;
    target_id: number;
    edited_by_user_id: string | null;
    previous_content: string | null;
    new_content: string | null;
    previous_image_urls?: string[];
    new_image_urls?: string[];
    created_at: string;
    editor?: {
        id: string;
        name: string;
        call_name?: string | null;
        email?: string | null;
    } | null;
}

interface AuditCommentItem {
    id: number;
    post_id: number;
    parent_id?: number | null;
    user_id: string;
    content: string;
    created_at: string;
    edited_at?: string | null;
    deleted_at?: string | null;
    is_edited?: boolean;
    is_deleted?: boolean;
    likes_count?: number;
    user?: AuditUser | null;
}

interface AuditPostItem {
    id: number;
    user_id: string;
    content: string;
    image_urls?: string[];
    image_url?: string | null;
    status: "open" | "closed";
    created_at: string;
    updated_at: string;
    edited_at?: string | null;
    deleted_at?: string | null;
    is_edited?: boolean;
    is_deleted?: boolean;
    likes_count?: number;
    reposts_count?: number;
    user?: AuditUser | null;
    comments?: AuditCommentItem[];
    edit_histories?: ForumEditHistoryItem[];
}

interface AuditSummary {
    total: number;
    active: number;
    deleted: number;
    edited: number;
}

function formatName(u?: AuditUser | null): string {
    if (!u) return "Pengguna";
    const d = u.employee?.gelar_depan ? `${u.employee.gelar_depan}. ` : "";
    const b = u.employee?.gelar_belakang ? `, ${u.employee.gelar_belakang}` : "";
    return `${d}${u.name}${b}`.trim();
}

function getFungsi(u?: AuditUser | null): string {
    const f = (u?.employee?.fungsi?.name || "").trim();
    if (f && f !== "-" && f.toLowerCase() !== "pilih fungsi") return f;
    const j = (u?.employee?.jabatan || "").trim();
    if (j && j !== "-") return j;
    return u?.role?.level === "superadmin" ? "Administrator" : "BBPOM Mataram";
}

function formatDateTime(iso?: string | null): string {
    if (!iso) return "-";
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

function resolveMediaUrl(rawUrl: string | null | undefined, authUrl: string): string | null {
    if (!rawUrl) return null;
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return `${authUrl.replace(/\/$/, "")}/${rawUrl.replace(/^\//, "")}`;
}

export default function AdminForumSuper() {
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [posts, setPosts] = useState<AuditPostItem[]>([]);
    const [summary, setSummary] = useState<AuditSummary>({
        total: 0,
        active: 0,
        deleted: 0,
        edited: 0,
    });
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [filter, setFilter] = useState<"all" | "active" | "edited" | "deleted">("all");
    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(15);
    const [totalItems, setTotalItems] = useState(0);

    const [expandedComments, setExpandedComments] = useState<Record<number, boolean>>({});
    const [historyModalPost, setHistoryModalPost] = useState<AuditPostItem | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchAuditPosts = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const res = await api.get(`${authUrl}/api/super/forum/posts`, {
                params: {
                    page: currentPage,
                    per_page: perPage,
                    filter,
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                },
            });
            const payload = res.data || {};
            setPosts(Array.isArray(payload.data) ? payload.data : []);
            setTotalItems(Number(payload.total || 0));
            if (payload.summary) setSummary(payload.summary);
        } catch (err: any) {
            console.error("Gagal memuat audit forum:", err);
            setErrorMessage(err?.response?.data?.message || "Gagal memuat data forum.");
        } finally {
            setIsLoading(false);
        }
    }, [authUrl, currentPage, perPage, filter, debouncedSearch]);

    useEffect(() => {
        fetchAuditPosts();
    }, [fetchAuditPosts]);

    return (
        <div className="space-y-4">
            {/* Header Bar */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">
                        Moderasi &amp; Audit Forum Diskusi
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Pantau seluruh postingan dan komentar forum, termasuk riwayat edit serta postingan yang telah dihapus.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={fetchAuditPosts}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    Segarkan
                </button>
            </div>

            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                    type="button"
                    onClick={() => {
                        setFilter("all");
                        setCurrentPage(1);
                    }}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        filter === "all"
                            ? "border-[#005baa] ring-2 ring-blue-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <p className="text-xs font-semibold text-slate-500">Total Postingan</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                        {summary.total.toLocaleString("id-ID")}
                    </p>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setFilter("active");
                        setCurrentPage(1);
                    }}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        filter === "active"
                            ? "border-emerald-500 ring-2 ring-emerald-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <p className="text-xs font-semibold text-emerald-700">Aktif</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
                        {summary.active.toLocaleString("id-ID")}
                    </p>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setFilter("edited");
                        setCurrentPage(1);
                    }}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        filter === "edited"
                            ? "border-amber-500 ring-2 ring-amber-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <p className="text-xs font-semibold text-amber-700">Pernah Diedit</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-amber-700">
                        {summary.edited.toLocaleString("id-ID")}
                    </p>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setFilter("deleted");
                        setCurrentPage(1);
                    }}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        filter === "deleted"
                            ? "border-rose-500 ring-2 ring-rose-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <p className="text-xs font-semibold text-rose-600">Dihapus</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-rose-600">
                        {summary.deleted.toLocaleString("id-ID")}
                    </p>
                </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Cari isi postingan, nama penulis, atau email..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                    />
                </div>
                <span className="text-xs text-slate-500">
                    Total hasil: <strong className="text-slate-800">{totalItems}</strong> postingan
                </span>
            </div>

            {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                    {errorMessage}
                </div>
            )}

            {/* Daftar Postingan Audit */}
            <div className="space-y-3">
                {isLoading ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
                        Memuat data audit forum...
                    </div>
                ) : posts.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400 italic">
                        Tidak ada postingan forum yang sesuai filter.
                    </div>
                ) : (
                    posts.map((post) => {
                        const isDeleted = Boolean(post.is_deleted || post.deleted_at);
                        const isEdited = Boolean(post.is_edited || post.edited_at);
                        const histories = post.edit_histories || [];
                        const comments = post.comments || [];
                        const images = (
                            Array.isArray(post.image_urls) && post.image_urls.length > 0
                                ? post.image_urls
                                : post.image_url
                                ? [post.image_url]
                                : []
                        )
                            .map((u) => resolveMediaUrl(u, authUrl))
                            .filter((u): u is string => Boolean(u));
                        const isCommentsExpanded = Boolean(expandedComments[post.id]);

                        return (
                            <article
                                key={post.id}
                                className={`rounded-2xl border p-5 shadow-xs space-y-3 transition ${
                                    isDeleted
                                        ? "border-rose-200 bg-rose-50/40"
                                        : "border-slate-200/80 bg-white"
                                }`}
                            >
                                {/* Header Post */}
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={getUserPhotoUrl(post.user?.photo_path)}
                                            alt={formatName(post.user)}
                                            className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200 shrink-0 bg-slate-100"
                                            onError={(e) => {
                                                e.currentTarget.src = "/assets/images/noimage.webp";
                                            }}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <h3 className="text-sm font-extrabold text-slate-900">
                                                    {formatName(post.user)}
                                                </h3>
                                                <span className="rounded-full bg-blue-50 border border-blue-100 px-2 py-0.5 text-[10px] font-semibold text-[#005baa]">
                                                    {getFungsi(post.user)}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="h-3 w-3 text-slate-400" />
                                                    Diposting: {formatDateTime(post.created_at)}
                                                </span>
                                                {isEdited && post.edited_at && (
                                                    <span className="text-amber-700 font-medium">
                                                        • Diedit: {formatDateTime(post.edited_at)}
                                                    </span>
                                                )}
                                                {isDeleted && post.deleted_at && (
                                                    <span className="text-rose-600 font-semibold">
                                                        • Dihapus: {formatDateTime(post.deleted_at)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Badges Status */}
                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        {isDeleted && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                                                <Trash2 className="h-3 w-3" />
                                                Dihapus
                                            </span>
                                        )}
                                        {isEdited && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                                                <Pencil className="h-3 w-3" />
                                                Edited
                                            </span>
                                        )}
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                                post.status === "open"
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                            }`}
                                        >
                                            {post.status === "open" ? (
                                                <>
                                                    <LockOpen className="h-3 w-3" /> Open
                                                </>
                                            ) : (
                                                <>
                                                    <Lock className="h-3 w-3" /> Close
                                                </>
                                            )}
                                        </span>
                                    </div>
                                </div>

                                {/* Konten Terbaru */}
                                {post.content?.trim() && (
                                    <p
                                        className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                            isDeleted ? "text-slate-600 line-through decoration-rose-300" : "text-slate-800"
                                        }`}
                                    >
                                        {post.content}
                                    </p>
                                )}

                                {/* Lampiran Gambar */}
                                {images.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {images.map((url, idx) => (
                                            <button
                                                key={`${post.id}-img-${idx}`}
                                                type="button"
                                                onClick={() => setLightboxUrl(url)}
                                                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 h-20 w-24 cursor-zoom-in"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={url}
                                                    alt={`Lampiran ${idx + 1}`}
                                                    className="h-full w-full object-cover hover:scale-105 transition"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Footer Meta & Tombol Riwayat Edit + Komentar */}
                                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                    <div className="flex items-center gap-4">
                                        <span className="inline-flex items-center gap-1">
                                            <Heart className="h-3.5 w-3.5 text-rose-500" />
                                            {Number(post.likes_count || 0)}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Repeat2 className="h-3.5 w-3.5 text-emerald-600" />
                                            {Number(post.reposts_count || 0)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setExpandedComments((prev) => ({
                                                    ...prev,
                                                    [post.id]: !prev[post.id],
                                                }))
                                            }
                                            className="inline-flex items-center gap-1 font-semibold text-[#005baa] hover:underline cursor-pointer"
                                        >
                                            <MessageCircle className="h-3.5 w-3.5" />
                                            {comments.length} Komentar{" "}
                                            {comments.some((c) => c.is_deleted || c.deleted_at) && (
                                                <span className="text-[10px] text-rose-600">
                                                    (termasuk dihapus)
                                                </span>
                                            )}
                                        </button>
                                    </div>

                                    {histories.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setHistoryModalPost(post)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                                        >
                                            <History className="h-3.5 w-3.5" />
                                            Lihat Riwayat Edit ({histories.length})
                                        </button>
                                    )}
                                </div>

                                {/* Daftar Komentar (termasuk soft-deleted) */}
                                {isCommentsExpanded && (
                                    <div className="mt-2 space-y-2 border-l-2 border-slate-200 pl-3 pt-1">
                                        {comments.length === 0 ? (
                                            <p className="text-xs text-slate-400 italic">Belum ada komentar.</p>
                                        ) : (
                                            comments.map((c) => {
                                                const cDeleted = Boolean(c.is_deleted || c.deleted_at);
                                                const cEdited = Boolean(c.is_edited || c.edited_at);
                                                return (
                                                    <div
                                                        key={c.id}
                                                        className={`rounded-xl border px-3 py-2 text-xs ${
                                                            cDeleted
                                                                ? "border-rose-200 bg-rose-50/60"
                                                                : "border-slate-100 bg-slate-50/80"
                                                        }`}
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="font-bold text-slate-800">
                                                                    {formatName(c.user)}
                                                                </span>
                                                                <span className="text-[10px] text-slate-400">
                                                                    • {formatDateTime(c.created_at)}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1">
                                                                {cEdited && (
                                                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                                                        Edited
                                                                    </span>
                                                                )}
                                                                {cDeleted && (
                                                                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                                        Dihapus ({formatDateTime(c.deleted_at)})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <p
                                                            className={`mt-1 whitespace-pre-wrap break-words ${
                                                                cDeleted
                                                                    ? "text-slate-500 line-through decoration-rose-300"
                                                                    : "text-slate-700"
                                                            }`}
                                                        >
                                                            {c.content}
                                                        </p>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })
                )}
            </div>

            {totalItems > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                    <PaginationBar
                        currentPage={currentPage}
                        totalItems={totalItems}
                        perPage={perPage}
                        onPageChange={setCurrentPage}
                        onPerPageChange={(n) => {
                            setPerPage(n);
                            setCurrentPage(1);
                        }}
                        perPageOptions={[10, 15, 25, 50]}
                        itemLabel="postingan"
                    />
                </div>
            )}

            {/* Modal Riwayat Edit Postingan */}
            {historyModalPost && (
                <div
                    onClick={() => setHistoryModalPost(null)}
                    className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
                    >
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 bg-slate-50/60">
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">
                                    Riwayat Edit Postingan #{historyModalPost.id}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Penulis: <strong>{formatName(historyModalPost.user)}</strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setHistoryModalPost(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4">
                            {(historyModalPost.edit_histories || []).map((h, idx) => (
                                <div
                                    key={h.id}
                                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 text-xs"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                                        <span className="font-bold text-slate-800">
                                            Revisi #{(historyModalPost.edit_histories?.length || 0) - idx} • Oleh{" "}
                                            {h.editor?.name || "Pengguna"}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            {formatDateTime(h.created_at)}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 mb-1">
                                                Sebelum Diedit
                                            </div>
                                            <p className="whitespace-pre-wrap break-words text-slate-700">
                                                {h.previous_content?.trim() || "(Kosong)"}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                                                Sesudah Diedit
                                            </div>
                                            <p className="whitespace-pre-wrap break-words text-slate-800">
                                                {h.new_content?.trim() || "(Kosong)"}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Lightbox Gambar */}
            {lightboxUrl && (
                <div
                    onClick={() => setLightboxUrl(null)}
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 p-4 cursor-zoom-out"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxUrl(null)}
                        className="absolute top-5 right-5 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
                    >
                        <X className="h-5 w-5" />
                    </button>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={lightboxUrl}
                        alt="Preview lampiran"
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl cursor-default"
                    />
                </div>
            )}
        </div>
    );
}

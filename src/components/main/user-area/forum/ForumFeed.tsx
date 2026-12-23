"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    Check,
    ChevronLeft,
    ChevronRight,
    CornerDownRight,
    ExternalLink,
    Heart,
    ImagePlus,
    Lock,
    LockOpen,
    MessageCircle,
    MoreHorizontal,
    Pencil,
    RefreshCw,
    Repeat2,
    Search,
    Send,
    Share2,
    Trash2,
    X,
} from "lucide-react";
import api from "@/utils/axios";
import type { User } from "@/types/auth";
import { getUserPhotoUrl } from "@/utils/userPhoto";
import PaginationBar from "@/components/common/PaginationBar";

interface ForumAuthor {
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

interface ForumCommentItem {
    id: number;
    post_id: number;
    parent_id?: number | null;
    reply_to_user_id?: string | null;
    user_id: string;
    content: string;
    created_at: string;
    edited_at?: string | null;
    is_edited?: boolean;
    likes_count?: number;
    liked_by_me?: boolean;
    user?: ForumAuthor | null;
    reply_to_user?: {
        id: string;
        name: string;
        call_name?: string | null;
    } | null;
}

interface ForumPostItem {
    id: number;
    user_id: string;
    content: string;
    image_path?: string | null;
    images?: string[] | null;
    image_url?: string | null;
    image_urls?: string[];
    status: "open" | "closed";
    created_at: string;
    updated_at: string;
    edited_at?: string | null;
    is_edited?: boolean;
    comments_count?: number;
    likes_count?: number;
    reposts_count?: number;
    liked_by_me?: boolean;
    reposted_by_me?: boolean;
    user?: ForumAuthor | null;
    comments?: ForumCommentItem[];
}

interface ForumSummary {
    total: number;
    open: number;
    closed: number;
    mine: number;
}

interface ForumLikerItem {
    id: number;
    user_id: string;
    liked_at: string;
    user: ForumAuthor;
}

const URL_REGEX = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

function normalizeHref(raw: string): string {
    const cleaned = raw.replace(/[),.!?;:]+$/, "");
    return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

function extractFirstUrl(text: string): { href: string; host: string; raw: string } | null {
    const match = text.match(URL_REGEX);
    if (!match || match.length === 0) return null;
    const raw = match[0].replace(/[),.!?;:]+$/, "");
    const href = normalizeHref(raw);
    try {
        const u = new URL(href);
        return { href, host: u.hostname.replace(/^www\./i, ""), raw };
    } catch {
        return { href, host: raw, raw };
    }
}

function renderLinkedText(text: string): React.ReactNode {
    const parts = text.split(URL_REGEX);
    return parts.map((part, idx) => {
        if (!part) return null;
        if (/^(https?:\/\/|www\.)/i.test(part)) {
            const trailingMatch = part.match(/([),.!?;:]+)$/);
            const trailing = trailingMatch ? trailingMatch[1] : "";
            const urlText = trailing ? part.slice(0, -trailing.length) : part;
            const href = normalizeHref(urlText);
            return (
                <React.Fragment key={idx}>
                    <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#005baa] font-medium hover:underline break-all"
                    >
                        {urlText}
                    </a>
                    {trailing}
                </React.Fragment>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

function formatAuthorName(author?: ForumAuthor | null): string {
    if (!author) return "Pengguna";
    const depan = author.employee?.gelar_depan ? `${author.employee.gelar_depan}. ` : "";
    const belakang = author.employee?.gelar_belakang ? `, ${author.employee.gelar_belakang}` : "";
    return `${depan}${author.name}${belakang}`.trim();
}

function getAuthorFungsi(author?: ForumAuthor | null): string {
    const fungsi = (author?.employee?.fungsi?.name || "").trim();
    if (fungsi && fungsi !== "-" && fungsi.toLowerCase() !== "pilih fungsi") {
        return fungsi;
    }
    const jabatan = (author?.employee?.jabatan || "").trim();
    if (jabatan && jabatan !== "-") return jabatan;
    return author?.role?.level === "superadmin" ? "Administrator" : "BBPOM Mataram";
}

function formatRelativeTime(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "Baru saja";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}j`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}h`;
    return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
}

function resolveMediaUrl(rawUrl: string | null | undefined, authUrl: string): string | null {
    if (!rawUrl) return null;
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return `${authUrl.replace(/\/$/, "")}/${rawUrl.replace(/^\//, "")}`;
}

const MAX_FORUM_IMAGES = 10;

function getPostImageUrls(post: ForumPostItem, authUrl: string): string[] {
    if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
        return post.image_urls
            .map((u) => resolveMediaUrl(u, authUrl))
            .filter((u): u is string => Boolean(u));
    }
    const single = resolveMediaUrl(post.image_url, authUrl);
    return single ? [single] : [];
}

function getPostImageEntries(post: ForumPostItem, authUrl: string): { path: string; url: string }[] {
    const paths: string[] =
        Array.isArray(post.images) && post.images.length > 0
            ? post.images.filter((p): p is string => typeof p === "string" && p.trim() !== "")
            : post.image_path
            ? [post.image_path]
            : [];
    const urls = getPostImageUrls(post, authUrl);
    return paths
        .map((path, idx) => ({
            path,
            url: urls[idx] || resolveMediaUrl(`/storage/${path}`, authUrl) || "",
        }))
        .filter((item) => Boolean(item.url));
}

function PostImageCarousel({
    images,
    onOpenLightbox,
}: {
    images: string[];
    onOpenLightbox: (index: number) => void;
}) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    const handleScroll = () => {
        const el = scrollRef.current;
        if (!el || el.clientWidth === 0) return;
        const idx = Math.round(el.scrollLeft / el.clientWidth);
        const clamped = Math.max(0, Math.min(images.length - 1, idx));
        if (clamped !== activeIndex) {
            setActiveIndex(clamped);
        }
    };

    const scrollToIndex = (index: number) => {
        const el = scrollRef.current;
        if (!el) return;
        const clamped = Math.max(0, Math.min(images.length - 1, index));
        setActiveIndex(clamped);
        el.scrollTo({
            left: clamped * el.clientWidth,
            behavior: "smooth",
        });
    };

    if (images.length === 0) return null;

    if (images.length === 1) {
        return (
            <button
                type="button"
                onClick={() => onOpenLightbox(0)}
                className="block w-full cursor-zoom-in overflow-hidden bg-slate-100/60"
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={images[0]}
                    alt="Lampiran postingan"
                    className="w-full max-h-[460px] object-cover hover:opacity-95 transition"
                />
            </button>
        );
    }

    return (
        <div className="relative group bg-slate-950/95 select-none">
            {/* Counter badge ala Instagram / TikTok */}
            <div className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/75 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs pointer-events-none">
                {activeIndex + 1}/{images.length}
            </div>

            {/* Track geser horizontal (swipeable mobile + scroll-snap) */}
            <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="flex w-full overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                {images.map((url, idx) => (
                    <div
                        key={`${url}-${idx}`}
                        className="w-full shrink-0 snap-center flex items-center justify-center bg-slate-950/95"
                    >
                        <button
                            type="button"
                            onClick={() => onOpenLightbox(idx)}
                            className="block w-full cursor-zoom-in overflow-hidden"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={url}
                                alt={`Lampiran postingan ${idx + 1}`}
                                draggable={false}
                                className="w-full h-[300px] sm:h-[420px] object-cover"
                            />
                        </button>
                    </div>
                ))}
            </div>

            {/* Tombol panah kiri / kanan (hanya tampil di desktop, di mobile cukup swipe) */}
            {activeIndex > 0 && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        scrollToIndex(activeIndex - 1);
                    }}
                    aria-label="Foto sebelumnya"
                    className="hidden md:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full bg-slate-900/60 text-white backdrop-blur-xs hover:bg-slate-900/85 transition cursor-pointer shadow-sm"
                >
                    <ChevronLeft className="h-4 w-4" />
                </button>
            )}
            {activeIndex < images.length - 1 && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        scrollToIndex(activeIndex + 1);
                    }}
                    aria-label="Foto berikutnya"
                    className="hidden md:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full bg-slate-900/60 text-white backdrop-blur-xs hover:bg-slate-900/85 transition cursor-pointer shadow-sm"
                >
                    <ChevronRight className="h-4 w-4" />
                </button>
            )}

            {/* Titik-titik indikator di dalam gambar bagian bawah */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-[2px] px-2.5 py-1.5">
                {images.map((_, idx) => (
                    <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            scrollToIndex(idx);
                        }}
                        aria-label={`Lihat foto ${idx + 1}`}
                        className={`rounded-full transition-all cursor-pointer ${
                            idx === activeIndex
                                ? "h-2 w-2 bg-white shadow-xs scale-110"
                                : "h-1.5 w-1.5 bg-slate-300/65 hover:bg-slate-200"
                        }`}
                    />
                ))}
            </div>
        </div>
    );
}

export default function ForumFeed({ user }: { user: User }) {
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";
    const isSuperadmin = user?.role?.level === "superadmin";

    // Feed state
    const [posts, setPosts] = useState<ForumPostItem[]>([]);
    const [summary, setSummary] = useState<ForumSummary>({
        total: 0,
        open: 0,
        closed: 0,
        mine: 0,
    });
    const [tableMissing, setTableMissing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [bannerNotice, setBannerNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Filter & pagination state
    const [activeTab, setActiveTab] = useState<"all" | "open" | "closed" | "mine">("all");
    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(15);
    const [totalItems, setTotalItems] = useState(0);

    // Composer state (multi-gambar maks 10)
    const [newContent, setNewContent] = useState("");
    const [newImages, setNewImages] = useState<{ file: File; preview: string }[]>([]);
    const [isPosting, setIsPosting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Per-post interactive states
    const [openCommentBox, setOpenCommentBox] = useState<Record<number, boolean>>({});
    const [openMenuPostId, setOpenMenuPostId] = useState<number | null>(null);
    const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
    const [replyTargets, setReplyTargets] = useState<
        Record<number, { commentId: number; authorName: string } | null>
    >({});
    const [submittingCommentId, setSubmittingCommentId] = useState<number | null>(null);
    const [togglingStatusId, setTogglingStatusId] = useState<number | null>(null);
    const [copiedPostId, setCopiedPostId] = useState<number | null>(null);
    const [highlightedPostId, setHighlightedPostId] = useState<number | null>(null);
    const commentInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

    // Modals (delete confirm & image lightbox)
    const [deleteTarget, setDeleteTarget] = useState<{
        type: "post" | "comment";
        id: number;
        postId?: number;
        label: string;
    } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

    // Modal edit postingan (multi-gambar maks 10)
    const [editingPost, setEditingPost] = useState<ForumPostItem | null>(null);
    const [editContent, setEditContent] = useState("");
    const [editKeepImages, setEditKeepImages] = useState<{ path: string; url: string }[]>([]);
    const [editNewImages, setEditNewImages] = useState<{ file: File; preview: string }[]>([]);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const editFileInputRef = useRef<HTMLInputElement>(null);

    // Modal daftar yang menyukai (postingan / komentar)
    const [likesModal, setLikesModal] = useState<{
        type: "post" | "comment";
        id: number;
        count: number;
    } | null>(null);
    const [likers, setLikers] = useState<ForumLikerItem[]>([]);
    const [loadingLikers, setLoadingLikers] = useState(false);
    const [likersError, setLikersError] = useState<string | null>(null);

    useEffect(() => {
        if (!lightbox) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setLightbox(null);
            } else if (e.key === "ArrowLeft") {
                setLightbox((prev) =>
                    prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
                );
            } else if (e.key === "ArrowRight") {
                setLightbox((prev) =>
                    prev && prev.index < prev.images.length - 1
                        ? { ...prev, index: prev.index + 1 }
                        : prev
                );
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [lightbox]);

    useEffect(() => {
        const closeMenu = () => setOpenMenuPostId(null);
        if (openMenuPostId !== null) {
            window.addEventListener("click", closeMenu);
            return () => window.removeEventListener("click", closeMenu);
        }
    }, [openMenuPostId]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchPosts = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await api.get(`${authUrl}/api/forum/posts`, {
                params: {
                    page: currentPage,
                    per_page: perPage,
                    ...(activeTab === "open" || activeTab === "closed" ? { status: activeTab } : {}),
                    ...(activeTab === "mine" ? { mine: 1 } : {}),
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                },
            });

            const payload = res.data || {};
            setPosts(Array.isArray(payload.data) ? payload.data : []);
            setTotalItems(Number(payload.total || 0));
            setTableMissing(Boolean(payload.table_missing));
            if (payload.summary) setSummary(payload.summary);
        } catch (err: any) {
            console.error("Gagal memuat forum:", err);
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal memuat postingan forum.",
            });
        } finally {
            setIsLoading(false);
        }
    }, [authUrl, currentPage, perPage, activeTab, debouncedSearch]);

    useEffect(() => {
        fetchPosts();
    }, [fetchPosts]);

    // Deep-link dari klik notifikasi (/forum?post=123): auto buka komentar & scroll ke postingan
    useEffect(() => {
        if (typeof window === "undefined" || posts.length === 0) return;
        const params = new URLSearchParams(window.location.search);
        const targetId = Number(params.get("post") || 0);
        if (!targetId) return;
        const found = posts.some((p) => p.id === targetId);
        if (!found) return;

        setHighlightedPostId(targetId);
        setOpenCommentBox((prev) => ({ ...prev, [targetId]: true }));
        setTimeout(() => {
            const el = document.getElementById(`forum-post-${targetId}`);
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
    }, [posts]);

    const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const remaining = MAX_FORUM_IMAGES - newImages.length;
        if (remaining <= 0) {
            setBannerNotice({ type: "error", text: `Maksimal ${MAX_FORUM_IMAGES} foto per postingan.` });
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        const valid: { file: File; preview: string }[] = [];
        let skippedSize = 0;
        let skippedLimit = 0;

        for (const file of files) {
            if (valid.length >= remaining) {
                skippedLimit++;
                continue;
            }
            if (file.size > 4 * 1024 * 1024) {
                skippedSize++;
                continue;
            }
            valid.push({ file, preview: URL.createObjectURL(file) });
        }

        if (valid.length > 0) {
            setNewImages((prev) => [...prev, ...valid]);
        }
        if (skippedSize > 0 || skippedLimit > 0) {
            const notes: string[] = [];
            if (skippedSize > 0) notes.push(`${skippedSize} foto melebihi batas 4 MB`);
            if (skippedLimit > 0) notes.push(`maksimal ${MAX_FORUM_IMAGES} foto per postingan`);
            setBannerNotice({ type: "error", text: `Sebagian foto dilewati (${notes.join(", ")}).` });
        }

        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const removeComposerImage = (index: number) => {
        setNewImages((prev) => {
            const item = prev[index];
            if (item?.preview) URL.revokeObjectURL(item.preview);
            return prev.filter((_, i) => i !== index);
        });
    };

    const clearImage = () => {
        newImages.forEach((img) => {
            if (img.preview) URL.revokeObjectURL(img.preview);
        });
        setNewImages([]);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleCreatePost = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if ((!newContent.trim() && newImages.length === 0) || isPosting) return;

        setIsPosting(true);
        setBannerNotice(null);
        try {
            const fd = new FormData();
            fd.append("content", newContent.trim());
            newImages.forEach((img) => {
                fd.append("images[]", img.file);
            });

            const res = await api.post(`${authUrl}/api/forum/posts`, fd, {
                headers: { "Content-Type": "multipart/form-data" },
            });

            const created: ForumPostItem | undefined = res.data?.data;
            setNewContent("");
            clearImage();
            setBannerNotice({
                type: "success",
                text: "Postingan berhasil diterbitkan dengan status Open.",
            });

            if (created && currentPage === 1 && (activeTab === "all" || activeTab === "open" || activeTab === "mine")) {
                setPosts((prev) => [created, ...prev]);
                setTotalItems((n) => n + 1);
                setSummary((s) => ({
                    ...s,
                    total: s.total + 1,
                    open: s.open + 1,
                    mine: s.mine + 1,
                }));
            } else {
                setActiveTab("all");
                setCurrentPage(1);
                fetchPosts();
            }
        } catch (err: any) {
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal menerbitkan postingan.",
            });
        } finally {
            setIsPosting(false);
        }
    };

    const handleOpenEditModal = (post: ForumPostItem) => {
        setOpenMenuPostId(null);
        setEditingPost(post);
        setEditContent(post.content || "");
        setEditKeepImages(getPostImageEntries(post, authUrl));
        setEditNewImages([]);
        if (editFileInputRef.current) editFileInputRef.current.value = "";
    };

    const handlePickEditImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const currentCount = editKeepImages.length + editNewImages.length;
        const remaining = MAX_FORUM_IMAGES - currentCount;
        if (remaining <= 0) {
            setBannerNotice({ type: "error", text: `Maksimal ${MAX_FORUM_IMAGES} foto per postingan.` });
            if (editFileInputRef.current) editFileInputRef.current.value = "";
            return;
        }

        const valid: { file: File; preview: string }[] = [];
        let skippedSize = 0;
        let skippedLimit = 0;

        for (const file of files) {
            if (valid.length >= remaining) {
                skippedLimit++;
                continue;
            }
            if (file.size > 4 * 1024 * 1024) {
                skippedSize++;
                continue;
            }
            valid.push({ file, preview: URL.createObjectURL(file) });
        }

        if (valid.length > 0) {
            setEditNewImages((prev) => [...prev, ...valid]);
        }
        if (skippedSize > 0 || skippedLimit > 0) {
            const notes: string[] = [];
            if (skippedSize > 0) notes.push(`${skippedSize} foto melebihi batas 4 MB`);
            if (skippedLimit > 0) notes.push(`maksimal ${MAX_FORUM_IMAGES} foto per postingan`);
            setBannerNotice({ type: "error", text: `Sebagian foto dilewati (${notes.join(", ")}).` });
        }

        if (editFileInputRef.current) editFileInputRef.current.value = "";
    };

    const handleSaveEditPost = async (e: React.FormEvent) => {
        e.preventDefault();
        const totalImages = editKeepImages.length + editNewImages.length;
        if (!editingPost || (!editContent.trim() && totalImages === 0) || isSavingEdit) return;

        setIsSavingEdit(true);
        setBannerNotice(null);
        try {
            const fd = new FormData();
            fd.append("content", editContent.trim());
            if (editKeepImages.length === 0 && editNewImages.length === 0) {
                fd.append("remove_image", "1");
            } else {
                editKeepImages.forEach((img) => {
                    fd.append("keep_images[]", img.path);
                });
                if (editKeepImages.length === 0) {
                    fd.append("remove_image", "1");
                }
            }
            editNewImages.forEach((img) => {
                fd.append("images[]", img.file);
            });

            const res = await api.post(`${authUrl}/api/forum/posts/${editingPost.id}`, fd, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            const updated: ForumPostItem = res.data?.data;
            if (updated) {
                setPosts((prev) => prev.map((p) => (p.id === editingPost.id ? updated : p)));
            }
            editNewImages.forEach((img) => {
                if (img.preview) URL.revokeObjectURL(img.preview);
            });
            setEditNewImages([]);
            setEditingPost(null);
            setBannerNotice({ type: "success", text: "Postingan berhasil diperbarui." });
        } catch (err: any) {
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal memperbarui postingan.",
            });
        } finally {
            setIsSavingEdit(false);
        }
    };

    const handleToggleStatus = async (post: ForumPostItem) => {
        const nextStatus: "open" | "closed" = post.status === "open" ? "closed" : "open";
        setTogglingStatusId(post.id);
        setOpenMenuPostId(null);
        setBannerNotice(null);
        try {
            const res = await api.patch(`${authUrl}/api/forum/posts/${post.id}/status`, {
                status: nextStatus,
            });
            const updated: ForumPostItem = res.data?.data;
            setPosts((prev) =>
                prev.map((p) => (p.id === post.id ? { ...p, ...updated, status: nextStatus } : p))
            );
            setSummary((s) => ({
                ...s,
                open: Math.max(0, s.open + (nextStatus === "open" ? 1 : -1)),
                closed: Math.max(0, s.closed + (nextStatus === "closed" ? 1 : -1)),
            }));
            setBannerNotice({
                type: "success",
                text:
                    res.data?.message ||
                    (nextStatus === "closed"
                        ? "Status postingan diubah menjadi Close."
                        : "Status postingan dibuka kembali menjadi Open."),
            });
        } catch (err: any) {
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal mengubah status postingan.",
            });
        } finally {
            setTogglingStatusId(null);
        }
    };

    useEffect(() => {
        if (!likesModal) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setLikesModal(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [likesModal]);

    const handleOpenLikesModal = async (type: "post" | "comment", id: number, count: number) => {
        if (count <= 0) return;
        setLikesModal({ type, id, count });
        setLikers([]);
        setLikersError(null);
        setLoadingLikers(true);
        try {
            const endpoint =
                type === "post"
                    ? `${authUrl}/api/forum/posts/${id}/likes`
                    : `${authUrl}/api/forum/comments/${id}/likes`;
            const res = await api.get(endpoint);
            const list: ForumLikerItem[] = Array.isArray(res.data?.data) ? res.data.data : [];
            setLikers(list);
            setLikesModal((prev) =>
                prev && prev.type === type && prev.id === id
                    ? { ...prev, count: list.length }
                    : prev
            );
        } catch (err: any) {
            setLikersError(
                err?.response?.data?.message || "Gagal memuat daftar pengguna yang menyukai."
            );
        } finally {
            setLoadingLikers(false);
        }
    };

    const handleToggleLike = async (post: ForumPostItem) => {
        const prevLiked = Boolean(post.liked_by_me);
        const prevCount = Number(post.likes_count || 0);

        // Optimistic update
        setPosts((prev) =>
            prev.map((p) =>
                p.id === post.id
                    ? {
                          ...p,
                          liked_by_me: !prevLiked,
                          likes_count: Math.max(0, prevCount + (prevLiked ? -1 : 1)),
                      }
                    : p
            )
        );

        try {
            const res = await api.post(`${authUrl}/api/forum/posts/${post.id}/like`);
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === post.id
                        ? {
                              ...p,
                              liked_by_me: Boolean(res.data?.liked_by_me),
                              likes_count: Number(res.data?.likes_count ?? p.likes_count ?? 0),
                          }
                        : p
                )
            );
        } catch (err: any) {
            // Rollback on failure
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === post.id
                        ? { ...p, liked_by_me: prevLiked, likes_count: prevCount }
                        : p
                )
            );
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal memperbarui like.",
            });
        }
    };

    const handleToggleRepost = async (post: ForumPostItem) => {
        const prevReposted = Boolean(post.reposted_by_me);
        const prevCount = Number(post.reposts_count || 0);

        // Optimistic update
        setPosts((prev) =>
            prev.map((p) =>
                p.id === post.id
                    ? {
                          ...p,
                          reposted_by_me: !prevReposted,
                          reposts_count: Math.max(0, prevCount + (prevReposted ? -1 : 1)),
                      }
                    : p
            )
        );

        try {
            const res = await api.post(`${authUrl}/api/forum/posts/${post.id}/repost`);
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === post.id
                        ? {
                              ...p,
                              reposted_by_me: Boolean(res.data?.reposted_by_me),
                              reposts_count: Number(res.data?.reposts_count ?? p.reposts_count ?? 0),
                          }
                        : p
                )
            );
        } catch (err: any) {
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === post.id
                        ? { ...p, reposted_by_me: prevReposted, reposts_count: prevCount }
                        : p
                )
            );
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal memperbarui repost.",
            });
        }
    };

    const handleSharePost = async (post: ForumPostItem) => {
        const firstUrl = extractFirstUrl(post.content);
        const shareText = firstUrl
            ? firstUrl.href
            : `${formatAuthorName(post.user)} (${getAuthorFungsi(post.user)}): ${post.content}`;
        try {
            await navigator.clipboard.writeText(shareText);
            setCopiedPostId(post.id);
            setTimeout(() => setCopiedPostId((cur) => (cur === post.id ? null : cur)), 1800);
        } catch {
            // fallback ignore
        }
    };

    const handleAddComment = async (post: ForumPostItem, e?: React.FormEvent) => {
        e?.preventDefault();
        const draft = (commentDrafts[post.id] || "").trim();
        if (!draft || post.status !== "open" || submittingCommentId === post.id) return;

        const replyTarget = replyTargets[post.id] || null;
        setSubmittingCommentId(post.id);
        setBannerNotice(null);
        try {
            const res = await api.post(`${authUrl}/api/forum/posts/${post.id}/comments`, {
                content: draft,
                ...(replyTarget ? { parent_id: replyTarget.commentId } : {}),
            });
            const createdComment: ForumCommentItem = res.data?.data;
            setPosts((prev) =>
                prev.map((p) => {
                    if (p.id !== post.id) return p;
                    const nextComments = [...(p.comments || []), createdComment];
                    return {
                        ...p,
                        comments: nextComments,
                        comments_count: nextComments.length,
                    };
                })
            );
            setCommentDrafts((prev) => ({ ...prev, [post.id]: "" }));
            setReplyTargets((prev) => ({ ...prev, [post.id]: null }));
            setOpenCommentBox((prev) => ({ ...prev, [post.id]: true }));
        } catch (err: any) {
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal mengirim komentar.",
            });
        } finally {
            setSubmittingCommentId(null);
        }
    };

    const handleToggleCommentLike = async (postId: number, comment: ForumCommentItem) => {
        const prevLiked = Boolean(comment.liked_by_me);
        const prevCount = Number(comment.likes_count || 0);

        setPosts((prev) =>
            prev.map((p) => {
                if (p.id !== postId) return p;
                return {
                    ...p,
                    comments: (p.comments || []).map((c) =>
                        c.id === comment.id
                            ? {
                                  ...c,
                                  liked_by_me: !prevLiked,
                                  likes_count: Math.max(0, prevCount + (prevLiked ? -1 : 1)),
                              }
                            : c
                    ),
                };
            })
        );

        try {
            const res = await api.post(`${authUrl}/api/forum/comments/${comment.id}/like`);
            setPosts((prev) =>
                prev.map((p) => {
                    if (p.id !== postId) return p;
                    return {
                        ...p,
                        comments: (p.comments || []).map((c) =>
                            c.id === comment.id
                                ? {
                                      ...c,
                                      liked_by_me: Boolean(res.data?.liked_by_me),
                                      likes_count: Number(res.data?.likes_count ?? c.likes_count ?? 0),
                                  }
                                : c
                        ),
                    };
                })
            );
        } catch (err: any) {
            setPosts((prev) =>
                prev.map((p) => {
                    if (p.id !== postId) return p;
                    return {
                        ...p,
                        comments: (p.comments || []).map((c) =>
                            c.id === comment.id
                                ? { ...c, liked_by_me: prevLiked, likes_count: prevCount }
                                : c
                        ),
                    };
                })
            );
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal menyukai komentar.",
            });
        }
    };

    const handleStartReply = (postId: number, comment: ForumCommentItem) => {
        setReplyTargets((prev) => ({
            ...prev,
            [postId]: {
                commentId: comment.id,
                authorName: formatAuthorName(comment.user),
            },
        }));
        setOpenCommentBox((prev) => ({ ...prev, [postId]: true }));
        setTimeout(() => {
            commentInputRefs.current[postId]?.focus();
        }, 40);
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget || isDeleting) return;
        setIsDeleting(true);
        setBannerNotice(null);
        try {
            if (deleteTarget.type === "post") {
                const deletedPost = posts.find((p) => p.id === deleteTarget.id);
                await api.delete(`${authUrl}/api/forum/posts/${deleteTarget.id}`);
                setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
                setTotalItems((n) => Math.max(0, n - 1));
                if (deletedPost) {
                    setSummary((s) => ({
                        total: Math.max(0, s.total - 1),
                        open: Math.max(0, s.open - (deletedPost.status === "open" ? 1 : 0)),
                        closed: Math.max(0, s.closed - (deletedPost.status === "closed" ? 1 : 0)),
                        mine: Math.max(
                            0,
                            s.mine - (String(deletedPost.user_id) === String(user.id) ? 1 : 0)
                        ),
                    }));
                }
                setBannerNotice({ type: "success", text: "Postingan berhasil dihapus." });
            } else {
                await api.delete(`${authUrl}/api/forum/comments/${deleteTarget.id}`);
                setPosts((prev) =>
                    prev.map((p) => {
                        if (p.id !== deleteTarget.postId) return p;
                        const nextComments = (p.comments || []).filter(
                            (c) => c.id !== deleteTarget.id && c.parent_id !== deleteTarget.id
                        );
                        return {
                            ...p,
                            comments: nextComments,
                            comments_count: nextComments.length,
                        };
                    })
                );
            }
            setDeleteTarget(null);
        } catch (err: any) {
            setBannerNotice({
                type: "error",
                text: err?.response?.data?.message || "Gagal menghapus data.",
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const myName = formatAuthorName(user as unknown as ForumAuthor);

    return (
        <div className="max-w-2xl mx-auto space-y-4 select-text">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900">Forum Diskusi Pegawai</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Bagikan informasi, tautan, atau diskusi terbuka untuk seluruh pegawai BBPOM di Mataram.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={fetchPosts}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    Segarkan
                </button>
            </div>

            {tableMissing && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3 text-xs text-amber-900">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                        <p className="font-bold">Tabel forum belum tersedia di database Auth-BPOM.</p>
                        <p className="mt-0.5 text-amber-800">
                            Jalankan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">php artisan migrate</code> di server Auth-BPOM agar forum siap digunakan.
                        </p>
                    </div>
                </div>
            )}

            {bannerNotice && (
                <div
                    role="alert"
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
                        bannerNotice.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                >
                    <span>{bannerNotice.text}</span>
                    <button
                        type="button"
                        onClick={() => setBannerNotice(null)}
                        className="rounded-lg p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* COMPOSER CARD (Gaya Twitter / X) */}
            <form
                onSubmit={handleCreatePost}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs space-y-3"
            >
                <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={getUserPhotoUrl(user?.photo_path)}
                        alt={myName}
                        className="h-10 w-10 rounded-full object-cover ring-2 ring-slate-100 shrink-0 bg-slate-100"
                        onError={(e) => {
                            e.currentTarget.src = "/assets/images/noimage.webp";
                        }}
                    />
                    <div className="flex-1 min-w-0">
                        <textarea
                            rows={3}
                            maxLength={2000}
                            value={newContent}
                            onChange={(e) => setNewContent(e.target.value)}
                            onKeyDown={(e) => {
                                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                                    e.preventDefault();
                                    handleCreatePost();
                                }
                            }}
                            placeholder="Apa yang ingin Anda bagikan hari ini?"
                            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                        />

                        {newImages.length > 0 && (
                            <div className="mt-2.5 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                    <span className="font-semibold">
                                        {newImages.length} / {MAX_FORUM_IMAGES} foto dipilih
                                    </span>
                                    {newImages.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={clearImage}
                                            className="font-semibold text-rose-600 hover:underline cursor-pointer"
                                        >
                                            Hapus semua
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                    {newImages.map((img, idx) => (
                                        <div
                                            key={img.preview}
                                            className="relative shrink-0 h-24 w-24 sm:h-28 sm:w-28 rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={img.preview}
                                                alt={`Preview ${idx + 1}`}
                                                className="h-full w-full object-cover"
                                            />
                                            <span className="absolute bottom-1 left-1 rounded-full bg-slate-900/70 px-1.5 py-0.2 text-[10px] font-bold text-white">
                                                {idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeComposerImage(idx)}
                                                title="Hapus foto"
                                                className="absolute top-1 right-1 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 transition cursor-pointer"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 pl-0 sm:pl-13">
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={handlePickImage}
                            className="hidden"
                        />
                        <button
                            type="button"
                            disabled={newImages.length >= MAX_FORUM_IMAGES}
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#005baa] hover:border-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>
                                {newImages.length > 0
                                    ? `Foto (${newImages.length}/${MAX_FORUM_IMAGES})`
                                    : `Lampiran Foto`}
                            </span>
                        </button>
                    </div>

                    <div className="flex items-center gap-3">
                        <span
                            className={`text-[11px] font-medium ${
                                newContent.length > 1800 ? "text-amber-600" : "text-slate-400"
                            }`}
                        >
                            {newContent.length}/2000
                        </span>
                        <button
                            type="submit"
                            disabled={isPosting || (!newContent.trim() && newImages.length === 0) || tableMissing}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#005baa] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#00448a] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <Send className="h-3.5 w-3.5" />
                            {isPosting ? "Memposting..." : "Posting"}
                        </button>
                    </div>
                </div>
            </form>

            {/* FILTER TABS & SEARCH */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
                    {[
                        { key: "all", label: "Semua", count: summary.total },
                        { key: "open", label: "Open", count: summary.open },
                        { key: "closed", label: "Close", count: summary.closed },
                        { key: "mine", label: "Milik Saya", count: summary.mine },
                    ].map((tab) => {
                        const active = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => {
                                    setActiveTab(tab.key as any);
                                    setCurrentPage(1);
                                }}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                    active
                                        ? "bg-[#005baa] text-white shadow-2xs"
                                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                                }`}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                                        active ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-600"
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="relative w-full sm:w-56">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Cari postingan atau nama..."
                        className="w-full rounded-full border border-slate-200 bg-slate-50 pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                    />
                    {searchInput && (
                        <button
                            type="button"
                            onClick={() => setSearchInput("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* TIMELINE POSTS (TWITTER / X STYLE) */}
            {isLoading ? (
                <div className="rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100 shadow-xs overflow-hidden">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="p-5 flex gap-3 animate-pulse">
                            <div className="h-10 w-10 rounded-full bg-slate-200 shrink-0" />
                            <div className="flex-1 space-y-2.5">
                                <div className="h-3.5 w-48 rounded bg-slate-200" />
                                <div className="h-12 w-full rounded bg-slate-100" />
                                <div className="h-4 w-44 rounded bg-slate-100" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : posts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/80 bg-white py-14 px-6 text-center shadow-xs space-y-2">
                    <MessageCircle className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="text-sm font-bold text-slate-700">
                        {debouncedSearch || activeTab !== "all"
                            ? "Tidak ada postingan yang sesuai filter."
                            : "Belum ada postingan di forum."}
                    </p>
                    <p className="text-xs text-slate-400">
                        Jadilah yang pertama membagikan informasi atau memulai diskusi di atas.
                    </p>
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden divide-y divide-slate-100">
                    {posts.map((post) => {
                        const isOwner = String(post.user_id) === String(user.id);
                        const canManagePost = isOwner || isSuperadmin;
                        const comments = post.comments || [];
                        const commentCount = post.comments_count ?? comments.length;
                        const likesCount = Number(post.likes_count || 0);
                        const repostsCount = Number(post.reposts_count || 0);
                        const isCommentsOpen = Boolean(openCommentBox[post.id]);
                        const postImages = getPostImageUrls(post, authUrl);
                        const firstLink = extractFirstUrl(post.content || "");
                        const authorFungsi = getAuthorFungsi(post.user);

                        return (
                            <article
                                key={post.id}
                                id={`forum-post-${post.id}`}
                                className={`p-4 sm:p-5 transition-colors ${
                                    highlightedPostId === post.id
                                        ? "bg-blue-50/50 ring-2 ring-inset ring-[#005baa]/30"
                                        : "hover:bg-slate-50/40"
                                }`}
                            >
                                <div className="flex items-start gap-3">
                                    {/* Avatar Kiri */}
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={getUserPhotoUrl(post.user?.photo_path)}
                                        alt={formatAuthorName(post.user)}
                                        className="h-9 w-9 sm:h-11 sm:w-11 rounded-full object-cover ring-1 ring-slate-200 shrink-0 bg-slate-100"
                                        onError={(e) => {
                                            e.currentTarget.src = "/assets/images/noimage.webp";
                                        }}
                                    />

                                    {/* Konten Utama Kanan */}
                                    <div className="min-w-0 flex-1">
                                        {/* Baris Header: Nama + Fungsi di sampingnya + Waktu + Status + Menu ... */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                                <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                                                    {formatAuthorName(post.user)}
                                                </h3>
                                                <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#005baa] leading-none">
                                                    {authorFungsi}
                                                </span>
                                                <span className="text-slate-400 text-xs">·</span>
                                                <span
                                                    className="text-xs font-medium text-slate-500"
                                                    title={new Date(post.created_at).toLocaleString("id-ID")}
                                                >
                                                    {formatRelativeTime(post.created_at)}
                                                </span>
                                                {(post.is_edited || post.edited_at) && (
                                                    <span
                                                        className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[10px] font-semibold text-slate-500"
                                                        title={
                                                            post.edited_at
                                                                ? `Diedit pada ${new Date(post.edited_at).toLocaleString("id-ID")}`
                                                                : "Postingan telah diedit"
                                                        }
                                                    >
                                                        Edited
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">

                                                {/* Menu ... ala Twitter untuk pemilik / superadmin */}
                                                {canManagePost && (
                                                    <div
                                                        className="relative"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setOpenMenuPostId((cur) =>
                                                                    cur === post.id ? null : post.id
                                                                )
                                                            }
                                                            title="Opsi postingan"
                                                            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                                                        >
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </button>

                                                        {openMenuPostId === post.id && (
                                                            <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg text-xs">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenEditModal(post)}
                                                                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5 text-[#005baa]" />
                                                                    <span>Edit Post</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={togglingStatusId === post.id}
                                                                    onClick={() => handleToggleStatus(post)}
                                                                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                                                                >
                                                                    {post.status === "open" ? (
                                                                        <>
                                                                            <Lock className="h-3.5 w-3.5 text-amber-600" />
                                                                            <span>Set Close (Tutup Komentar)</span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <LockOpen className="h-3.5 w-3.5 text-emerald-600" />
                                                                            <span>Set Open (Buka Komentar)</span>
                                                                        </>
                                                                    )}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenMenuPostId(null);
                                                                        setDeleteTarget({
                                                                            type: "post",
                                                                            id: post.id,
                                                                            label: "postingan ini beserta seluruh komentarnya",
                                                                        });
                                                                    }}
                                                                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                    <span>Hapus Post</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Isi Teks Postingan (auto-link bisa diklik) */}
                                        {post.content?.trim() && (
                                            <p className="mt-1.5 text-[14px] text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                                                {renderLinkedText(post.content)}
                                            </p>
                                        )}

                                        {/* Media Gambar Carousel ala Instagram / TikTok + Bar Link "Pelajari lebih lanjut >" */}
                                        {postImages.length > 0 ? (
                                            <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                                                <PostImageCarousel
                                                    images={postImages}
                                                    onOpenLightbox={(idx) =>
                                                        setLightbox({ images: postImages, index: idx })
                                                    }
                                                />
                                                {firstLink && (
                                                    <a
                                                        href={firstLink.href}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center justify-between gap-3 bg-slate-950 px-4 py-3 text-white hover:bg-slate-900 transition"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold leading-tight">
                                                                Pelajari lebih lanjut
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                                                {firstLink.host}
                                                            </div>
                                                        </div>
                                                        <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                                                    </a>
                                                )}
                                            </div>
                                        ) : (
                                            firstLink && (
                                                <a
                                                    href={firstLink.href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-slate-950 px-4 py-3 text-white hover:bg-slate-900 transition shadow-2xs"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <ExternalLink className="h-4 w-4 text-sky-400 shrink-0" />
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold leading-tight">
                                                                Pelajari lebih lanjut
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                                                {firstLink.host}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                                                </a>
                                            )
                                        )}

                                        {/* ACTION BAR ALA TWITTER: Komentar, Repost, Like (+ Salin) */}
                                        <div className="mt-3 flex items-center justify-between max-w-md text-slate-500">
                                            {/* 1. Komentar */}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setOpenCommentBox((prev) => ({
                                                        ...prev,
                                                        [post.id]: !prev[post.id],
                                                    }))
                                                }
                                                className={`group inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 text-xs font-semibold transition cursor-pointer ${
                                                    isCommentsOpen
                                                        ? "text-[#005baa] bg-blue-50"
                                                        : "hover:text-[#005baa] hover:bg-blue-50/70"
                                                }`}
                                                title={
                                                    post.status === "open"
                                                        ? "Lihat / tulis komentar"
                                                        : "Lihat komentar (diskusi ditutup)"
                                                }
                                            >
                                                <MessageCircle className="h-4 w-4" />
                                                <span>{commentCount}</span>
                                            </button>

                                            {/* 2. Repost (Tombol panah melingkar ala Twitter) */}
                                            <button
                                                type="button"
                                                onClick={() => handleToggleRepost(post)}
                                                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                                                    post.reposted_by_me
                                                        ? "text-emerald-600 bg-emerald-50"
                                                        : "hover:text-emerald-600 hover:bg-emerald-50/70"
                                                }`}
                                                title={post.reposted_by_me ? "Batalkan repost" : "Repost"}
                                            >
                                                <Repeat2 className="h-4 w-4" />
                                                <span>{repostsCount}</span>
                                            </button>

                                            {/* 3. Like (ikon hati untuk like/unlike, angka untuk lihat daftar yang like) */}
                                            <div
                                                className={`inline-flex items-center rounded-full text-xs font-semibold transition ${
                                                    post.liked_by_me
                                                        ? "text-rose-600 bg-rose-50"
                                                        : "hover:text-rose-600 hover:bg-rose-50/70"
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleLike(post)}
                                                    className={`inline-flex items-center gap-1.5 py-1 cursor-pointer ${
                                                        likesCount > 0 ? "pl-2 pr-1" : "px-2"
                                                    }`}
                                                    title={post.liked_by_me ? "Batal suka" : "Suka"}
                                                >
                                                    <Heart
                                                        className={`h-4 w-4 ${
                                                            post.liked_by_me ? "fill-rose-600 text-rose-600" : ""
                                                        }`}
                                                    />
                                                    {likesCount === 0 && <span>0</span>}
                                                </button>
                                                {likesCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleOpenLikesModal("post", post.id, likesCount)
                                                        }
                                                        className="pr-2 pl-0.5 py-1 hover:underline cursor-pointer"
                                                        title="Lihat daftar yang menyukai"
                                                    >
                                                        {likesCount}
                                                    </button>
                                                )}
                                            </div>

                                            {/* 4. Salin / Bagikan */}
                                            <button
                                                type="button"
                                                onClick={() => handleSharePost(post)}
                                                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold hover:text-[#005baa] hover:bg-blue-50/70 transition cursor-pointer"
                                                title="Salin konten / tautan postingan"
                                            >
                                                {copiedPostId === post.id ? (
                                                    <>
                                                        <Check className="h-4 w-4 text-emerald-600" />
                                                        <span className="text-[11px] text-emerald-600">Tersalin</span>
                                                    </>
                                                ) : (
                                                    <Share2 className="h-4 w-4" />
                                                )}
                                            </button>
                                        </div>

                                        {/* AREA KOMENTAR (Default tersembunyi; tampil saat ikon komentar diklik) */}
                                        {isCommentsOpen && (() => {
                                            const rootComments = comments.filter((c) => !c.parent_id);
                                            const repliesByParent = comments.reduce<Record<number, ForumCommentItem[]>>(
                                                (acc, c) => {
                                                    if (c.parent_id) {
                                                        if (!acc[c.parent_id]) acc[c.parent_id] = [];
                                                        acc[c.parent_id].push(c);
                                                    }
                                                    return acc;
                                                },
                                                {}
                                            );
                                            const visibleRoots = isCommentsOpen
                                                ? rootComments
                                                : rootComments.slice(-2);
                                            const activeReply = replyTargets[post.id] || null;

                                            const renderCommentCard = (
                                                comment: ForumCommentItem,
                                                isReply: boolean,
                                                parentAuthorName?: string
                                            ) => {
                                                const canDeleteComment =
                                                    String(comment.user_id) === String(user.id) ||
                                                    isOwner ||
                                                    isSuperadmin;
                                                const cLikes = Number(comment.likes_count || 0);
                                                const replyToName =
                                                    comment.reply_to_user?.call_name ||
                                                    comment.reply_to_user?.name ||
                                                    parentAuthorName ||
                                                    null;
                                                const alreadyStartsWithMention =
                                                    replyToName &&
                                                    comment.content
                                                        .trim()
                                                        .toLowerCase()
                                                        .startsWith(`@${replyToName.toLowerCase()}`);

                                                return (
                                                    <div
                                                        key={comment.id}
                                                        className={`rounded-xl border px-3 py-2 flex items-start gap-2.5 ${
                                                            isReply
                                                                ? "bg-white border-slate-200/80"
                                                                : "bg-slate-50/90 border-slate-100"
                                                        }`}
                                                    >
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={getUserPhotoUrl(comment.user?.photo_path)}
                                                            alt={formatAuthorName(comment.user)}
                                                            className={`${
                                                                isReply ? "h-6 w-6" : "h-7 w-7"
                                                            } rounded-full object-cover shrink-0 bg-slate-200 mt-0.5`}
                                                            onError={(e) => {
                                                                e.currentTarget.src = "/assets/images/noimage.webp";
                                                            }}
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className="text-xs font-bold text-slate-900">
                                                                        {formatAuthorName(comment.user)}
                                                                    </span>
                                                                    <span className="rounded-full bg-slate-200/70 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600">
                                                                        {getAuthorFungsi(comment.user)}
                                                                    </span>
                                                                    <span className="text-[10px] text-slate-400">
                                                                        · {formatRelativeTime(comment.created_at)}
                                                                    </span>
                                                                    {(comment.is_edited || comment.edited_at) && (
                                                                        <span className="rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[9px] font-semibold text-slate-500">
                                                                            Edited
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {canDeleteComment && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setDeleteTarget({
                                                                                type: "comment",
                                                                                id: comment.id,
                                                                                postId: post.id,
                                                                                label: isReply
                                                                                    ? "balasan ini"
                                                                                    : "komentar ini beserta balasannya",
                                                                            })
                                                                        }
                                                                        title="Hapus komentar"
                                                                        className="text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <p className="mt-1 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                                                                {isReply && replyToName && !alreadyStartsWithMention && (
                                                                    <span className="font-bold text-[#005baa] mr-1">
                                                                        @{replyToName}
                                                                    </span>
                                                                )}
                                                                {renderLinkedText(comment.content)}
                                                            </p>

                                                            {/* Aksi Komentar: Like & Balas */}
                                                            <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                                                                <div
                                                                    className={`inline-flex items-center gap-1 transition ${
                                                                        comment.liked_by_me
                                                                            ? "text-rose-600"
                                                                            : "hover:text-rose-600"
                                                                    }`}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleToggleCommentLike(post.id, comment)
                                                                        }
                                                                        className="inline-flex items-center gap-1 cursor-pointer"
                                                                        title={
                                                                            comment.liked_by_me ? "Batal suka" : "Suka"
                                                                        }
                                                                    >
                                                                        <Heart
                                                                            className={`h-3.5 w-3.5 ${
                                                                                comment.liked_by_me
                                                                                    ? "fill-rose-600 text-rose-600"
                                                                                    : ""
                                                                            }`}
                                                                        />
                                                                        {cLikes === 0 && <span>Suka</span>}
                                                                    </button>
                                                                    {cLikes > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleOpenLikesModal(
                                                                                    "comment",
                                                                                    comment.id,
                                                                                    cLikes
                                                                                )
                                                                            }
                                                                            className="hover:underline cursor-pointer"
                                                                            title="Lihat daftar yang menyukai komentar"
                                                                        >
                                                                            {cLikes}
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {post.status === "open" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleStartReply(post.id, comment)}
                                                                        className="inline-flex items-center gap-1 hover:text-[#005baa] transition cursor-pointer"
                                                                    >
                                                                        <CornerDownRight className="h-3.5 w-3.5" />
                                                                        <span>Balas</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            };

                                            return (
                                                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                                                    {rootComments.length > 0 && (
                                                        <div className="space-y-2.5 border-l-2 border-slate-100 pl-3">
                                                            {visibleRoots.map((root) => {
                                                                const childReplies = repliesByParent[root.id] || [];
                                                                const visibleReplies = isCommentsOpen
                                                                    ? childReplies
                                                                    : childReplies.slice(-2);

                                                                return (
                                                                    <div key={root.id} className="space-y-2">
                                                                        {renderCommentCard(root, false)}

                                                                        {visibleReplies.length > 0 && (
                                                                            <div className="ml-5 sm:ml-7 space-y-1.5 border-l-2 border-blue-100 pl-2.5">
                                                                                {!isCommentsOpen &&
                                                                                    childReplies.length > 2 && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                setOpenCommentBox((prev) => ({
                                                                                                    ...prev,
                                                                                                    [post.id]: true,
                                                                                                }))
                                                                                            }
                                                                                            className="text-[11px] font-bold text-[#005baa] hover:underline cursor-pointer"
                                                                                        >
                                                                                            Lihat {childReplies.length - 2} balasan sebelumnya
                                                                                        </button>
                                                                                    )}
                                                                                {visibleReplies.map((reply) =>
                                                                                    renderCommentCard(
                                                                                        reply,
                                                                                        true,
                                                                                        root.user?.call_name ||
                                                                                            root.user?.name ||
                                                                                            undefined
                                                                                    )
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}

                                                            {!isCommentsOpen && rootComments.length > 2 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setOpenCommentBox((prev) => ({
                                                                            ...prev,
                                                                            [post.id]: true,
                                                                        }))
                                                                    }
                                                                    className="text-[11px] font-bold text-[#005baa] hover:underline cursor-pointer"
                                                                >
                                                                    Lihat semua {commentCount} komentar
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Input Komentar / Balasan (Hanya jika Open) */}
                                                    {post.status === "open" ? (
                                                        <div className="space-y-1.5">
                                                            {activeReply && (
                                                                <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-100 px-3 py-1.5 text-[11px] text-[#005baa]">
                                                                    <span className="truncate">
                                                                        Membalas komentar{" "}
                                                                        <strong>@{activeReply.authorName}</strong>
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setReplyTargets((prev) => ({
                                                                                ...prev,
                                                                                [post.id]: null,
                                                                            }))
                                                                        }
                                                                        className="font-bold text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                                                                    >
                                                                        Batal ✕
                                                                    </button>
                                                                </div>
                                                            )}
                                                            <form
                                                                onSubmit={(e) => handleAddComment(post, e)}
                                                                className="flex items-center gap-2"
                                                            >
                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                <img
                                                                    src={getUserPhotoUrl(user?.photo_path)}
                                                                    alt={myName}
                                                                    className="h-7 w-7 rounded-full object-cover shrink-0 bg-slate-100"
                                                                    onError={(e) => {
                                                                        e.currentTarget.src = "/assets/images/noimage.webp";
                                                                    }}
                                                                />
                                                                <input
                                                                    ref={(el) => {
                                                                        commentInputRefs.current[post.id] = el;
                                                                    }}
                                                                    type="text"
                                                                    maxLength={1000}
                                                                    value={commentDrafts[post.id] || ""}
                                                                    onChange={(e) =>
                                                                        setCommentDrafts((prev) => ({
                                                                            ...prev,
                                                                            [post.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    placeholder={
                                                                        activeReply
                                                                            ? `Tulis balasan untuk @${activeReply.authorName}...`
                                                                            : "Tulis komentar..."
                                                                    }
                                                                    className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                                                                />
                                                                <button
                                                                    type="submit"
                                                                    disabled={
                                                                        submittingCommentId === post.id ||
                                                                        !(commentDrafts[post.id] || "").trim()
                                                                    }
                                                                    className="inline-flex items-center gap-1 rounded-full bg-[#005baa] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#00448a] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                                                                >
                                                                    <Send className="h-3.5 w-3.5" />
                                                                    <span className="hidden sm:inline">
                                                                        {submittingCommentId === post.id
                                                                            ? "..."
                                                                            : activeReply
                                                                            ? "Balas"
                                                                            : "Kirim"}
                                                                    </span>
                                                                </button>
                                                            </form>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-[11px] font-medium text-slate-500">
                                                            <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                                            <span>
                                                                Postingan ini berstatus <strong>Close</strong> — komentar ditutup oleh penulis.
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </article>
                        );
                    })}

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

            {/* Modal Daftar Pengguna yang Menyukai */}
            {likesModal && (
                <div
                    onClick={() => setLikesModal(null)}
                    className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]"
                    >
                        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                                    <Heart className="h-4 w-4 fill-rose-600" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900">
                                        Disukai oleh
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {likesModal.count} orang menyukai{" "}
                                        {likesModal.type === "post" ? "postingan ini" : "komentar ini"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLikesModal(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                                aria-label="Tutup"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="overflow-y-auto divide-y divide-slate-100 px-2 py-2">
                            {loadingLikers ? (
                                <div className="space-y-2 p-3">
                                    {[1, 2, 3].map((n) => (
                                        <div key={n} className="flex items-center gap-3 animate-pulse">
                                            <div className="h-9 w-9 rounded-full bg-slate-200 shrink-0" />
                                            <div className="flex-1 space-y-1.5">
                                                <div className="h-3 w-36 rounded bg-slate-200" />
                                                <div className="h-2.5 w-24 rounded bg-slate-100" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : likersError ? (
                                <div className="m-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                                    {likersError}
                                </div>
                            ) : likers.length === 0 ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Belum ada yang menyukai{" "}
                                    {likesModal.type === "post" ? "postingan ini." : "komentar ini."}
                                </div>
                            ) : (
                                likers.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50 transition"
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={getUserPhotoUrl(item.user?.photo_path)}
                                            alt={formatAuthorName(item.user)}
                                            className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200 shrink-0 bg-slate-100"
                                            onError={(e) => {
                                                e.currentTarget.src = "/assets/images/noimage.webp";
                                            }}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <p className="text-xs font-bold text-slate-900 truncate">
                                                    {formatAuthorName(item.user)}
                                                </p>
                                                {String(item.user_id) === String(user.id) && (
                                                    <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-semibold text-slate-500">
                                                        Anda
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-100 px-2 py-0.2 text-[10px] font-semibold text-[#005baa] truncate max-w-[180px]">
                                                    {getAuthorFungsi(item.user)}
                                                </span>
                                                {item.liked_at && (
                                                    <span className="text-[10px] text-slate-400 shrink-0">
                                                        · {formatRelativeTime(item.liked_at)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Edit Postingan */}
            {editingPost && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <form
                        onSubmit={handleSaveEditPost}
                        className="w-full max-w-lg rounded-2xl bg-white p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-extrabold text-slate-900">Edit Post</h3>
                            <button
                                type="button"
                                onClick={() => setEditingPost(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <textarea
                                rows={4}
                                maxLength={2000}
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                placeholder="Tulis isi postingan (opsional jika ada foto)..."
                                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                            />

                            {(editKeepImages.length > 0 || editNewImages.length > 0) && (
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-semibold text-slate-500">
                                        {editKeepImages.length + editNewImages.length} / {MAX_FORUM_IMAGES} foto
                                    </div>
                                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                        {editKeepImages.map((img, idx) => (
                                            <div
                                                key={img.path}
                                                className="relative shrink-0 h-20 w-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={img.url}
                                                    alt={`Foto ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEditKeepImages((prev) =>
                                                            prev.filter((_, i) => i !== idx)
                                                        )
                                                    }
                                                    title="Hapus foto"
                                                    className="absolute top-1 right-1 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 transition cursor-pointer"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                        {editNewImages.map((img, idx) => (
                                            <div
                                                key={img.preview}
                                                className="relative shrink-0 h-20 w-20 rounded-xl overflow-hidden border border-blue-200 bg-blue-50/40"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={img.preview}
                                                    alt={`Foto baru ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <span className="absolute bottom-1 left-1 rounded-full bg-[#005baa] px-1.5 py-0.2 text-[9px] font-bold text-white">
                                                    Baru
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEditNewImages((prev) => {
                                                            const target = prev[idx];
                                                            if (target?.preview) URL.revokeObjectURL(target.preview);
                                                            return prev.filter((_, i) => i !== idx);
                                                        })
                                                    }
                                                    title="Hapus foto baru"
                                                    className="absolute top-1 right-1 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 transition cursor-pointer"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <input
                                        ref={editFileInputRef}
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={handlePickEditImage}
                                        className="hidden"
                                    />
                                    <button
                                        type="button"
                                        disabled={editKeepImages.length + editNewImages.length >= MAX_FORUM_IMAGES}
                                        onClick={() => editFileInputRef.current?.click()}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#005baa] hover:border-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <ImagePlus className="h-3.5 w-3.5" />
                                        <span>
                                            Tambah Foto ({editKeepImages.length + editNewImages.length}/{MAX_FORUM_IMAGES})
                                        </span>
                                    </button>
                                </div>
                                <span className="text-[11px] font-medium text-slate-400">
                                    {editContent.length}/2000
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={isSavingEdit}
                                onClick={() => setEditingPost(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={
                                    isSavingEdit ||
                                    (!editContent.trim() &&
                                        editKeepImages.length + editNewImages.length === 0)
                                }
                                className="rounded-xl bg-[#005baa] px-4 py-2 text-xs font-bold text-white hover:bg-[#00448a] transition disabled:opacity-50 cursor-pointer"
                            >
                                {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal Konfirmasi Hapus */}
            {deleteTarget && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <Trash2 className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">Konfirmasi Hapus</h3>
                                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                                    Apakah Anda yakin ingin menghapus {deleteTarget.label}? Tindakan ini tidak dapat dibatalkan.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition disabled:opacity-50 cursor-pointer"
                            >
                                {isDeleting ? "Menghapus..." : "Ya, Hapus"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Lightbox Preview Foto (mendukung navigasi geser multi-foto) */}
            {lightbox && (
                <div
                    onClick={() => setLightbox(null)}
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4 cursor-zoom-out"
                >
                    {lightbox.images.length > 1 && (
                        <div className="absolute top-5 left-5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                            {lightbox.index + 1} / {lightbox.images.length}
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => setLightbox(null)}
                        className="absolute top-5 right-5 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition cursor-pointer"
                    >
                        <X className="h-5 w-5" />
                    </button>

                    {lightbox.images.length > 1 && lightbox.index > 0 && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setLightbox((prev) =>
                                    prev && prev.index > 0
                                        ? { ...prev, index: prev.index - 1 }
                                        : prev
                                );
                            }}
                            aria-label="Foto sebelumnya"
                            className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 transition cursor-pointer"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                    )}

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={lightbox.images[lightbox.index]}
                        alt={`Preview foto ${lightbox.index + 1}`}
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl cursor-default"
                    />

                    {lightbox.images.length > 1 && lightbox.index < lightbox.images.length - 1 && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setLightbox((prev) =>
                                    prev && prev.index < prev.images.length - 1
                                        ? { ...prev, index: prev.index + 1 }
                                        : prev
                                );
                            }}
                            aria-label="Foto berikutnya"
                            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 transition cursor-pointer"
                        >
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    )}

                    {lightbox.images.length > 1 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5"
                        >
                            {lightbox.images.map((_, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() =>
                                        setLightbox((prev) => (prev ? { ...prev, index: idx } : prev))
                                    }
                                    aria-label={`Lihat foto ${idx + 1}`}
                                    className={`rounded-full transition-all cursor-pointer ${
                                        idx === lightbox.index
                                            ? "h-2 w-2 bg-white scale-110"
                                            : "h-1.5 w-1.5 bg-slate-300/60 hover:bg-slate-200"
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

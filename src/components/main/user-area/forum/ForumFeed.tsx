"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    Check,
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
    image_url?: string | null;
    status: "open" | "closed";
    created_at: string;
    updated_at: string;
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
    return author?.role?.level === "superadmin" ? "Super Admin" : "BBPOM Mataram";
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

    // Composer state
    const [newContent, setNewContent] = useState("");
    const [newImageFile, setNewImageFile] = useState<File | null>(null);
    const [newImagePreview, setNewImagePreview] = useState<string | null>(null);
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
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    // Modal edit postingan
    const [editingPost, setEditingPost] = useState<ForumPostItem | null>(null);
    const [editContent, setEditContent] = useState("");
    const [editImageFile, setEditImageFile] = useState<File | null>(null);
    const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
    const [removeEditImage, setRemoveEditImage] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const editFileInputRef = useRef<HTMLInputElement>(null);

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
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
            setBannerNotice({ type: "error", text: "Ukuran gambar maksimal 4 MB." });
            return;
        }
        setNewImageFile(file);
        setNewImagePreview(URL.createObjectURL(file));
    };

    const clearImage = () => {
        setNewImageFile(null);
        setNewImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleCreatePost = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!newContent.trim() || isPosting) return;

        setIsPosting(true);
        setBannerNotice(null);
        try {
            const fd = new FormData();
            fd.append("content", newContent.trim());
            if (newImageFile) {
                fd.append("image", newImageFile);
            }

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
        setEditImageFile(null);
        setEditImagePreview(resolveMediaUrl(post.image_url, authUrl));
        setRemoveEditImage(false);
        if (editFileInputRef.current) editFileInputRef.current.value = "";
    };

    const handlePickEditImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
            setBannerNotice({ type: "error", text: "Ukuran gambar maksimal 4 MB." });
            return;
        }
        setEditImageFile(file);
        setEditImagePreview(URL.createObjectURL(file));
        setRemoveEditImage(false);
    };

    const handleSaveEditPost = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingPost || !editContent.trim() || isSavingEdit) return;

        setIsSavingEdit(true);
        setBannerNotice(null);
        try {
            const fd = new FormData();
            fd.append("content", editContent.trim());
            if (removeEditImage) {
                fd.append("remove_image", "1");
            }
            if (editImageFile) {
                fd.append("image", editImageFile);
            }

            const res = await api.post(`${authUrl}/api/forum/posts/${editingPost.id}`, fd, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            const updated: ForumPostItem = res.data?.data;
            if (updated) {
                setPosts((prev) => prev.map((p) => (p.id === editingPost.id ? updated : p)));
            }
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
                            placeholder="Apa yang ingin Anda bagikan hari ini? (Sertakan link https://... jika ingin tampil tombol buka tautan)"
                            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                        />

                        {newImagePreview && (
                            <div className="relative mt-2.5 inline-block rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={newImagePreview}
                                    alt="Preview lampiran"
                                    className="max-h-64 w-auto object-contain"
                                />
                                <button
                                    type="button"
                                    onClick={clearImage}
                                    title="Hapus gambar"
                                    className="absolute top-2 right-2 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 transition cursor-pointer"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 pl-0 sm:pl-13">
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={handlePickImage}
                            className="hidden"
                        />
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#005baa] hover:border-blue-200 transition cursor-pointer"
                        >
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>Lampiran Foto</span>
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
                            disabled={isPosting || !newContent.trim() || tableMissing}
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
                        const fullImageUrl = resolveMediaUrl(post.image_url, authUrl);
                        const firstLink = extractFirstUrl(post.content);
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
                                                                    <span>Edit Postingan</span>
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
                                                                    <span>Hapus Postingan</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Isi Teks Postingan (auto-link bisa diklik) */}
                                        <p className="mt-1.5 text-[14px] text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                                            {renderLinkedText(post.content)}
                                        </p>

                                        {/* Media Gambar + Bar Link "Pelajari lebih lanjut >" ala Twitter */}
                                        {fullImageUrl ? (
                                            <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                                                <button
                                                    type="button"
                                                    onClick={() => setLightboxUrl(fullImageUrl)}
                                                    className="block w-full cursor-zoom-in overflow-hidden bg-slate-100/60"
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={fullImageUrl}
                                                        alt="Lampiran postingan"
                                                        className="w-full max-h-[420px] object-cover hover:opacity-95 transition"
                                                    />
                                                </button>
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

                                            {/* 3. Like */}
                                            <button
                                                type="button"
                                                onClick={() => handleToggleLike(post)}
                                                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                                                    post.liked_by_me
                                                        ? "text-rose-600 bg-rose-50"
                                                        : "hover:text-rose-600 hover:bg-rose-50/70"
                                                }`}
                                                title={post.liked_by_me ? "Batal suka" : "Suka"}
                                            >
                                                <Heart
                                                    className={`h-4 w-4 ${
                                                        post.liked_by_me ? "fill-rose-600 text-rose-600" : ""
                                                    }`}
                                                />
                                                <span>{likesCount}</span>
                                            </button>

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
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleCommentLike(post.id, comment)}
                                                                    className={`inline-flex items-center gap-1 transition cursor-pointer ${
                                                                        comment.liked_by_me
                                                                            ? "text-rose-600"
                                                                            : "hover:text-rose-600"
                                                                    }`}
                                                                >
                                                                    <Heart
                                                                        className={`h-3.5 w-3.5 ${
                                                                            comment.liked_by_me
                                                                                ? "fill-rose-600 text-rose-600"
                                                                                : ""
                                                                        }`}
                                                                    />
                                                                    <span>{cLikes > 0 ? cLikes : "Suka"}</span>
                                                                </button>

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

            {/* Modal Edit Postingan */}
            {editingPost && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <form
                        onSubmit={handleSaveEditPost}
                        className="w-full max-w-lg rounded-2xl bg-white p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-extrabold text-slate-900">Edit Postingan</h3>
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
                                required
                                maxLength={2000}
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                placeholder="Tulis isi postingan..."
                                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                            />

                            {editImagePreview && (
                                <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={editImagePreview}
                                        alt="Preview foto"
                                        className="max-h-52 w-auto object-contain"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditImageFile(null);
                                            setEditImagePreview(null);
                                            setRemoveEditImage(true);
                                            if (editFileInputRef.current) editFileInputRef.current.value = "";
                                        }}
                                        title="Hapus foto"
                                        className="absolute top-2 right-2 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900 transition cursor-pointer"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <input
                                        ref={editFileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={handlePickEditImage}
                                        className="hidden"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => editFileInputRef.current?.click()}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#005baa] hover:border-blue-200 transition cursor-pointer"
                                    >
                                        <ImagePlus className="h-3.5 w-3.5" />
                                        <span>{editImagePreview ? "Ganti Foto" : "Tambah Foto"}</span>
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
                                disabled={isSavingEdit || !editContent.trim()}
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

            {/* Lightbox Preview Foto */}
            {lightboxUrl && (
                <div
                    onClick={() => setLightboxUrl(null)}
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 cursor-zoom-out"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxUrl(null)}
                        className="absolute top-5 right-5 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition cursor-pointer"
                    >
                        <X className="h-5 w-5" />
                    </button>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={lightboxUrl}
                        alt="Preview penuh"
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl cursor-default"
                    />
                </div>
            )}
        </div>
    );
}

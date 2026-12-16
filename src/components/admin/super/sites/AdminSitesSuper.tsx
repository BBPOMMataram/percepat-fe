"use client"
import api from "@/utils/api"
import { AppData } from "@/types/app-data"
import { getSiteLinkKind, resolveSiteLink, resolveSiteLogo } from "@/utils/siteHelpers"
import { useCallback, useEffect, useMemo, useState } from "react"

const AUTH_URL = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH

const MAX_LOGO_BYTES = 2 * 1024 * 1024
const LOGO_ACCEPT = ".webp,.png,.jpg,.jpeg,.svg,image/webp,image/png,image/jpeg,image/svg+xml"
const LOGO_EXT = ["webp", "png", "jpg", "jpeg", "svg"]

type LinkFilter = "" | "domain" | "internal"
type StatusFilter = "" | "active" | "inactive"

interface EmployeeOption {
    id: string
    name: string
    call_name?: string | null
    nip?: string | null
}

interface SiteForm {
    name: string
    expanation_name: string
    desc: string
    link: string
    pic: string
    user_ids: string[]
    is_active: boolean
}

const emptyForm: SiteForm = { name: "", expanation_name: "", desc: "", link: "", pic: "", user_ids: [], is_active: true }

/** Validasi ringan di sisi klien (validasi utama tetap di backend). */
const validateLink = (link: string): string | null => {
    const v = link.trim()
    if (!v) return "Domain / link tujuan wajib diisi."
    if (/\s/.test(v)) return "Link tidak boleh mengandung spasi."
    if (/^https?:\/\//i.test(v)) {
        try {
            new URL(v)
            return null
        } catch {
            return "Format URL tidak valid. Contoh: https://appbaru.bbpommataram.id"
        }
    }
    if (v.startsWith("/") && !v.startsWith("//")) return null
    return 'Link harus diawali http:// / https:// (domain) atau "/" (path internal), mis. /simanris.'
}

const extractError = (e: any, fallback: string): string => {
    if (e?.response?.status === 403) return "Akses ditolak: hanya superadmin."
    if (e?.response?.status === 413) return "Ukuran file terlalu besar (maks. 2 MB)."
    const errs = (e?.response?.data?.errors || {}) as Record<string, string[]>
    return String(Object.values(errs)?.[0]?.[0] || e?.response?.data?.message || fallback)
}

const displayName = (u: { name?: string | null; call_name?: string | null }) => {
    const call = (u.call_name ?? "").trim()
    return call && call !== "-" ? call : (u.name ?? "").trim()
}

export default function AdminSitesSuper() {
    const [sites, setSites] = useState<AppData[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [searchInput, setSearchInput] = useState("")
    const [search, setSearch] = useState("")
    const [linkFilter, setLinkFilter] = useState<LinkFilter>("")
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("")
    const [togglingId, setTogglingId] = useState<number | null>(null)
    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)

    // daftar pegawai aktif untuk multi-select PIC
    const [employees, setEmployees] = useState<EmployeeOption[]>([])
    const [employeesLoading, setEmployeesLoading] = useState(false)
    const [employeeQuery, setEmployeeQuery] = useState("")

    // modal tambah / edit
    const [modalOpen, setModalOpen] = useState(false)
    const [editing, setEditing] = useState<AppData | null>(null)
    const [form, setForm] = useState<SiteForm>({ ...emptyForm })
    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [logoPreview, setLogoPreview] = useState<string | null>(null)
    const [removeLogo, setRemoveLogo] = useState(false)
    const [formError, setFormError] = useState("")
    const [saving, setSaving] = useState(false)

    // modal hapus
    const [deleting, setDeleting] = useState<AppData | null>(null)
    const [deleteConfirmText, setDeleteConfirmText] = useState("")

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text })
        setTimeout(() => setFlash(null), 4000)
    }

    const loadSites = useCallback(async () => {
        setLoading(true)
        setError("")
        try {
            const params = new URLSearchParams()
            if (search.trim()) params.set("search", search.trim())
            const qs = params.toString()
            const res = await api.get(`${AUTH_URL}/api/super/sites${qs ? `?${qs}` : ""}`)
            setSites(res.data?.data || [])
        } catch (e: any) {
            console.error(e)
            setError(extractError(e, "Gagal memuat data aplikasi."))
        } finally {
            setLoading(false)
        }
    }, [search])

    useEffect(() => {
        loadSites()
    }, [loadSites])

    const loadEmployees = useCallback(async () => {
        if (employees.length > 0 || employeesLoading) return
        setEmployeesLoading(true)
        try {
            const res = await api.get(`${AUTH_URL}/api/get-all-users`)
            const list: any[] = Array.isArray(res.data) ? res.data : (res.data?.data || [])
            // utamakan pegawai (punya data employee); fallback seluruh user aktif bila tidak ada
            const pegawai = list.filter((u) => u?.employee)
            const source = pegawai.length > 0 ? pegawai : list
            setEmployees(
                source
                    .map((u) => ({ id: String(u.id), name: u.name ?? "", call_name: u.call_name ?? null, nip: u.employee?.nip ?? null }))
                    .sort((a, b) => a.name.localeCompare(b.name, "id"))
            )
        } catch (e) {
            console.error("Gagal memuat daftar pegawai:", e)
        } finally {
            setEmployeesLoading(false)
        }
    }, [employees.length, employeesLoading])

    // revoke object URL preview saat diganti / modal ditutup
    useEffect(() => {
        return () => {
            if (logoPreview?.startsWith("blob:")) URL.revokeObjectURL(logoPreview)
        }
    }, [logoPreview])

    const visibleSites = useMemo(() => {
        return sites.filter((s) => {
            if (linkFilter) {
                const kind = getSiteLinkKind(s.link)
                const matchLink = linkFilter === "internal" ? kind === "internal" : kind !== "internal"
                if (!matchLink) return false
            }
            if (statusFilter) {
                const active = s.is_active !== false
                if (statusFilter === "active" && !active) return false
                if (statusFilter === "inactive" && active) return false
            }
            return true
        })
    }, [sites, linkFilter, statusFilter])

    const filteredEmployees = useMemo(() => {
        const q = employeeQuery.trim().toLowerCase()
        if (!q) return employees
        return employees.filter((u) =>
            u.name.toLowerCase().includes(q) ||
            (u.call_name ?? "").toLowerCase().includes(q) ||
            (u.nip ?? "").toLowerCase().includes(q)
        )
    }, [employees, employeeQuery])

    // nama untuk chip PIC terpilih (ambil dari daftar pegawai, fallback dari data site yang diedit)
    const selectedEmployees = useMemo(() => {
        return form.user_ids.map((id) => {
            const fromList = employees.find((u) => u.id === id)
            if (fromList) return fromList
            const fromSite = editing?.users?.find((u) => String(u.id) === id)
            return { id, name: fromSite?.name ?? id, call_name: fromSite?.call_name ?? null }
        })
    }, [form.user_ids, employees, editing])

    const resetModal = () => {
        setForm({ ...emptyForm })
        setLogoFile(null)
        setLogoPreview(null)
        setRemoveLogo(false)
        setFormError("")
        setEmployeeQuery("")
    }

    const openCreate = () => {
        resetModal()
        setEditing(null)
        setModalOpen(true)
        loadEmployees()
    }

    const openEdit = (site: AppData) => {
        resetModal()
        setEditing(site)
        setForm({
            name: site.name ?? "",
            expanation_name: site.expanation_name ?? "",
            desc: site.desc ?? "",
            link: site.link ?? "",
            pic: site.pic_label ?? "",
            user_ids: (site.users ?? []).map((u) => String(u.id)),
            is_active: site.is_active !== false,
        })
        setModalOpen(true)
        loadEmployees()
    }

    const closeModal = () => {
        if (saving) return
        setModalOpen(false)
        setEditing(null)
        resetModal()
    }

    const onPickLogo = (file: File | null) => {
        setFormError("")
        if (!file) {
            setLogoFile(null)
            setLogoPreview(null)
            return
        }
        const ext = (file.name.split(".").pop() || "").toLowerCase()
        if (!LOGO_EXT.includes(ext)) {
            setFormError("Logo harus berformat webp, png, jpg, jpeg, atau svg.")
            return
        }
        if (file.size > MAX_LOGO_BYTES) {
            setFormError("Ukuran logo maksimal 2 MB.")
            return
        }
        setLogoFile(file)
        setRemoveLogo(false)
        setLogoPreview(URL.createObjectURL(file))
    }

    const toggleEmployee = (id: string) => {
        setForm((f) => ({
            ...f,
            user_ids: f.user_ids.includes(id) ? f.user_ids.filter((x) => x !== id) : [...f.user_ids, id],
        }))
    }

    const saveSite = async () => {
        setFormError("")
        if (!form.name.trim()) {
            setFormError("Nama aplikasi wajib diisi.")
            return
        }
        if (form.name.trim().length > 150) {
            setFormError("Nama aplikasi maksimal 150 karakter.")
            return
        }
        const linkErr = validateLink(form.link)
        if (linkErr) {
            setFormError(linkErr)
            return
        }
        if (form.pic.trim().length > 10) {
            setFormError("Label PIC singkat maksimal 10 karakter.")
            return
        }

        const fd = new FormData()
        fd.append("name", form.name.trim())
        fd.append("link", form.link.trim())
        fd.append("expanation_name", form.expanation_name.trim())
        fd.append("desc", form.desc.trim())
        fd.append("pic", form.pic.trim())
        fd.append("is_active", form.is_active ? "1" : "0")
        // sync_users=1 supaya pilihan kosong (hapus semua PIC) tetap tersinkron
        fd.append("sync_users", "1")
        form.user_ids.forEach((id) => fd.append("user_ids[]", id))
        if (logoFile) fd.append("logo", logoFile)
        if (editing && removeLogo && !logoFile) fd.append("remove_logo", "1")

        setSaving(true)
        try {
            if (editing) {
                fd.append("_method", "PUT")
                const res = await api.post(`${AUTH_URL}/api/super/sites/${editing.id}`, fd)
                notify(true, res.data?.message || `Aplikasi "${form.name}" berhasil diperbarui.`)
            } else {
                const res = await api.post(`${AUTH_URL}/api/super/sites`, fd)
                notify(true, res.data?.message || `Aplikasi "${form.name}" berhasil ditambahkan.`)
            }
            setModalOpen(false)
            setEditing(null)
            resetModal()
            loadSites()
        } catch (e: any) {
            setFormError(extractError(e, editing ? "Gagal memperbarui aplikasi." : "Gagal menambahkan aplikasi."))
        } finally {
            setSaving(false)
        }
    }

    const toggleSiteStatus = async (site: AppData) => {
        const currentActive = site.is_active !== false
        const nextActive = !currentActive
        setTogglingId(site.id)
        try {
            await api.patch(`${AUTH_URL}/api/super/sites/${site.id}`, {
                is_active: nextActive,
            })
            setSites((prev) =>
                prev.map((s) => (s.id === site.id ? { ...s, is_active: nextActive } : s))
            )
            notify(
                true,
                `Aplikasi "${site.name}" sekarang berstatus ${nextActive ? "Aktif" : "Nonaktif"}.`
            )
        } catch (e: any) {
            notify(false, extractError(e, "Gagal mengubah status aplikasi."))
        } finally {
            setTogglingId(null)
        }
    }

    const confirmDelete = async () => {
        if (!deleting) return
        setSaving(true)
        try {
            const res = await api.delete(`${AUTH_URL}/api/super/sites/${deleting.id}`)
            notify(true, res.data?.message || `Aplikasi "${deleting.name}" berhasil dihapus.`)
            setDeleting(null)
            setDeleteConfirmText("")
            loadSites()
        } catch (e: any) {
            notify(false, extractError(e, "Gagal menghapus aplikasi."))
        } finally {
            setSaving(false)
        }
    }

    const currentLogo = logoPreview
        ?? (editing && !removeLogo && editing.logo_path ? resolveSiteLogo(editing.logo_path) : null)

    const linkPreview = form.link.trim() ? resolveSiteLink(form.link) : null
    const linkPreviewKind = form.link.trim() && !validateLink(form.link) ? getSiteLinkKind(form.link) : null

    const kindBadge = (kind: ReturnType<typeof getSiteLinkKind>) =>
        kind === "internal"
            ? { label: "Internal", cls: "bg-gray-100 text-gray-600" }
            : kind === "bpom-domain"
                ? { label: "Domain BBPOM", cls: "bg-sky-50 text-sky-700" }
                : { label: "Domain Eksternal", cls: "bg-amber-50 text-amber-700" }

    const labelCls = "mb-1.5 block text-sm font-medium text-gray-700"
    const hintCls = "mt-1 text-xs leading-relaxed text-gray-500"

    return (
        <>
            <div className="bg-white rounded-2xl shadow px-8 py-4 mb-2 flex flex-col gap-1 md:flex-row md:items-center">
                <div className="text-lg font-semibold text-gray-800 uppercase">Manajemen Aplikasi (Sites) SIMANDALIKA</div>
                <h2 className="text-sm font-semibold text-gray-500 uppercase md:ml-auto">Admin Panel Super Admin</h2>
            </div>

            <div className="bg-white rounded-2xl shadow px-4 py-5 md:px-8">
                <p className="text-sm text-gray-500">
                    Perubahan di sini langsung tampil sebagai kartu aplikasi di Landing Page SIMANDALIKA dan Dashboard pegawai.
                </p>

                {/* Toolbar */}
                <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 gap-2">
                        <input
                            type="text"
                            placeholder="Cari nama, link, deskripsi, PIC..."
                            className="input input-bordered w-full lg:max-w-sm"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") setSearch(searchInput) }}
                        />
                        <button className="btn btn-primary shrink-0" onClick={() => setSearch(searchInput)}>Cari</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <select
                            className="select select-bordered w-full sm:w-44"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                        >
                            <option value="">Semua Status</option>
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                        </select>
                        <select
                            className="select select-bordered w-full sm:w-52"
                            value={linkFilter}
                            onChange={(e) => setLinkFilter(e.target.value as LinkFilter)}
                        >
                            <option value="">Semua Tipe Tautan</option>
                            <option value="domain">Domain Eksternal / Subdomain</option>
                            <option value="internal">Path Internal</option>
                        </select>
                        <button type="button" className="btn btn-primary shrink-0" onClick={openCreate}>
                            + Tambah Aplikasi
                        </button>
                    </div>
                </div>

                {flash && (
                    <div className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${flash.ok ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {flash.text}
                    </div>
                )}
                {error && (
                    <div className="mt-4 rounded-xl px-4 py-3 text-sm font-medium bg-red-100 text-red-700">{error}</div>
                )}

                {/* Tabel: lebar kolom tetap + teks boleh turun baris agar tidak tumpang tindih */}
                <div className="mt-6 w-full overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full min-w-[1040px] table-fixed border-collapse text-sm">
                        <colgroup>
                            <col className="w-12" />
                            <col className="w-[22%]" />
                            <col className="w-[20%]" />
                            <col className="w-[18%]" />
                            <col className="w-[16%]" />
                            <col className="w-20" />
                            <col className="w-28" />
                            <col className="w-36" />
                        </colgroup>
                        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-3 py-3 text-center">No</th>
                                <th className="px-3 py-3">Aplikasi</th>
                                <th className="px-3 py-3">Deskripsi</th>
                                <th className="px-3 py-3">Link / Domain</th>
                                <th className="px-3 py-3">PIC</th>
                                <th className="px-3 py-3 text-right">Klik</th>
                                <th className="px-3 py-3 text-center">Status</th>
                                <th className="px-3 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-500">Memuat...</td></tr>
                            ) : visibleSites.length === 0 ? (
                                <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-500">Tidak ada data aplikasi.</td></tr>
                            ) : (
                                visibleSites.map((site, index) => {
                                    const resolved = resolveSiteLink(site.link)
                                    const badge = kindBadge(getSiteLinkKind(site.link))
                                    const picNames = (site.users ?? []).map(displayName).filter(Boolean)
                                    const isActive = site.is_active !== false
                                    return (
                                        <tr key={site.id} className={`align-top transition-colors ${isActive ? "hover:bg-gray-50" : "bg-gray-50/70 opacity-75 hover:opacity-100"}`}>
                                            <td className="px-3 py-3 text-center text-gray-500">{index + 1}</td>

                                            <td className="px-3 py-3">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-50 ring-1 ring-inset ring-black/5">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={resolveSiteLogo(site.logo_path)}
                                                            alt={`Logo ${site.name}`}
                                                            className="h-8 w-8 rounded-md object-contain"
                                                            onError={(e) => { e.currentTarget.src = "/assets/images/bpom.webp" }}
                                                        />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="break-words font-semibold uppercase leading-snug text-gray-900">{site.name}</p>
                                                        {site.expanation_name && (
                                                            <p className="mt-0.5 break-words text-xs leading-snug text-gray-500">{site.expanation_name}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-3 py-3 text-gray-600">
                                                {site.desc ? (
                                                    <p className="line-clamp-3 break-words leading-snug" title={site.desc}>{site.desc}</p>
                                                ) : <span className="text-gray-300">—</span>}
                                            </td>

                                            <td className="px-3 py-3">
                                                <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                                <a
                                                    href={resolved.href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-1 block text-xs leading-snug text-sky-700 [overflow-wrap:anywhere] hover:underline"
                                                    title={`Buka ${site.link} di tab baru`}
                                                >
                                                    {(site.link ?? "").replace(/^https?:\/\//i, "").replace(/\/$/, "")} ↗
                                                </a>
                                            </td>

                                            <td className="px-3 py-3">
                                                {picNames.length > 0 ? (
                                                    <ul className="flex flex-col gap-1">
                                                        {picNames.map((n, i) => (
                                                            <li key={`${n}-${i}`} className="flex items-start gap-1.5 text-xs leading-snug text-gray-700">
                                                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                                                <span className="min-w-0 break-words">{n}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                ) : site.pic_label ? (
                                                    <span className="text-xs font-medium uppercase text-gray-600">{site.pic_label}</span>
                                                ) : (
                                                    <span className="text-gray-300">—</span>
                                                )}
                                            </td>

                                            <td className="px-3 py-3 text-right tabular-nums text-gray-700">{Number(site.clicks || 0).toLocaleString("id-ID")}</td>

                                            <td className="px-3 py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSiteStatus(site)}
                                                    disabled={togglingId === site.id}
                                                    title={isActive ? "Klik untuk menonaktifkan aplikasi" : "Klik untuk mengaktifkan aplikasi"}
                                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                                                        isActive
                                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                            : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                                    }`}
                                                >
                                                    <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-rose-500"}`} />
                                                    <span>{togglingId === site.id ? "..." : isActive ? "Aktif" : "Nonaktif"}</span>
                                                </button>
                                            </td>

                                            <td className="px-3 py-3">
                                                <div className="flex flex-wrap justify-center gap-1.5">
                                                    <button className="btn btn-xs btn-outline btn-primary" onClick={() => openEdit(site)}>Edit</button>
                                                    <button
                                                        className="btn btn-xs btn-outline btn-error"
                                                        onClick={() => { setDeleting(site); setDeleteConfirmText("") }}
                                                        disabled={saving}
                                                    >
                                                        Hapus
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                {!loading && (
                    <p className="mt-3 text-xs text-gray-400">Menampilkan {visibleSites.length} dari {sites.length} aplikasi.</p>
                )}
            </div>

            {/* ===== Modal Tambah / Edit ===== */}
            {modalOpen && (
                <dialog className="modal modal-open" style={{ zIndex: 60 }}>
                    <div className="modal-box flex max-h-[90vh] w-11/12 max-w-4xl flex-col overflow-hidden rounded-2xl bg-white p-0">
                        {/* Header */}
                        <div className="border-b border-gray-100 px-6 py-4">
                            <h3 className="text-lg font-bold text-gray-900">
                                {editing ? `Edit Aplikasi: ${editing.name}` : "Tambah Aplikasi Baru"}
                            </h3>
                            <p className="text-xs text-gray-500">Kolom bertanda <span className="text-error">*</span> wajib diisi.</p>
                        </div>

                        {/* Body (scroll) */}
                        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                            {/* Bagian 1: Informasi aplikasi */}
                            <section>
                                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">Informasi Aplikasi</h4>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    <div>
                                        <label className={labelCls} htmlFor="site-name">Nama Aplikasi <span className="text-error">*</span></label>
                                        <input id="site-name" type="text" maxLength={150} className="input input-bordered w-full" value={form.name}
                                            placeholder="mis. SIMANRIS"
                                            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                                    </div>
                                    <div>
                                        <label className={labelCls} htmlFor="site-exp">Kepanjangan Nama</label>
                                        <input id="site-exp" type="text" maxLength={255} className="input input-bordered w-full" value={form.expanation_name}
                                            placeholder="mis. Sistem Informasi Manajemen Risiko"
                                            onChange={(e) => setForm((f) => ({ ...f, expanation_name: e.target.value }))} />
                                    </div>
                                    <div className="md:col-span-2">
                                        <div className="flex items-baseline justify-between">
                                            <label className={labelCls} htmlFor="site-desc">Deskripsi Singkat</label>
                                            <span className="text-xs text-gray-400">{form.desc.length}/255</span>
                                        </div>
                                        <textarea id="site-desc" maxLength={255} rows={2} className="textarea textarea-bordered w-full" value={form.desc}
                                            placeholder="Deskripsi singkat yang tampil di kartu aplikasi"
                                            onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))} />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className={labelCls} htmlFor="site-link">Domain / Link Tujuan <span className="text-error">*</span></label>
                                        <input id="site-link" type="text" maxLength={255} className="input input-bordered w-full font-mono text-sm" value={form.link}
                                            placeholder="https://appbaru.bbpommataram.id atau /slug-internal"
                                            onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} />
                                        <p className={hintCls}>
                                            Domain: <code className="rounded bg-gray-100 px-1">https://appbaru.bbpommataram.id</code>
                                            {" · "}Path internal: <code className="rounded bg-gray-100 px-1">/simanris</code>
                                        </p>
                                        {linkPreview && linkPreviewKind && (
                                            <p className="mt-2 break-all rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
                                                Kartu akan membuka <b>{linkPreview.href}</b>{" "}
                                                ({linkPreviewKind === "internal" ? "halaman internal portal" : linkPreviewKind === "bpom-domain" ? "domain BBPOM, tab baru" : "domain eksternal, tab baru + badge Eksternal"})
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </section>

                            {/* Bagian 2: Logo & label PIC */}
                            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div>
                                    <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">Logo Aplikasi</h4>
                                    <div className="flex items-start gap-4">
                                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gray-50 ring-1 ring-inset ring-black/10">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={currentLogo ?? "/assets/images/bpom.webp"}
                                                alt="Preview logo"
                                                className={`h-14 w-14 rounded-lg object-contain ${currentLogo ? "" : "opacity-40"}`}
                                                onError={(e) => { e.currentTarget.src = "/assets/images/bpom.webp" }}
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <input
                                                type="file"
                                                accept={LOGO_ACCEPT}
                                                className="file-input file-input-bordered file-input-sm w-full"
                                                onChange={(e) => onPickLogo(e.target.files?.[0] ?? null)}
                                            />
                                            <p className={hintCls}>webp, png, jpg, jpeg, atau svg · maks. 2 MB</p>
                                            {editing?.logo_path && !logoFile && (
                                                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-gray-600">
                                                    <input type="checkbox" className="checkbox checkbox-xs" checked={removeLogo}
                                                        onChange={(e) => setRemoveLogo(e.target.checked)} />
                                                    Hapus logo saat ini (pakai logo default)
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">Label PIC Singkat</h4>
                                    <input id="site-pic" type="text" maxLength={10} className="input input-bordered w-full" value={form.pic}
                                        placeholder="mis. INFOKOM"
                                        onChange={(e) => setForm((f) => ({ ...f, pic: e.target.value }))} />
                                    <p className={hintCls}>Maks. 10 karakter. Dipakai bila belum ada pegawai PIC yang dipilih.</p>

                                    <div className="mt-4">
                                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Status Aplikasi</h4>
                                        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
                                            <div>
                                                <span className="block text-sm font-semibold text-gray-800">
                                                    {form.is_active ? "Aktif" : "Nonaktif"}
                                                </span>
                                                <span className="block text-xs text-gray-500">
                                                    {form.is_active
                                                        ? "Tampil di Landing Page & Dashboard pegawai."
                                                        : "Disembunyikan dari Landing Page & Dashboard pegawai."}
                                                </span>
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="toggle toggle-success toggle-sm"
                                                checked={form.is_active}
                                                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                                            />
                                        </label>
                                    </div>
                                </div>
                            </section>

                            {/* Bagian 3: Pegawai PIC */}
                            <section>
                                <div className="mb-3 flex items-baseline justify-between gap-2">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">Pegawai PIC / Admin Aplikasi</h4>
                                    <span className="text-xs text-gray-500">{form.user_ids.length} dipilih</span>
                                </div>
                                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                                    Pegawai yang dipilih tampil sebagai PIC di kartu <b>dan</b> mendapat akses panel admin aplikasi ini.
                                </div>

                                {selectedEmployees.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {selectedEmployees.map((u) => (
                                            <span key={u.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-primary/10 py-1 pl-3 pr-1.5 text-xs font-medium text-primary">
                                                <span className="truncate">{displayName(u)}</span>
                                                <button
                                                    type="button"
                                                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-primary/20"
                                                    aria-label={`Hapus ${displayName(u)}`}
                                                    onClick={() => toggleEmployee(u.id)}
                                                >
                                                    ✕
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <input
                                    type="text"
                                    className="input input-bordered input-sm mt-3 w-full"
                                    placeholder="Cari pegawai (nama / NIP)..."
                                    value={employeeQuery}
                                    onChange={(e) => setEmployeeQuery(e.target.value)}
                                />
                                <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-gray-200">
                                    {employeesLoading ? (
                                        <p className="p-4 text-center text-sm text-gray-500">Memuat daftar pegawai...</p>
                                    ) : filteredEmployees.length === 0 ? (
                                        <p className="p-4 text-center text-sm text-gray-500">Pegawai tidak ditemukan.</p>
                                    ) : (
                                        <ul className="grid grid-cols-1 sm:grid-cols-2">
                                            {filteredEmployees.map((u) => {
                                                const checked = form.user_ids.includes(u.id)
                                                const sub = [u.call_name && u.call_name !== "-" ? u.call_name : "", u.nip ? `NIP ${u.nip}` : ""].filter(Boolean).join(" · ")
                                                return (
                                                    <li key={u.id} className="border-b border-gray-100 sm:odd:border-r">
                                                        <label className={`flex cursor-pointer items-start gap-3 px-3 py-2.5 ${checked ? "bg-primary/5" : "hover:bg-gray-50"}`}>
                                                            <input
                                                                type="checkbox"
                                                                className="checkbox checkbox-sm checkbox-primary mt-0.5 shrink-0"
                                                                checked={checked}
                                                                onChange={() => toggleEmployee(u.id)}
                                                            />
                                                            <span className="min-w-0 flex-1">
                                                                <span className="block break-words text-sm font-medium leading-snug text-gray-800">{u.name}</span>
                                                                {sub && <span className="block truncate text-xs text-gray-400">{sub}</span>}
                                                            </span>
                                                        </label>
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </section>

                            {formError && (
                                <div className="rounded-xl bg-red-100 px-4 py-3 text-sm font-medium text-red-700">{formError}</div>
                            )}
                        </div>

                        {/* Footer (selalu terlihat) */}
                        <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-6 py-3">
                            <button className="btn btn-ghost" onClick={closeModal} disabled={saving}>Batal</button>
                            <button className="btn btn-primary" onClick={saveSite} disabled={saving}>
                                {saving ? <span className="loading loading-spinner loading-sm"></span> : null}
                                {editing ? "Simpan Perubahan" : "Tambah Aplikasi"}
                            </button>
                        </div>
                    </div>
                    <form method="dialog" className="modal-backdrop" onClick={closeModal}>
                        <button type="button">close</button>
                    </form>
                </dialog>
            )}

            {/* ===== Modal Konfirmasi Hapus ===== */}
            {deleting && (
                <dialog className="modal modal-open" style={{ zIndex: 60 }}>
                    <div className="modal-box w-11/12 max-w-md rounded-2xl bg-white">
                        <h3 className="text-lg font-bold text-error">Hapus Aplikasi?</h3>
                        <p className="mt-3 text-sm leading-relaxed text-gray-600">
                            Kartu <b>{deleting.name}</b> akan hilang dari Landing Page dan Dashboard. Relasi PIC/Admin aplikasi
                            ini juga dilepas, tetapi <b>akun pegawai tidak ikut terhapus</b>. Tindakan ini permanen.
                        </p>
                        <label className="mt-4 mb-1.5 block text-sm text-gray-700" htmlFor="delete-confirm">
                            Ketik <b>{deleting.name}</b> untuk konfirmasi:
                        </label>
                        <input id="delete-confirm" type="text" className="input input-bordered w-full" value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)} />
                        <div className="modal-action">
                            <button className="btn btn-ghost" onClick={() => setDeleting(null)} disabled={saving}>Batal</button>
                            <button
                                className="btn btn-error"
                                onClick={confirmDelete}
                                disabled={saving || deleteConfirmText.trim() !== deleting.name.trim()}
                            >
                                {saving ? <span className="loading loading-spinner loading-sm"></span> : null}
                                Hapus Permanen
                            </button>
                        </div>
                    </div>
                    <form method="dialog" className="modal-backdrop" onClick={() => !saving && setDeleting(null)}>
                        <button type="button">close</button>
                    </form>
                </dialog>
            )}
        </>
    )
}

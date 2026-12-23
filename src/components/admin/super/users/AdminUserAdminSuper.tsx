import api from "@/utils/api"
import { useEffect, useState, useCallback } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Eye, KeyRound, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react"

const AUTH_URL = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH

interface Site { id: number; name: string }
interface Role { id: number; level: string; description: string }
interface FungsiItem { id: number; name: string }
interface UserRow {
    id: string
    name: string
    email: string
    call_name?: string | null
    signature_path?: string | null
    photo_path?: string | null
    is_active: number | boolean
    role?: Role | null
    sites?: Site[]
    phones?: { id?: number; phone_number?: string; is_main?: boolean }[]
    employee?: { nip?: string; unit_kerja?: string } | null
    student?: { nim?: string; university?: string } | null
}

const DEFAULT_FUNGSIS: FungsiItem[] = [
    { id: 1, name: "Tata Usaha" },
    { id: 2, name: "Infokom" },
    { id: 3, name: "Penindakan" },
    { id: 4, name: "Pemeriksaan" },
    { id: 5, name: "Pengujian Obat & Nappza" },
    { id: 6, name: "Pengujian Kosmetik" },
    { id: 7, name: "Pengujian OTSK" },
    { id: 8, name: "Pengujian Mikro" },
    { id: 9, name: "Pengujian Pangan" },
]

const GROUP_JABATAN_OPTIONS = [
    { id: 1, label: "Kepala Balai (Kabalai)" },
    { id: 2, label: "Kepala Tata Usaha (KaTU)" },
    { id: 3, label: "Ketua Tim (Katim)" },
    { id: 4, label: "Staf ASN" },
    { id: 5, label: "Outsourcing / Tenaga Pendukung" },
]

const PETUGAS_BMN_OPTIONS = [
    { id: 1, label: "IT" },
    { id: 2, label: "Alat Lab" },
    { id: 3, label: "Lainnya" },
    { id: 4, label: "Sarpras" },
]

const initialCreateForm = {
    name: "",
    email: "",
    call_name: "",
    nik: "",
    phone: "",
    address: "",
    role_id: "3",
    is_active: true,
    site_ids: [] as number[],
    password: "",
    password_confirmation: "",
    nip: "",
    unit_kerja: "BBPOM di Mataram",
    fungsi_id: "",
    group_jabatan_id: "4",
    jabatan: "",
    pangkat: "",
    golongan: "",
    gelar_depan: "",
    gelar_belakang: "",
    petugas_bmn_id: "",
    is_katim_pengujian: false,
    is_ppk: false,
    is_pp: false,
    is_security: false,
}

export default function AdminUserAdminSuper() {
    const [users, setUsers] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [searchInput, setSearchInput] = useState("")
    const [search, setSearch] = useState("")
    const [roleFilter, setRoleFilter] = useState("")
    const [typeFilter, setTypeFilter] = useState("")
    const [previewSignature, setPreviewSignature] = useState<{ name: string; url: string } | null>(null)
    const [page, setPage] = useState(1)
    const dispatch = useDispatch()
    const { user: authUser } = useSelector((s: any) => s.auth)
    const myIdRef = { current: authUser?.id as string | undefined }

    // master data
    const [roles, setRoles] = useState<Role[]>([])
    const [sites, setSites] = useState<Site[]>([])
    const [fungsis, setFungsis] = useState<FungsiItem[]>(DEFAULT_FUNGSIS)

    // edit modal state
    const [editing, setEditing] = useState<UserRow | null>(null)
    const [form, setForm] = useState({ name: "", email: "", call_name: "", role_id: "", is_active: true, site_ids: [] as number[] })
    const [resetTarget, setResetTarget] = useState<UserRow | null>(null)
    const [resetting, setResetting] = useState(false)
    const [saving, setSaving] = useState(false)
    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)

    // tambah karyawan modal state
    const [creatingEmployee, setCreatingEmployee] = useState(false)
    const [createForm, setCreateForm] = useState({ ...initialCreateForm })
    const [createError, setCreateError] = useState("")

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text })
        setTimeout(() => setFlash(null), 3500)
    }

    const getSignatureUrl = (path?: string | null) => {
        if (!path) return null
        if (path.startsWith('http://') || path.startsWith('https://')) return path
        return `${AUTH_URL}${path.startsWith('/') ? '' : '/'}${path}`
    }

    const loadUsers = useCallback(async () => {
        setLoading(true)
        setError("")
        try {
            const params = new URLSearchParams({ page: String(page), per_page: "15" })
            if (search.trim()) params.set("search", search.trim())
            if (roleFilter) params.set("role_id", roleFilter)
            if (typeFilter) params.set("type", typeFilter)
            const res = await api.get(`${AUTH_URL}/api/super/users?${params.toString()}`)
            setUsers(res.data)
        } catch (e: any) {
            console.error(e)
            setError(e?.response?.status === 403
                ? "Akses ditolak: hanya superadmin."
                : "Gagal memuat data users.")
        } finally {
            setLoading(false)
        }
    }, [page, search, roleFilter, typeFilter])

    useEffect(() => { loadUsers() }, [loadUsers])

    useEffect(() => {
        // master data untuk form (roles & sites) — pakai endpoint yang sudah ada
        api.get(`${AUTH_URL}/api/site`).then(r => setSites(r.data?.data || r.data || [])).catch(() => {})
        api.get(`${AUTH_URL}/api/users`).then(r => {
            // roles tidak ada endpoint khusus; ambil dari response index jika perlu.
        }).catch(() => {})
        api.get(`${AUTH_URL}/api/fungsis`).then(r => {
            if (Array.isArray(r.data) && r.data.length > 0) {
                setFungsis(r.data)
            }
        }).catch(() => {})
    }, [])

    const openEdit = (u: UserRow) => {
        setEditing(u)
        setForm({
            name: u.name || "",
            email: u.email || "",
            call_name: u.call_name || "",
            role_id: String(u.role?.id ?? ""),
            is_active: !!u.is_active,
            site_ids: (u.sites || []).map((s: any) => Number(s.id)),
        })
    }

    const handleConfirmResetPassword = async () => {
        if (!resetTarget || resetting) return
        setResetting(true)
        try {
            const res = await api.post(`${AUTH_URL}/api/super/users/${resetTarget.id}/reset-password`)
            notify(true, res.data?.message || `Password "${resetTarget.name}" berhasil direset ke "changeme".`)
            setResetTarget(null)
        } catch (e: any) {
            const msg = e?.response?.data?.message || "Gagal mereset password user."
            notify(false, String(msg))
        } finally {
            setResetting(false)
        }
    }

    const toggleSite = (id: number) => {
        setForm(prev => ({
            ...prev,
            site_ids: prev.site_ids.includes(id)
                ? prev.site_ids.filter(s => s !== id)
                : [...prev.site_ids, id],
        }))
    }

    const saveEdit = async () => {
        if (!editing) return
        setSaving(true)
        try {
            const payload: any = {
                name: form.name,
                email: form.email,
                call_name: form.call_name,
                role_id: Number(form.role_id),
                is_active: form.is_active,
                site_ids: form.site_ids,
            }
            await api.patch(`${AUTH_URL}/api/super/users/${editing.id}`, payload)
            notify(true, `User "${form.name}" berhasil diperbarui.`)
            setEditing(null)
            loadUsers()
        } catch (e: any) {
            const errs = (e?.response?.data?.errors || {}) as Record<string, string[]>
            const msg = e?.response?.data?.message || Object.values(errs)?.[0]?.[0] || "Gagal menyimpan perubahan."
            notify(false, String(msg))
        } finally {
            setSaving(false)
        }
    }

    const openCreateEmployee = () => {
        setCreateError("")
        setCreateForm({
            ...initialCreateForm,
            site_ids: [],
        })
        setCreatingEmployee(true)
    }

    const toggleCreateSite = (id: number) => {
        setCreateForm(prev => ({
            ...prev,
            site_ids: prev.site_ids.includes(id)
                ? prev.site_ids.filter(s => s !== id)
                : [...prev.site_ids, id],
        }))
    }

    const saveCreateEmployee = async () => {
        setCreateError("")
        if (!createForm.name.trim()) {
            setCreateError("Nama lengkap wajib diisi.")
            return
        }
        if (!createForm.email.trim()) {
            setCreateError("Email wajib diisi.")
            return
        }
        if (!createForm.role_id) {
            setCreateError("Role wajib dipilih.")
            return
        }
        if (!createForm.password || createForm.password.length < 8) {
            setCreateError("Password wajib diisi minimal 8 karakter.")
            return
        }
        if (createForm.password !== createForm.password_confirmation) {
            setCreateError("Konfirmasi password tidak cocok.")
            return
        }

        setSaving(true)
        try {
            const payload = {
                name: createForm.name.trim(),
                email: createForm.email.trim(),
                call_name: createForm.call_name.trim() || null,
                nik: createForm.nik.trim() || null,
                phone: createForm.phone.trim() || null,
                address: createForm.address.trim() || null,
                role_id: Number(createForm.role_id),
                is_active: createForm.is_active,
                site_ids: createForm.site_ids,
                password: createForm.password,
                password_confirmation: createForm.password_confirmation,
                employee: {
                    nip: createForm.nip.trim() || null,
                    unit_kerja: createForm.unit_kerja.trim() || "BBPOM di Mataram",
                    fungsi_id: createForm.fungsi_id ? Number(createForm.fungsi_id) : null,
                    group_jabatan_id: createForm.group_jabatan_id ? Number(createForm.group_jabatan_id) : 4,
                    jabatan: createForm.jabatan.trim() || null,
                    pangkat: createForm.pangkat.trim() || null,
                    golongan: createForm.golongan.trim() || null,
                    gelar_depan: createForm.gelar_depan.trim() || null,
                    gelar_belakang: createForm.gelar_belakang.trim() || null,
                    petugas_bmn_id: createForm.petugas_bmn_id ? Number(createForm.petugas_bmn_id) : null,
                    is_katim_pengujian: createForm.is_katim_pengujian,
                    is_ppk: createForm.is_ppk,
                    is_pp: createForm.is_pp,
                    is_security: createForm.is_security,
                },
            }

            await api.post(`${AUTH_URL}/api/super/users`, payload)
            notify(true, `Data karyawan "${createForm.name}" berhasil ditambahkan.`)
            setCreatingEmployee(false)
            loadUsers()
        } catch (e: any) {
            const errs = (e?.response?.data?.errors || {}) as Record<string, string[]>
            const msg = Object.values(errs)?.[0]?.[0] || e?.response?.data?.message || "Gagal menambahkan data karyawan."
            setCreateError(String(msg))
        } finally {
            setSaving(false)
        }
    }

    const deleteUser = async (u: UserRow) => {
        if (!confirm(`Hapus user "${u.name}" (${u.email})?\n\nTindakan ini PERMANEN dan tidak bisa dibatalkan!`)) return
        setSaving(true)
        try {
            await api.delete(`${AUTH_URL}/api/users/${u.id}`)
            notify(true, `User "${u.name}" berhasil dihapus.`)
            loadUsers()
        } catch (e: any) {
            const errs = (e?.response?.data?.errors || {}) as Record<string, string[]>
            const msg = e?.response?.data?.message || Object.values(errs)?.[0]?.[0] || "Gagal menghapus user."
            notify(false, String(msg))
        } finally {
            setSaving(false)
        }
    }

    const currentPage = Number(users?.current_page ?? users?.meta?.current_page ?? page ?? 1)
    const lastPage = Math.max(1, Number(users?.last_page ?? users?.meta?.last_page ?? 1))
    const perPage = Number(users?.per_page ?? users?.meta?.per_page ?? 15)
    const totalData = Number(users?.total ?? users?.meta?.total ?? (users?.data?.length ?? 0))
    const fromRow = totalData > 0 ? Number(users?.from ?? users?.meta?.from ?? (currentPage - 1) * perPage + 1) : 0
    const toRow = totalData > 0 ? Number(users?.to ?? users?.meta?.to ?? Math.min(currentPage * perPage, totalData)) : 0

    const pageNumbers: Array<number | "..."> = (() => {
        if (lastPage <= 7) {
            return Array.from({ length: lastPage }, (_, i) => i + 1)
        }
        const pages: Array<number | "..."> = [1]
        const start = Math.max(2, currentPage - 1)
        const end = Math.min(lastPage - 1, currentPage + 1)
        if (start > 2) pages.push("...")
        for (let p = start; p <= end; p++) pages.push(p)
        if (end < lastPage - 1) pages.push("...")
        pages.push(lastPage)
        return pages
    })()

    const hasActiveFilter = Boolean(search.trim() || roleFilter || typeFilter)

    const handleResetFilters = () => {
        setSearchInput("")
        setSearch("")
        setRoleFilter("")
        setTypeFilter("")
        setPage(1)
    }

    return (
        <div className="space-y-4">
            {/* Header Bar */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">
                        Manajemen Data User
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Kelola akun pegawai &amp; mahasiswa, peran, akses aplikasi (PIC), status aktif, serta reset password.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Admin Panel Administrator
                    </span>
                    <button
                        type="button"
                        onClick={openCreateEmployee}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#00448a] transition cursor-pointer"
                    >
                        <Plus className="h-4 w-4" />
                        <span>Tambah Karyawan</span>
                    </button>
                </div>
            </div>

            {flash && (
                <div
                    className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
                        flash.ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                >
                    {flash.text}
                </div>
            )}
            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                    {error}
                </div>
            )}

            {/* Main Card */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                {/* Filter Toolbar */}
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center gap-2.5">
                    <div className="flex flex-1 items-center gap-2">
                        <div className="relative flex-1 max-w-sm">
                            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Cari nama, email, atau NIP..."
                                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') { setPage(1); setSearch(searchInput) }
                                }}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => { setPage(1); setSearch(searchInput) }}
                            className="h-9 rounded-xl bg-[#005baa] px-4 text-xs font-bold text-white hover:bg-[#00448a] transition cursor-pointer"
                        >
                            Cari
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none cursor-pointer"
                            value={roleFilter}
                            onChange={e => { setPage(1); setRoleFilter(e.target.value) }}
                        >
                            <option value="">Semua Role</option>
                            <option value="1">Superadmin</option>
                            <option value="2">Admin</option>
                            <option value="3">User</option>
                        </select>
                        <select
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none cursor-pointer"
                            value={typeFilter}
                            onChange={e => { setPage(1); setTypeFilter(e.target.value) }}
                        >
                            <option value="">Semua Tipe</option>
                            <option value="pegawai">Pegawai</option>
                            <option value="mahasiswa">Mahasiswa</option>
                        </select>
                        {hasActiveFilter && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset
                            </button>
                        )}
                    </div>
                </div>

                {/* Table */}
                <div className="w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                        <thead>
                            <tr className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-wider font-bold border-b border-slate-200/80">
                                <th className="w-12 px-4 py-3.5 text-center">No</th>
                                <th className="px-4 py-3.5">Pengguna</th>
                                <th className="px-4 py-3.5">Tipe &amp; NIP/NIM</th>
                                <th className="px-4 py-3.5">Role &amp; Akses Aplikasi</th>
                                <th className="px-4 py-3.5 text-center whitespace-nowrap">TTD</th>
                                <th className="px-4 py-3.5 text-center">Status</th>
                                <th className="px-4 py-3.5 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400">
                                        Memuat data user...
                                    </td>
                                </tr>
                            ) : (users?.data || []).length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                                        Tidak ada data user yang sesuai filter.
                                    </td>
                                </tr>
                            ) : (
                                (users.data as UserRow[]).map((u, index) => {
                                    const mainPhone = ((u.phones || []).find(p => p.is_main) || (u.phones || [])[0])?.phone_number
                                    const roleLevel = u.role?.level || "-"
                                    const roleBadgeClass =
                                        roleLevel === "superadmin"
                                            ? "bg-purple-50 text-purple-700 border-purple-200"
                                            : roleLevel === "admin"
                                            ? "bg-blue-50 text-[#005baa] border-blue-200"
                                            : "bg-slate-100 text-slate-600 border-slate-200"

                                    return (
                                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors align-top">
                                            <td className="px-4 py-3.5 text-center font-mono text-slate-400">
                                                {(currentPage - 1) * perPage + index + 1}
                                            </td>
                                            <td className="px-4 py-3.5 min-w-[200px]">
                                                <div className="font-bold text-slate-900">{u.name}</div>
                                                <div className="text-[11px] text-slate-500 mt-0.5 break-all">{u.email}</div>
                                                {mainPhone && (
                                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                                        HP: {mainPhone}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div>
                                                    {u.employee ? (
                                                        <span className="inline-flex rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[10px] font-bold text-sky-700">
                                                            Pegawai
                                                        </span>
                                                    ) : u.student ? (
                                                        <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                                                            Mahasiswa
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </div>
                                                <div className="mt-1 font-mono text-[11px] text-slate-600">
                                                    {u.employee?.nip || u.student?.nim || "-"}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 max-w-xs">
                                                <span
                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${roleBadgeClass}`}
                                                >
                                                    {roleLevel}
                                                </span>
                                                {(u.sites || []).length > 0 && (
                                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                                        {u.sites!.map((s: any) => (
                                                            <span
                                                                key={s.id}
                                                                className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                                                            >
                                                                {s.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                {u.signature_path ? (
                                                    <button
                                                        type="button"
                                                        title="Lihat Tanda Tangan"
                                                        onClick={() => {
                                                            const url = getSignatureUrl(u.signature_path)
                                                            if (url) setPreviewSignature({ name: u.name, url })
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                                                    >
                                                        <Eye className="h-3 w-3" />
                                                        <span>Ada</span>
                                                    </button>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-400">
                                                        Belum Ada
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                <span
                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                                        u.is_active
                                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                            : "border-rose-200 bg-rose-50 text-rose-700"
                                                    }`}
                                                >
                                                    {u.is_active ? "Aktif" : "Nonaktif"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <div className="inline-flex items-center justify-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(u)}
                                                        data-tip="Kelola User"
                                                        title="Kelola User"
                                                        aria-label="Kelola User"
                                                        className="tooltip tooltip-top inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50/70 text-[#005baa] hover:bg-[#005baa] hover:text-white transition cursor-pointer"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setResetTarget(u)}
                                                        disabled={saving || resetting}
                                                        data-tip="Reset Password (changeme)"
                                                        title="Reset Password (changeme)"
                                                        aria-label="Reset Password"
                                                        className="tooltip tooltip-top inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50/80 text-amber-700 hover:bg-amber-600 hover:text-white transition cursor-pointer disabled:opacity-50"
                                                    >
                                                        <KeyRound className="h-3.5 w-3.5" />
                                                    </button>
                                                    {u.id !== myIdRef.current && (
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteUser(u)}
                                                            disabled={saving}
                                                            data-tip="Hapus User"
                                                            title="Hapus User"
                                                            aria-label="Hapus User"
                                                            className="tooltip tooltip-top inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/80 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer disabled:opacity-50"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-slate-100 bg-slate-50/40">
                    <p className="text-xs text-slate-500">
                        {totalData > 0 ? (
                            <>
                                Menampilkan <span className="font-bold text-slate-800">{fromRow}–{toRow}</span> dari{" "}
                                <span className="font-bold text-slate-800">{totalData.toLocaleString("id-ID")}</span> data user
                            </>
                        ) : (
                            "Menampilkan 0 data user"
                        )}
                    </p>

                    <div className="flex flex-wrap items-center gap-1">
                        <button
                            type="button"
                            disabled={currentPage <= 1 || loading}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                        >
                            « Prev
                        </button>

                        {pageNumbers.map((item, idx) =>
                            item === "..." ? (
                                <span key={`ellipsis-${idx}`} className="px-2 text-xs text-slate-400">
                                    …
                                </span>
                            ) : (
                                <button
                                    key={item}
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setPage(item)}
                                    className={`min-w-[32px] rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                                        item === currentPage
                                            ? "bg-[#005baa] text-white shadow-2xs"
                                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                    }`}
                                >
                                    {item}
                                </button>
                            )
                        )}

                        <button
                            type="button"
                            disabled={currentPage >= lastPage || loading}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            onClick={() => setPage(p => Math.min(lastPage, p + 1))}
                        >
                            Next »
                        </button>
                    </div>
                </div>
            </div>

            {/* Modal Kelola User (Remake rapi & bersih tanpa field password) */}
            {editing && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !saving) setEditing(null)
                    }}
                >
                    <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
                        {/* Header */}
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 bg-slate-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-extrabold text-slate-900 truncate">
                                    Kelola User: {editing.name}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5 truncate">{editing.email}</p>
                            </div>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setEditing(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition cursor-pointer disabled:opacity-50"
                                aria-label="Tutup"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 overflow-y-auto space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Nama Lengkap
                                    </label>
                                    <input
                                        type="text"
                                        value={form.name}
                                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Email
                                    </label>
                                    <input
                                        type="email"
                                        value={form.email}
                                        onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Call Name
                                    </label>
                                    <input
                                        type="text"
                                        value={form.call_name}
                                        onChange={e => setForm(f => ({ ...f, call_name: e.target.value }))}
                                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Role
                                    </label>
                                    <select
                                        value={form.role_id}
                                        onChange={e => setForm(f => ({ ...f, role_id: e.target.value }))}
                                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#005baa] focus:ring-2 focus:ring-[#005baa]/15 focus:outline-none transition cursor-pointer"
                                    >
                                        <option value="">— Pilih Role —</option>
                                        <option value="1">Superadmin</option>
                                        <option value="2">Admin</option>
                                        <option value="3">User</option>
                                    </select>
                                </div>
                            </div>

                            {/* Status Aktif */}
                            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                                <div>
                                    <p className="text-xs font-bold text-slate-800">Status Akun</p>
                                    <p className="text-[11px] text-slate-500">
                                        Akun nonaktif tidak dapat login ke portal SI MANDALIKA.
                                    </p>
                                </div>
                                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        className="toggle toggle-success toggle-sm"
                                        checked={form.is_active}
                                        onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                                    />
                                    <span className={`text-xs font-bold ${form.is_active ? "text-emerald-700" : "text-rose-600"}`}>
                                        {form.is_active ? "Aktif" : "Nonaktif"}
                                    </span>
                                </label>
                            </div>

                            {/* Akses Aplikasi */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-xs font-bold text-slate-800">
                                        Akses Aplikasi (PIC / Admin Modul)
                                    </label>
                                    <span className="text-[11px] text-slate-400">
                                        {form.site_ids.length} dipilih
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {(sites.length > 0 ? sites : [
                                        { id: 1, name: 'PERCEPAT' }, { id: 10, name: 'SIAP MELAYANI' },
                                        { id: 4, name: 'SIMPEL BMN' }, { id: 12, name: 'Best Employee' },
                                        { id: 13, name: 'SIMAKO' },
                                    ]).map((s: any) => {
                                        const checked = form.site_ids.includes(Number(s.id))
                                        return (
                                            <label
                                                key={s.id}
                                                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer select-none ${
                                                    checked
                                                        ? "border-[#005baa] bg-blue-50 text-[#005baa]"
                                                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="checkbox checkbox-xs checkbox-primary"
                                                    checked={checked}
                                                    onChange={() => toggleSite(Number(s.id))}
                                                />
                                                <span className="truncate">{s.name}</span>
                                            </label>
                                        )
                                    })}
                                </div>
                                <p className="text-[11px] text-slate-400 mt-2">
                                    Centang aplikasi yang dapat dikelola user ini sebagai admin/PIC.
                                </p>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                disabled={saving}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={saveEdit}
                                disabled={saving}
                                className="inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#00448a] transition cursor-pointer disabled:opacity-50"
                            >
                                {saving && <span className="loading loading-spinner loading-xs"></span>}
                                Simpan Perubahan
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Reset Password Default (changeme) */}
            {resetTarget && (
                <div
                    className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !resetting) setResetTarget(null)
                    }}
                >
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                                <KeyRound className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    Reset Password User?
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Password akun <strong>{resetTarget.name}</strong> ({resetTarget.email}) akan direset menjadi password default{" "}
                                    <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold text-amber-900">
                                        changeme
                                    </code>.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                disabled={resetting}
                                onClick={() => setResetTarget(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={resetting}
                                onClick={handleConfirmResetPassword}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 transition cursor-pointer disabled:opacity-50"
                            >
                                {resetting ? "Mereset..." : "Ya, Reset ke changeme"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Tambah Data Karyawan */}
            {creatingEmployee && (
                <dialog className="modal modal-open" style={{ zIndex: 60 }}>
                    <div className="modal-box max-w-2xl bg-white rounded-2xl max-h-[90vh] overflow-y-auto">
                        <h3 className="font-bold text-lg">Tambah Data Karyawan</h3>

                        {createError && (
                            <div className="mt-4 rounded-xl px-4 py-3 text-sm font-medium bg-red-100 text-red-700">
                                {createError}
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                            <div className="form-control">
                                <label className="label"><span className="label-text">Nama Lengkap *</span></label>
                                <input type="text" className="input input-bordered" value={createForm.name}
                                    onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Email *</span></label>
                                <input type="email" className="input input-bordered" value={createForm.email}
                                    onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Call Name</span></label>
                                <input type="text" className="input input-bordered" value={createForm.call_name}
                                    onChange={e => setCreateForm(f => ({ ...f, call_name: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">NIK</span></label>
                                <input type="text" className="input input-bordered" value={createForm.nik}
                                    onChange={e => setCreateForm(f => ({ ...f, nik: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">No HP</span></label>
                                <input type="text" className="input input-bordered" value={createForm.phone}
                                    onChange={e => setCreateForm(f => ({ ...f, phone: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Role *</span></label>
                                <select className="select select-bordered" value={createForm.role_id}
                                    onChange={e => setCreateForm(f => ({ ...f, role_id: e.target.value }))}>
                                    <option value="">— Pilih —</option>
                                    <option value="1">Superadmin</option>
                                    <option value="2">Admin</option>
                                    <option value="3">User</option>
                                </select>
                            </div>
                            <div className="form-control col-span-full">
                                <label className="label"><span className="label-text">Alamat</span></label>
                                <input type="text" className="input input-bordered" value={createForm.address}
                                    onChange={e => setCreateForm(f => ({ ...f, address: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Password *</span></label>
                                <input type="password" className="input input-bordered" value={createForm.password}
                                    onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Konfirmasi Password *</span></label>
                                <input type="password" className="input input-bordered" value={createForm.password_confirmation}
                                    onChange={e => setCreateForm(f => ({ ...f, password_confirmation: e.target.value }))} />
                            </div>

                            <div className="col-span-full border-t border-gray-100 pt-2 mt-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Data Kepegawaian</span>
                            </div>

                            <div className="form-control">
                                <label className="label"><span className="label-text">NIP</span></label>
                                <input type="text" className="input input-bordered" value={createForm.nip}
                                    onChange={e => setCreateForm(f => ({ ...f, nip: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Unit Kerja</span></label>
                                <input type="text" className="input input-bordered" value={createForm.unit_kerja}
                                    onChange={e => setCreateForm(f => ({ ...f, unit_kerja: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Gelar Depan</span></label>
                                <input type="text" className="input input-bordered" value={createForm.gelar_depan}
                                    onChange={e => setCreateForm(f => ({ ...f, gelar_depan: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Gelar Belakang</span></label>
                                <input type="text" className="input input-bordered" value={createForm.gelar_belakang}
                                    onChange={e => setCreateForm(f => ({ ...f, gelar_belakang: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Group Jabatan</span></label>
                                <select className="select select-bordered" value={createForm.group_jabatan_id}
                                    onChange={e => setCreateForm(f => ({ ...f, group_jabatan_id: e.target.value }))}>
                                    {GROUP_JABATAN_OPTIONS.map(opt => (
                                        <option key={opt.id} value={String(opt.id)}>{opt.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Fungsi</span></label>
                                <select className="select select-bordered" value={createForm.fungsi_id}
                                    onChange={e => setCreateForm(f => ({ ...f, fungsi_id: e.target.value }))}>
                                    <option value="">— Pilih Fungsi —</option>
                                    {fungsis.map(fn => (
                                        <option key={fn.id} value={String(fn.id)}>{fn.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Jabatan</span></label>
                                <input type="text" className="input input-bordered" value={createForm.jabatan}
                                    onChange={e => setCreateForm(f => ({ ...f, jabatan: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Pangkat</span></label>
                                <input type="text" className="input input-bordered" value={createForm.pangkat}
                                    onChange={e => setCreateForm(f => ({ ...f, pangkat: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Golongan</span></label>
                                <input type="text" className="input input-bordered" value={createForm.golongan}
                                    onChange={e => setCreateForm(f => ({ ...f, golongan: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Petugas BMN (opsional)</span></label>
                                <select className="select select-bordered" value={createForm.petugas_bmn_id}
                                    onChange={e => setCreateForm(f => ({ ...f, petugas_bmn_id: e.target.value }))}>
                                    <option value="">— Bukan Petugas BMN —</option>
                                    {PETUGAS_BMN_OPTIONS.map(opt => (
                                        <option key={opt.id} value={String(opt.id)}>{opt.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="col-span-full">
                                <label className="label"><span className="label-text font-medium">Peran Tambahan</span></label>
                                <div className="flex flex-wrap gap-4 mt-1">
                                    <label className="cursor-pointer flex items-center gap-2 text-sm">
                                        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                                            checked={createForm.is_katim_pengujian}
                                            onChange={e => setCreateForm(f => ({ ...f, is_katim_pengujian: e.target.checked }))} />
                                        <span>Katim Pengujian</span>
                                    </label>
                                    <label className="cursor-pointer flex items-center gap-2 text-sm">
                                        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                                            checked={createForm.is_ppk}
                                            onChange={e => setCreateForm(f => ({ ...f, is_ppk: e.target.checked }))} />
                                        <span>PPK</span>
                                    </label>
                                    <label className="cursor-pointer flex items-center gap-2 text-sm">
                                        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                                            checked={createForm.is_pp}
                                            onChange={e => setCreateForm(f => ({ ...f, is_pp: e.target.checked }))} />
                                        <span>Pejabat Pengadaan (PP)</span>
                                    </label>
                                    <label className="cursor-pointer flex items-center gap-2 text-sm">
                                        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                                            checked={createForm.is_security}
                                            onChange={e => setCreateForm(f => ({ ...f, is_security: e.target.checked }))} />
                                        <span>Security</span>
                                    </label>
                                </div>
                            </div>

                            <div className="form-control col-span-full">
                                <label className="label cursor-pointer justify-start gap-4">
                                    <span className="label-text font-medium">Status Aktif</span>
                                    <input type="checkbox" className="toggle toggle-success" checked={createForm.is_active}
                                        onChange={e => setCreateForm(f => ({ ...f, is_active: e.target.checked }))} />
                                    <span className="label-text-alt">{createForm.is_active ? "Aktif" : "Nonaktif"}</span>
                                </label>
                            </div>
                            <div className="col-span-full">
                                <label className="label"><span className="label-text font-medium">Akses Aplikasi</span></label>
                                <div className="flex flex-wrap gap-2 mt-1">
                                    {(sites.length > 0 ? sites : [
                                        { id: 1, name: 'PERCEPAT' }, { id: 10, name: 'SIAP MELAYANI' },
                                        { id: 4, name: 'SIMPEL BMN' }, { id: 12, name: 'Best Employee' },
                                        { id: 13, name: 'SIMAKO' },
                                    ]).map((s: any) => (
                                        <label key={s.id} className={`cursor-pointer badge badge-lg gap-2 ${createForm.site_ids.includes(Number(s.id)) ? 'badge-primary' : 'badge-outline'}`}>
                                            <input
                                                type="checkbox"
                                                className="checkbox checkbox-xs"
                                                checked={createForm.site_ids.includes(Number(s.id))}
                                                onChange={() => toggleCreateSite(Number(s.id))}
                                            />
                                            {s.name}
                                        </label>
                                    ))}
                                </div>
                                <p className="text-xs text-gray-400 mt-1">
                                    Centang aplikasi yang bisa diakses user ini sebagai admin.
                                </p>
                            </div>
                        </div>

                        <div className="modal-action">
                            <button className="btn btn-ghost" onClick={() => setCreatingEmployee(false)} disabled={saving}>Batal</button>
                            <button className="btn btn-primary" onClick={saveCreateEmployee} disabled={saving}>
                                {saving ? <span className="loading loading-spinner loading-sm"></span> : null}
                                Simpan
                            </button>
                        </div>
                    </div>
                    <form method="dialog" className="modal-backdrop" onClick={() => !saving && setCreatingEmployee(false)}>
                        <button>close</button>
                    </form>
                </dialog>
            )}

            {/* Modal Pratinjau Tanda Tangan */}
            {previewSignature && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 p-6">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <div>
                                <h3 className="font-bold text-base text-slate-900 leading-tight">
                                    Pratinjau Tanda Tangan
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">{previewSignature.name}</p>
                            </div>
                            <button
                                type="button"
                                className="btn btn-sm btn-circle btn-ghost"
                                onClick={() => setPreviewSignature(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <div className="my-5 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center min-h-[170px]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={previewSignature.url}
                                alt={`Tanda tangan ${previewSignature.name}`}
                                className="max-h-36 max-w-full object-contain"
                            />
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="button"
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                                onClick={() => setPreviewSignature(null)}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

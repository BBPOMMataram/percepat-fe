import api from "@/utils/api"
import { useEffect, useState, useCallback } from "react"
import { useDispatch, useSelector } from "react-redux"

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
    const [form, setForm] = useState({ name: "", email: "", call_name: "", role_id: "", is_active: true, site_ids: [] as number[], password: "", password_confirmation: "" })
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
            password: "",
            password_confirmation: "",
        })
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
            if (form.password && form.password === form.password_confirmation) {
                payload.password = form.password
                payload.password_confirmation = form.password_confirmation
            } else if (form.password && form.password !== form.password_confirmation) {
                notify(false, "Konfirmasi password tidak cocok.")
                setSaving(false)
                return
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

    return (
        <>
            <div className="bg-white rounded-2xl shadow px-8 py-4 mb-2 flex flex-col md:flex-row">
                <div className="text-lg font-semibold text-gray-800 uppercase">Data Users</div>
                <h2 className="text-xl font-semibold text-gray-800 uppercase md:ml-auto">Admin Panel Admin Super</h2>
            </div>

            <div className="bg-white rounded-2xl shadow px-8 py-4">
                {/* Toolbar */}
                <div className="flex flex-col md:flex-row gap-3 mt-4">
                    <div className="flex flex-1 gap-2">
                        <input
                            type="text"
                            placeholder="Cari nama / email..."
                            className="input input-bordered w-full md:w-72"
                            value={searchInput}
                            onChange={e => setSearchInput(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') { setPage(1); setSearch(searchInput) }
                            }}
                        />
                        <button className="btn btn-primary" onClick={() => { setPage(1); setSearch(searchInput) }}>
                            Cari
                        </button>
                    </div>
                    <select
                        className="select select-bordered md:w-56"
                        value={roleFilter}
                        onChange={e => { setPage(1); setRoleFilter(e.target.value) }}
                    >
                        <option value="">Semua Role</option>
                        <option value="1">Superadmin</option>
                        <option value="2">Admin</option>
                        <option value="3">User</option>
                    </select>
                    <select
                        className="select select-bordered md:w-48"
                        value={typeFilter}
                        onChange={e => { setPage(1); setTypeFilter(e.target.value) }}
                    >
                        <option value="">Semua Tipe</option>
                        <option value="pegawai">Pegawai</option>
                        <option value="mahasiswa">Mahasiswa</option>
                    </select>
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={openCreateEmployee}
                    >
                        + Tambah Karyawan
                    </button>
                </div>

                {flash && (
                    <div className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${flash.ok ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {flash.text}
                    </div>
                )}
                {error && (
                    <div className="mt-4 rounded-xl px-4 py-3 text-sm font-medium bg-red-100 text-red-700">{error}</div>
                )}

                <div className="w-full overflow-x-auto mt-6">
                    <table className="ar-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nama</th>
                                <th>Email</th>
                                <th>No HP</th>
                                <th>Tipe</th>
                                <th>NIP / NIM</th>
                                <th>Role</th>
                                <th>Akses Aplikasi (Sites)</th>
                                <th>Tanda Tangan</th>
                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={11} className="text-center py-6">Memuat...</td></tr>
                            ) : (users?.data || []).length === 0 ? (
                                <tr><td colSpan={11} className="text-center py-6">Tidak ada data.</td></tr>
                            ) : (
                                (users.data as UserRow[]).map((u, index) => (
                                    <tr key={u.id}>
                                        <td>{(currentPage - 1) * perPage + index + 1}</td>
                                        <td className="font-medium">{u.name}</td>
                                        <td>{u.email}</td>
                                        <td>
                                            {(() => {
                                                const main = (u.phones || []).find(p => p.is_main) || (u.phones || [])[0]
                                                return main?.phone_number || '-'
                                            })()}
                                        </td>
                                        <td>
                                            {u.employee ? (
                                                <span className="badge badge-info badge-sm">Pegawai</span>
                                            ) : u.student ? (
                                                <span className="badge badge-warning badge-sm">Mahasiswa</span>
                                            ) : (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td>{u.employee?.nip || u.student?.nim || '-'}</td>
                                        <td>
                                            <span className={`badge ${u.role?.level === 'superadmin' ? 'badge-secondary' : u.role?.level === 'admin' ? 'badge-primary' : 'badge-ghost'}`}>
                                                {u.role?.level || '-'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="flex flex-wrap gap-1">
                                                {(u.sites || []).length === 0
                                                    ? <span className="text-gray-400">-</span>
                                                    : u.sites!.map((s: any) => (
                                                        <span key={s.id} className="badge badge-outline badge-sm">{s.name}</span>
                                                    ))}
                                            </div>
                                        </td>
                                        <td>
                                            {u.signature_path ? (
                                                <div className="flex items-center gap-1.5">
                                                    <span className="badge badge-success badge-sm">
                                                        Ada
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-xs text-primary underline px-1"
                                                        title="Lihat Tanda Tangan"
                                                        onClick={() => {
                                                            const url = getSignatureUrl(u.signature_path);
                                                            if (url) {
                                                                setPreviewSignature({ name: u.name, url });
                                                            }
                                                        }}
                                                    >
                                                        Lihat
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="badge badge-ghost badge-sm text-gray-400">
                                                    Belum Ada
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`badge ${u.is_active ? 'badge-success' : 'badge-error'}`}>
                                                {u.is_active ? 'Aktif' : 'Nonaktif'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="flex gap-1">
                                                <button className="btn btn-sm btn-outline btn-primary" onClick={() => openEdit(u)}>
                                                    Kelola
                                                </button>
                                                {u.id !== myIdRef.current && (
                                                    <button className="btn btn-sm btn-outline btn-error" onClick={() => deleteUser(u)} disabled={saving}>
                                                        Hapus
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6 pt-4 border-t border-slate-100">
                    <p className="text-xs sm:text-sm text-slate-500">
                        {totalData > 0 ? (
                            <>
                                Menampilkan <span className="font-semibold text-slate-800">{fromRow}–{toRow}</span> dari{" "}
                                <span className="font-semibold text-slate-800">{totalData.toLocaleString("id-ID")}</span> data user
                            </>
                        ) : (
                            "Menampilkan 0 data user"
                        )}
                    </p>

                    <div className="flex flex-wrap items-center gap-1">
                        <button
                            type="button"
                            disabled={currentPage <= 1 || loading}
                            className="btn btn-sm btn-outline border-slate-200 disabled:opacity-40"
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
                                    className={`btn btn-sm min-w-[34px] ${
                                        item === currentPage
                                            ? "btn-primary text-white"
                                            : "btn-ghost text-slate-700 hover:bg-slate-100"
                                    }`}
                                >
                                    {item}
                                </button>
                            )
                        )}

                        <button
                            type="button"
                            disabled={currentPage >= lastPage || loading}
                            className="btn btn-sm btn-outline border-slate-200 disabled:opacity-40"
                            onClick={() => setPage(p => Math.min(lastPage, p + 1))}
                        >
                            Next »
                        </button>
                    </div>
                </div>
            </div>

            {/* Modal Kelola User */}
            {editing && (
                <dialog className="modal modal-open" style={{ zIndex: 60 }}>
                    <div className="modal-box max-w-2xl bg-white rounded-2xl">
                        <h3 className="font-bold text-lg">Kelola User: {editing.name}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">

                            <div className="form-control">
                                <label className="label"><span className="label-text">Nama</span></label>
                                <input type="text" className="input input-bordered" value={form.name}
                                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Email</span></label>
                                <input type="email" className="input input-bordered" value={form.email}
                                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Call Name</span></label>
                                <input type="text" className="input input-bordered" value={form.call_name}
                                    onChange={e => setForm(f => ({ ...f, call_name: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Role</span></label>
                                <select className="select select-bordered" value={form.role_id}
                                    onChange={e => setForm(f => ({ ...f, role_id: e.target.value }))}>
                                    <option value="">— Pilih —</option>
                                    <option value="1">Superadmin</option>
                                    <option value="2">Admin</option>
                                    <option value="3">User</option>
                                </select>
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Password Baru (opsional)</span></label>
                                <input type="password" className="input input-bordered" value={form.password}
                                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
                            </div>
                            <div className="form-control">
                                <label className="label"><span className="label-text">Konfirmasi Password</span></label>
                                <input type="password" className="input input-bordered" value={form.password_confirmation}
                                    onChange={e => setForm(f => ({ ...f, password_confirmation: e.target.value }))} />
                            </div>
                            <div className="form-control col-span-full">
                                <label className="label cursor-pointer justify-start gap-4">
                                    <span className="label-text font-medium">Status Aktif</span>
                                    <input type="checkbox" className="toggle toggle-success" checked={form.is_active}
                                        onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
                                    <span className="label-text-alt">{form.is_active ? "Aktif" : "Nonaktif"}</span>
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
                                        <label key={s.id} className={`cursor-pointer badge badge-lg gap-2 ${form.site_ids.includes(Number(s.id)) ? 'badge-primary' : 'badge-outline'}`}>
                                            <input
                                                type="checkbox"
                                                className="checkbox checkbox-xs"
                                                checked={form.site_ids.includes(Number(s.id))}
                                                onChange={() => toggleSite(Number(s.id))}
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
                            <button className="btn btn-ghost" onClick={() => setEditing(null)} disabled={saving}>Batal</button>
                            <button className="btn btn-primary" onClick={saveEdit} disabled={saving}>
                                {saving ? <span className="loading loading-spinner loading-sm"></span> : null}
                                Simpan
                            </button>
                        </div>
                    </div>
                    <form method="dialog" className="modal-backdrop" onClick={() => !saving && setEditing(null)}>
                        <button>close</button>
                    </form>
                </dialog>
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
                                className="btn btn-sm btn-ghost"
                                onClick={() => setPreviewSignature(null)}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

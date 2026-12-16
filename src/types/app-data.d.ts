export interface AppData {
    id: number,
    name: string,
    link: string,
    desc: string,
    logo_path: string,
    pic: string,
    /** label kolom `sites.pic` mentah (untuk form edit superadmin) */
    pic_label?: string | null,
    pics?: string[],
    users?: {
        id: string,
        name: string,
        call_name?: string | null,
    }[],
    /** jumlah relasi site_user (hanya pada endpoint superadmin) */
    users_count?: number,
    clicks: number,
    is_active?: boolean,
    expanation_name?: string,
    created_at?: string | null,
    updated_at?: string | null,
}

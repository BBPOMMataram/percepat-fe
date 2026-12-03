/**
 * Nama akun dari bbpo_auth (dikirim backend sebagai `account_names`) untuk ditampilkan di tabel & popup.
 * Dipakai agar akun yang bukan Katim (mis. admin) tetap tampil dengan namanya, bukan kode akun.
 */
export type AccountDirectory = Record<string, { name: string; is_admin?: boolean }>;

type NamedAccount = { user_id?: string | number; id?: string | number; name?: string };

export const UNKNOWN_ACCOUNT_LABEL = "Akun tidak dikenal";

/** Ubah `account_names` dari API menjadi peta; PHP mengirim [] bila kosong. */
export function toAccountDirectory(raw: unknown): AccountDirectory {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as AccountDirectory)
    : {};
}

/** Nama akun (ditambah "(Admin)" untuk admin), atau null bila tidak ditemukan di mana pun. */
export function findAccountName(
  id: string | number | null | undefined,
  directory?: AccountDirectory | null,
  fallbackList: NamedAccount[] = [],
): string | null {
  const key = String(id ?? "");
  if (!key) return null;
  const entry = directory?.[key];
  if (entry?.name) return entry.is_admin ? `${entry.name} (Admin)` : entry.name;
  const listed = fallbackList.find(
    (account) => String(account.user_id ?? account.id ?? "") === key,
  );
  return listed?.name || null;
}

/** Sama seperti findAccountName, tetapi selalu mengembalikan teks untuk ditampilkan. */
export function accountDisplayName(
  id: string | number | null | undefined,
  directory?: AccountDirectory | null,
  fallbackList: NamedAccount[] = [],
): string {
  return findAccountName(id, directory, fallbackList) ?? UNKNOWN_ACCOUNT_LABEL;
}

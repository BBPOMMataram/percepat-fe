import type {
  ActiveMaintenanceSession,
  AssetMetadata,
  MaintenanceRecord,
} from "./types";

export const DEFAULT_QR_TOKEN = "bpom-genset-mataram-01";

export const EMPTY_ASSET_INFO: AssetMetadata = {
  id: 0,
  asset_code: "",
  name: "",
  category: "",
  qr_token: DEFAULT_QR_TOKEN,
  current_status: "",
};

// Format nama pegawai murni dari database (gelar depan/belakang hanya jika ada, tanpa mengarang gelar)
export const formatPersonName = (
  rawName?: string,
  gelarDepan?: string | null,
  gelarBelakang?: string | null
): string => {
  if (!rawName) return "-";
  const gd = (gelarDepan || "").trim();
  const cleanGd = gd === "-" || gd.toLowerCase() === "null" ? "" : gd;
  const gb = (gelarBelakang || "").trim();
  const cleanGb = gb === "-" || gb.toLowerCase() === "null" ? "" : gb;

  return `${cleanGd ? cleanGd + " " : ""}${rawName}${cleanGb ? ", " + cleanGb : ""}`;
};

// Bentuk URL Tanda Tangan Digital dari Auth-BPOM
export const getSignatureUrl = (sigPath?: string | null): string | null => {
  if (!sigPath) return null;
  const trimmed = String(sigPath).trim();
  if (!trimmed || trimmed === "-" || trimmed.toLowerCase() === "null") {
    return null;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  const authBase =
    process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";
  const cleanPath = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed;
  return `${authBase}/storage/${cleanPath}`;
};

// Parse nilai initial_photo_path / final_photo_path (bisa berupa JSON array string atau string tunggal)
export const parsePhotoArray = (raw?: string | string[] | null): string[] => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((item) => typeof item === "string" && item.trim() !== "");
  }
  const str = String(raw).trim();
  if (!str || str === "null") return [];
  if (str.startsWith("[")) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) => typeof item === "string" && item.trim() !== ""
        );
      }
    } catch {
      // Fallback jika bukan JSON valid
    }
  }
  return [str];
};

// Normalisasi log database menjadi format record tampilan
export const mapLogToRecord = (log: any): MaintenanceRecord => {
  const started = log.started_at ? new Date(log.started_at) : new Date();
  const finished = log.finished_at ? new Date(log.finished_at) : null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const dateStr =
    log.date ||
    `${started.getFullYear()}-${pad(started.getMonth() + 1)}-${pad(started.getDate())}`;
  const startStr =
    log.startTime || `${pad(started.getHours())}:${pad(started.getMinutes())}`;
  const endStr =
    log.endTime ||
    (finished ? `${pad(finished.getHours())}:${pad(finished.getMinutes())}` : "-");

  const initialPhotos = parsePhotoArray(
    log.initialPhotos || log.initial_photo_path || log.initialPhotoUrl
  );
  const finalPhotos = parsePhotoArray(
    log.finalPhotos || log.final_photo_path || log.finalPhotoUrl
  );

  return {
    id: log.id,
    date: dateStr,
    startTime: startStr,
    endTime: endStr,
    durationMinutes: log.duration_minutes ?? log.durationMinutes ?? 0,
    activityType: log.activity_type || log.activityType || "routine_service",
    activityDetails: log.activity_details || log.activityDetails || "",
    userId: log.user_id ?? log.userId ?? null,
    executorName: log.executor_name || log.executorName || "Petugas",
    executorRole: log.executor_role || log.executorRole || "Petugas",
    executorNip: log.executor_nip ?? log.executorNip ?? null,
    executorSignatureUrl:
      log.executorSignatureUrl || getSignatureUrl(log.executor_signature_path),
    verifierName: log.verifier_name || log.verifierName || "PIC BMN",
    verifierSignatureUrl:
      log.verifierSignatureUrl || getSignatureUrl(log.verifier_signature_path),
    isVerified: !!(log.is_verified ?? log.isVerified),
    verifiedAt: log.verified_at
      ? new Date(log.verified_at).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) + " WITA"
      : log.verifiedAt || undefined,
    statusAfter: log.status_after || log.statusAfter || "standby",
    notes: log.notes,
    initialPhotoUrl: initialPhotos[0],
    finalPhotoUrl: finalPhotos[0],
    initialPhotos,
    finalPhotos,
  };
};

// Normalisasi sesi aktif berjalan dari database
export const mapActiveSession = (sess: any): ActiveMaintenanceSession => {
  const started = sess.started_at ? new Date(sess.started_at) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const dateStr = `${started.getFullYear()}-${pad(started.getMonth() + 1)}-${pad(started.getDate())}`;
  const timeStr = `${pad(started.getHours())}:${pad(started.getMinutes())}`;
  const displayStr =
    started.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WITA";

  const initialPhotos = parsePhotoArray(
    sess.initialPhotos || sess.initial_photo_path || sess.initialPhotoUrl
  );

  return {
    id: sess.id,
    date: dateStr,
    startTime: timeStr,
    startTimeDisplay: sess.startTimeDisplay || displayStr,
    startTimestamp: sess.startTimestamp || started.getTime(),
    activityType: sess.activity_type || sess.activityType || "warming_up",
    activityDetails: sess.activity_details || sess.activityDetails || "",
    userId: sess.user_id ?? sess.userId ?? null,
    executorName: sess.executor_name || sess.executorName || "Petugas",
    executorRole: sess.executor_role || sess.executorRole || "Petugas",
    executorNip: sess.executor_nip ?? sess.executorNip ?? null,
    initialPhotoUrl: initialPhotos[0],
    initialPhotos,
  };
};

// Deteksi apakah aset termasuk kelompok Mobil Dinas (kode BMN 3020102003)
export const isMobilAsset = (asset?: {
  asset_group?: string | null;
  kode?: string | null;
  asset_code?: string | null;
} | null): boolean => {
  if (!asset) return false;
  if (asset.asset_group === "mobil") return true;
  const kode = String(asset.kode || "").trim();
  const assetCode = String(asset.asset_code || "").trim();
  return kode === "3020102003" || assetCode.startsWith("3020102003");
};

// Format tampilan aset menjadi "kode - nup - tipe" (fallback bersih ke merk / nama)
export const formatAssetKodeNupTipe = (item: {
  display_label?: string | null;
  kode?: string | null;
  nup?: string | number | null;
  tipe?: string | null;
  merk?: string | null;
  nama?: string | null;
  name?: string | null;
  asset_code?: string | null;
}): string => {
  if (item.display_label && item.display_label.trim() !== "") {
    return item.display_label.trim();
  }

  let kode = String(item.kode || "").trim();
  let nup =
    item.nup !== null && item.nup !== undefined ? String(item.nup).trim() : "";

  if (!kode && item.asset_code) {
    const m = item.asset_code.match(/^([^/]+?)\s*\/\s*NUP\s*(.+)$/i);
    if (m) {
      kode = m[1].trim();
      if (!nup) nup = m[2].trim();
    } else {
      kode = item.asset_code.trim();
    }
  }

  const cleanTipe =
    item.tipe && item.tipe.trim() !== "-" ? item.tipe.trim() : "";
  const cleanMerk =
    item.merk && item.merk.trim() !== "-" ? item.merk.trim() : "";
  const fallbackName = String(item.nama || item.name || "").trim();
  const labelTipe = cleanTipe || cleanMerk || fallbackName;

  const parts = [kode, nup, labelTipe].filter((p) => p !== "");
  return parts.length > 0 ? parts.join(" - ") : fallbackName || "-";
};

// Status Dinamis Aset Berdasarkan Jenis Kegiatan
export const getActivityDynamicStatus = (
  type: MaintenanceRecord["activityType"]
): string => {
  switch (type) {
    case "warming_up":
      return "Sedang Dipanaskan (Warming-up)";
    case "module_check":
      return "Dalam Pemeriksaan (Pengecekan Modul)";
    case "emergency_run":
      return "Sedang Beroperasi (Darurat - PLN Padam)";
    case "routine_service":
      return "Dalam Pemeliharaan (Servis Berkala)";
    case "fuel_refill":
      return "Dalam Pemeliharaan (Pengisian BBM)";
    case "load_test":
      return "Dalam Pengujian (Load Test)";
    case "repair":
      return "Dalam Perbaikan (Troubleshooting)";
    default:
      return "Dalam Pemeliharaan";
  }
};

// Badge Jenis Kegiatan
export const getActivityBadge = (type: MaintenanceRecord["activityType"]) => {
  switch (type) {
    case "warming_up":
      return {
        label: "Pemanasan Rutin",
        color: "text-amber-800 bg-amber-50 border-amber-200",
      };
    case "module_check":
      return {
        label: "Pengecekan Modul",
        color: "text-cyan-800 bg-cyan-50 border-cyan-200",
      };
    case "emergency_run":
      return {
        label: "Darurat (PLN Padam)",
        color: "text-rose-800 bg-rose-50 border-rose-300 font-bold",
      };
    case "routine_service":
      return {
        label: "Servis Berkala",
        color: "text-blue-800 bg-blue-50 border-blue-200",
      };
    case "fuel_refill":
      return {
        label: "Pengisian Solar",
        color: "text-purple-800 bg-purple-50 border-purple-200",
      };
    case "load_test":
      return {
        label: "Uji Beban",
        color: "text-indigo-800 bg-indigo-50 border-indigo-200",
      };
    case "repair":
      return {
        label: "Perbaikan / Troubleshoot",
        color: "text-rose-800 bg-rose-50 border-rose-200",
      };
    default:
      return {
        label: "Pemeliharaan Lainnya",
        color: "text-slate-700 bg-slate-100 border-slate-200",
      };
  }
};

// Format Tanggal YYYY-MM-DD -> DD-MM-YYYY
export const formatDateDisplay = (dateStr: string): string => {
  try {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
};

// Kompresi 1 file gambar menjadi Data URL JPEG terkompresi
const compressSingleImageFile = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error(`Ukuran foto "${file.name}" melebihi 15MB.`));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file foto."));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak valid."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1080;
        const MAX_HEIGHT = 1080;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          resolve(dataUrl);
        } else {
          resolve(event.target?.result as string);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};

// Kompresi Multi-Foto dari input file dan tambahkan ke daftar foto
export const compressAndReadMultiplePhotos = async (
  e: React.ChangeEvent<HTMLInputElement>,
  setter: React.Dispatch<React.SetStateAction<string[]>>,
  onError: (msg: string) => void
) => {
  const fileList = e.target.files;
  if (!fileList || fileList.length === 0) return;

  const files = Array.from(fileList);
  e.target.value = "";

  const compressedResults: string[] = [];
  for (const file of files) {
    try {
      const dataUrl = await compressSingleImageFile(file);
      compressedResults.push(dataUrl);
    } catch (err: any) {
      onError(err?.message || "⚠️ Gagal memproses salah satu foto.");
    }
  }

  if (compressedResults.length > 0) {
    setter((prev) => [...prev, ...compressedResults]);
  }
};

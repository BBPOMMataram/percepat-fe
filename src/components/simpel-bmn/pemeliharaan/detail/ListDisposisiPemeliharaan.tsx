import api from "@/utils/api";
import { getUserPhotoUrl } from "@/utils/userPhoto";
import { Icon } from "@iconify/react";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import GroupJabatan from "./GroupJabatan";

const getInitials = (name?: string) => {
    if (!name) return "?";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("");
};

export default function ListDisposisiPemeliharaan({
    listDisposisi,
    ticketStatus,
}: {
    listDisposisi: any[];
    ticketStatus?: string;
}) {
    const [mergedDisposisi, setMergedDisposisi] = useState<any[]>([]);
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!Array.isArray(listDisposisi)) return;

        // Tampilkan data dasar langsung agar tidak kosong/kedip saat batch user diproses
        setMergedDisposisi(listDisposisi);

        const ids = [
            ...listDisposisi.map((d) => d.from_user?.external_user_id),
            ...listDisposisi.map((d) => d.to_user?.external_user_id),
        ]
            .filter(Boolean)
            .filter((v, i, arr) => arr.indexOf(v) === i);

        if (ids.length === 0) return;

        let cancelled = false;
        api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids })
            .then((res) => {
                if (cancelled) return;
                const authUsers = res.data || [];
                const authMap: Record<string, any> = {};
                authUsers.forEach((u: any) => {
                    authMap[u.id] = u;
                });

                const merged = listDisposisi.map((item: any) => ({
                    ...item,
                    from_user: item.from_user
                        ? {
                              ...item.from_user,
                              auth_user: authMap[item.from_user.external_user_id] || null,
                          }
                        : null,
                    to_user: item.to_user
                        ? {
                              ...item.to_user,
                              auth_user: authMap[item.to_user.external_user_id] || null,
                          }
                        : null,
                }));

                setMergedDisposisi(merged);
            })
            .catch((err) => {
                console.error("Gagal memuat profil riwayat disposisi:", err);
            });

        return () => {
            cancelled = true;
        };
    }, [listDisposisi]);

    const lastDispo = mergedDisposisi.at(-1);
    const nextRecipientName =
        lastDispo?.to_user?.auth_user?.name || lastDispo?.to_user?.name || null;
    const isClosed =
        ticketStatus === "closed" ||
        lastDispo?.status === "done" ||
        lastDispo?.status === "rb" ||
        lastDispo?.status === "rejected";

    return (
        <div className="space-y-2.5">
            <div className="flex items-center gap-2">
                <Icon icon="solar:history-bold" width={17} className="text-[#005baa]" />
                <h2 className="text-sm font-bold text-slate-800">Riwayat Disposisi</h2>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                <ul className="divide-y divide-slate-100">
                    {mergedDisposisi.map((disposisi, i) => {
                        const senderName =
                            disposisi?.from_user?.auth_user?.name ||
                            disposisi?.from_user?.name ||
                            "-";
                        const rawPhoto = disposisi?.from_user?.auth_user?.photo_path;
                        const photoUrl = rawPhoto ? getUserPhotoUrl(rawPhoto) : "";
                        const imgKey = `${i}-${disposisi?.from_user?.external_user_id || i}`;
                        const showPhoto = Boolean(photoUrl && !failedImages[imgKey]);

                        return (
                            <li key={disposisi.id ?? i} className="flex items-start gap-3 p-3.5 hover:bg-slate-50/50 transition-colors">
                                {showPhoto ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        alt={senderName}
                                        width={40}
                                        height={40}
                                        className="h-10 w-10 shrink-0 rounded-full object-cover border border-slate-200"
                                        src={photoUrl}
                                        onError={() =>
                                            setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                                        }
                                    />
                                ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#005baa]/10 text-xs font-bold text-[#005baa] border border-blue-200/70">
                                        {getInitials(senderName)}
                                    </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">
                                                {senderName}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                <GroupJabatan disposisi={disposisi} />
                                            </div>
                                        </div>
                                        <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                                            {disposisi?.created_at
                                                ? dayjs(disposisi.created_at).format("DD MMM YYYY, HH:mm")
                                                : "-"}
                                        </span>
                                    </div>
                                    <p className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-700 leading-relaxed">
                                        {disposisi?.note || "Tidak ada catatan"}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>

                {/* Banner Petunjuk Status / Langkah Selanjutnya */}
                {isClosed ? (
                    <div
                        className={`flex items-center gap-2.5 border-t px-4 py-3 text-xs font-semibold ${
                            lastDispo?.status === "rejected"
                                ? "border-rose-200 bg-rose-50/80 text-rose-700"
                                : "border-emerald-200 bg-emerald-50/80 text-emerald-700"
                        }`}
                    >
                        <Icon
                            icon={
                                lastDispo?.status === "rejected"
                                    ? "solar:close-circle-bold"
                                    : "solar:check-circle-bold"
                            }
                            width={18}
                            className="shrink-0"
                        />
                        <span>
                            {lastDispo?.status === "rejected"
                                ? "Pengajuan pemeliharaan telah ditolak (Status: CLOSED)."
                                : lastDispo?.status === "rb"
                                ? "Pemeliharaan selesai — aset ditandai Rusak Berat (Status: CLOSED)."
                                : "Pemeliharaan telah selesai dikerjakan (Status: CLOSED)."}
                        </span>
                    </div>
                ) : nextRecipientName ? (
                    <div className="flex items-center gap-2.5 border-t border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-800">
                        <Icon icon="solar:clock-circle-bold" width={18} className="shrink-0 text-amber-500 animate-pulse" />
                        <span>
                            Menunggu tindak lanjut dari:{" "}
                            <strong className="text-amber-950">{nextRecipientName}</strong>
                            {lastDispo?.status === "in_progress"
                                ? " (Sedang dalam pengerjaan / menunggu penyelesaian atau pengadaan)"
                                : ""}
                        </span>
                    </div>
                ) : null}
            </div>
        </div>
    );
}

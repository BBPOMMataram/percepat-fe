"use client";
// Salinan khusus dashboard superadmin dari main/user-area/dashboard/SiprovalSummary.tsx: boleh diubah tanpa memengaruhi dashboard user.

import { useState } from "react";
import { User } from "@/types/auth";
import SimetrisNkoSuper from "./SimetrisNkoSuper";
import IkskMonitoringSuper, { IKSK_MONTHS } from "./IkskMonitoringSuper";
import { useSiprovalAccess } from "@/components/siproval/layout/useSiprovalAccess";
import { useSiprovalActor } from "@/components/siproval/layout/useSiprovalActor";
import type { SiprovalRoleId } from "@/components/siproval/layout/siprovalRoles";

type SummarySource = {
    /** Endpoint rekap capaian yang diizinkan backend untuk peran ini */
    apiPath: string;
    rhpkPath: string;
    arahanHref?: string;
};

/** Peran "default" (akun tanpa peran SIPROVAL) sengaja tidak ada: hanya melihat kartu, tanpa tabel rincian. */
const SOURCE_BY_ROLE: Partial<Record<SiprovalRoleId, SummarySource>> = {
    pic: {
        apiPath: "/api/tu/form-catatan",
        rhpkPath: "/siproval/admin/entry-data-rhpk",
    },
    tu: {
        apiPath: "/api/tu/form-catatan",
        rhpkPath: "/siproval/tu/rhpk",
    },
    katim: {
        apiPath: "/api/katim/form-catatan",
        rhpkPath: "/siproval/katim/entry-data-rhpk",
        arahanHref: "/siproval/katim/arahan-pimpinan",
    },
    kabalai: {
        apiPath: "/api/kabalai/form-catatan",
        rhpkPath: "/siproval/rhpk/entry-data",
        arahanHref: "/siproval/monev",
    },
};

/**
 * Ringkasan kinerja SIPROVAL (capaian IKSK, arahan, NKO, anggaran) di dashboard portal.
 * Memakai komponen & endpoint yang sama dengan dashboard SIPROVAL agar angkanya selalu sama.
 * Semua akun melihat kartu rangkuman bulan berjalan; tabel Kerangka Kerja Logis hanya untuk akun dengan
 * peran SIPROVAL. Hak akses data tetap ditegakkan backend.
 */
export default function SiprovalSummarySuper({ user }: { user: User | null }) {
    const { loading } = useSiprovalAccess(user?.id);
    const { roles } = useSiprovalActor();
    const [selectedMonth, setSelectedMonth] = useState<string>(IKSK_MONTHS[new Date().getMonth()]);

    // Tunggu peran dari server supaya endpoint yang dipanggil tidak berganti di tengah jalan
    if (!user || loading) return null;

    const role = roles.find((r) => SOURCE_BY_ROLE[r.id]);
    const source = role && SOURCE_BY_ROLE[role.id];

    if (!source) {
        return (
            <section aria-label="Ringkasan kinerja SIPROVAL" className="space-y-4">
                <IkskMonitoringSuper
                    apiPath="/api/siproval/ringkasan/iksk"
                    selectedMonth={selectedMonth}
                    hideMonthBar
                    summaryOnly
                    middle={<SimetrisNkoSuper selectedMonth={selectedMonth} hideTopBar cardsOnly />}
                />
            </section>
        );
    }

    return (
        <section aria-label="Ringkasan kinerja SIPROVAL" className="space-y-4">
            <IkskMonitoringSuper
                apiPath={source.apiPath}
                selectedMonth={selectedMonth}
                hideMonthBar
                rhpkHref={(id) => `${source.rhpkPath}?iksk_id=${id}`}
                arahanHref={source.arahanHref}
                middle={
                    <SimetrisNkoSuper
                        selectedMonth={selectedMonth}
                        onMonthChange={(month) => setSelectedMonth(month.toUpperCase())}
                        hideTopBar
                        collapsibleTable
                    />
                }
            />
        </section>
    );
}

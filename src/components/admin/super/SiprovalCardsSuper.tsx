"use client"

import { useEffect, useState } from "react"
import CountUp from "react-countup"
import Link from "next/link"
import api from "@/utils/api"
import { getNkoPredikat } from "@/utils/sakipCategory"

const SIPROVAL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8000"

type IkskStats = {
    total_iksk: number | null
    total_iksk_connected: number | null
    total_indikator: number
    tercapai: number
    perlu_evaluasi: number
    total_arahan: number | null
}

type NkoSummary = {
    year: number
    selected_month: string | null
    cards: {
        nko: { score: number | null; score_formatted: string }
        pagu: { value_formatted: string; sub: string }
        realisasi_anggaran: { value_formatted: string; sub: string }
        capaian_anggaran: { value_formatted: string }
    } | null
}

type SummaryCard = {
    label: string
    /** number = dianimasikan seperti kartu user; string = sudah diformat server */
    value: number | string | null | undefined
    note: string
    bg: string
    href: string
}

/**
 * Kartu ringkasan SIPROVAL bulan berjalan di dashboard superadmin.
 * Angka dari endpoint ringkasan yang sama dengan dashboard portal; warna mengikuti kartu superadmin,
 * kecuali NKO yang memakai warna predikat resmi (Pedoman SAKIP BPOM).
 */
export default function SiprovalCardsSuper() {
    const [iksk, setIksk] = useState<IkskStats | null>(null)
    const [nko, setNko] = useState<NkoSummary | null>(null)
    const [loading, setLoading] = useState(true)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        let active = true
        Promise.allSettled([
            api.get(`${SIPROVAL_URL}/api/siproval/ringkasan/iksk`),
            api.get(`${SIPROVAL_URL}/api/siproval/ringkasan/nko`),
        ]).then(([ikskRes, nkoRes]) => {
            if (!active) return
            if (ikskRes.status === "fulfilled") setIksk(ikskRes.value.data?.stats ?? null)
            if (nkoRes.status === "fulfilled") setNko(nkoRes.value.data?.data ?? null)
            setFailed(ikskRes.status === "rejected" || nkoRes.status === "rejected")
            setLoading(false)
        })
        return () => {
            active = false
        }
    }, [])

    const money = nko?.cards
    const nkoScore = money && money.nko.score_formatted !== "-" ? money.nko.score : null
    const predikat = nkoScore !== null ? getNkoPredikat(nkoScore) : null
    const period = nko?.selected_month ? `${nko.selected_month} ${nko.year}` : "Bulan berjalan"

    const cards: SummaryCard[] = [
        { label: "Total IKSK", value: iksk?.total_iksk, note: `${iksk?.total_iksk_connected ?? "-"} punya RHPK`, bg: "bg-primary text-primary-content", href: "/siproval/admin" },
        { label: "IKSK Terpenuhi", value: iksk?.tercapai, note: `dari ${iksk?.total_indikator ?? "-"} indikator · ${period}`, bg: "bg-success text-success-content", href: "/siproval/admin" },
        { label: "IKSK Perlu Evaluasi", value: iksk?.perlu_evaluasi, note: `Belum mencapai target · ${period}`, bg: "bg-warning text-warning-content", href: "/siproval/admin" },
        { label: "Arahan Pimpinan", value: iksk?.total_arahan, note: "Total tahun berjalan", bg: "bg-info text-info-content", href: "/siproval/admin" },
        { label: "NKO", value: money?.nko.score_formatted, note: predikat ? `${predikat.label} · ${period}` : period, bg: predikat?.className ?? "bg-neutral text-neutral-content", href: "/siproval/tu/konversi-nko" },
        { label: "Pagu", value: money?.pagu.value_formatted, note: money?.pagu.sub ?? "-", bg: "bg-secondary text-secondary-content", href: "/siproval/budget-mapping" },
        { label: "Realisasi Anggaran", value: money?.realisasi_anggaran.value_formatted, note: money?.realisasi_anggaran.sub ?? "-", bg: "bg-accent text-accent-content", href: "/siproval/budget-mapping" },
        { label: "Capaian Realisasi", value: money?.capaian_anggaran.value_formatted, note: "Realisasi terhadap pagu", bg: "bg-primary text-primary-content", href: "/siproval/budget-mapping" },
    ]

    return (
        <div className="bg-white rounded-2xl shadow px-4 sm:px-8 py-6 mt-2">
            {failed && (
                <p className="mb-3 text-sm text-error">
                    Sebagian data SIPROVAL gagal dimuat. Muat ulang halaman untuk mencoba lagi.
                </p>
            )}
            {loading ? (
                <div className="flex justify-center py-10">
                    <span className="loading loading-spinner loading-lg text-primary"></span>
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {cards.map(c => {
                        const isMoney = typeof c.value === "string" && c.value.startsWith("Rp")
                        return (
                            <Link key={c.label} href={c.href}
                                className={`${c.bg} flex flex-col rounded-2xl p-3 sm:p-5 shadow-sm hover:shadow-lg transition-shadow`}>
                                <p className="text-sm font-medium opacity-90">{c.label}</p>
                                <p className={`font-bold mt-2 mb-2 ${isMoney ? "text-sm sm:text-lg 2xl:text-2xl" : "text-2xl sm:text-3xl lg:text-4xl"}`}>
                                    {typeof c.value === "number"
                                        ? <CountUp end={c.value} duration={1.5} separator="." />
                                        : c.value ?? "-"}
                                </p>
                                <p className="mt-auto text-xs opacity-80">{c.note}</p>
                            </Link>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

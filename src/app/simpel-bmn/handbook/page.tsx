import type { Metadata } from "next";
import HandbookSimpelBmn from "@/components/simpel-bmn/HandbookSimpelBmn";

export const metadata: Metadata = {
    title: "Handbook SIMPEL BMN",
    description: "Buku Panduan Penggunaan Sistem Manajemen Pemeliharaan BMN (SIMPEL BMN) BBPOM di Mataram.",
};

export default function SimpelBmnHandbookPage() {
    return <HandbookSimpelBmn />;
}

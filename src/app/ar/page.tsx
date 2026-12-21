import InsideLabAR from "@/components/ar/InsideLabAR";
import { Metadata, Viewport } from "next";

export const metadata: Metadata = {
    title: "InsideLab AR",
    description: "Postcard AR edukasi alat laboratorium Balai Besar POM di Mataram",
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: "#eaf2fb",
};

export default function InsideLabARPage() {
    return <InsideLabAR />;
}

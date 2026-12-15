"use client";

import Link from "next/link";
import { ArrowLeft, MessageSquare, Sparkles, Users, HelpCircle } from "lucide-react";

export default function ForumComingSoon() {
    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-8 sm:p-12 shadow-xs text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#005baa] border border-blue-100">
                    <MessageSquare className="h-8 w-8" />
                </div>

                <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3.5 py-1 text-xs font-bold text-amber-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Coming Soon • Segera Hadir</span>
                </div>

                <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                    Forum Diskusi Pegawai
                </h1>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#00448a]"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali ke Dashboard</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}

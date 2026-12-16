"use client";

import React from "react";

interface PaginationBarProps {
    currentPage: number;
    totalItems: number;
    perPage: number;
    onPageChange: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    perPageOptions?: number[];
    itemLabel?: string;
    accentColor?: "blue" | "indigo";
}

function getPageNumbers(currentPage: number, totalPages: number): (number | "...")[] {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | "...")[] = [1];

    if (currentPage > 3) {
        pages.push("...");
    }

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    for (let i = start; i <= end; i++) {
        pages.push(i);
    }

    if (currentPage < totalPages - 2) {
        pages.push("...");
    }

    pages.push(totalPages);
    return pages;
}

export default function PaginationBar({
    currentPage,
    totalItems,
    perPage,
    onPageChange,
    onPerPageChange,
    perPageOptions = [5, 10, 25, 50],
    itemLabel = "data",
    accentColor = "blue",
}: PaginationBarProps) {
    if (totalItems === 0) return null;

    const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startItem = (safePage - 1) * perPage + 1;
    const endItem = Math.min(safePage * perPage, totalItems);
    const pages = getPageNumbers(safePage, totalPages);

    const activeBtnClass =
        accentColor === "indigo"
            ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
            : "bg-[#005baa] text-white border-[#005baa] shadow-xs";

    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-500">
                <span>
                    Menampilkan <strong className="text-slate-800">{startItem}</strong>–
                    <strong className="text-slate-800">{endItem}</strong> dari{" "}
                    <strong className="text-slate-800">{totalItems}</strong> {itemLabel}
                </span>

                {onPerPageChange && (
                    <select
                        value={perPage}
                        onChange={(e) => {
                            onPerPageChange(Number(e.target.value));
                            onPageChange(1);
                        }}
                        aria-label="Jumlah data per halaman"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                    >
                        {perPageOptions.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt} / hal
                            </option>
                        ))}
                    </select>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
                <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => onPageChange(safePage - 1)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                    « Prev
                </button>

                {pages.map((p, idx) =>
                    p === "..." ? (
                        <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400 select-none">
                            ...
                        </span>
                    ) : (
                        <button
                            key={p}
                            type="button"
                            onClick={() => onPageChange(p)}
                            className={`min-w-[30px] rounded-lg border px-2.5 py-1.5 font-bold transition cursor-pointer ${
                                p === safePage
                                    ? activeBtnClass
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                        >
                            {p}
                        </button>
                    )
                )}

                <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => onPageChange(safePage + 1)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                    Next »
                </button>
            </div>
        </div>
    );
}

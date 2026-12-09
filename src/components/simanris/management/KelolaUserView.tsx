"use client";

import { useEffect, useState } from "react";
import { UserManagementView } from "./UserManagementView";
import { ManrisTeamView } from "./ManrisTeamView";
import { KatimAssignmentView } from "./KatimAssignmentView";

type TabKey = "pegawai" | "tim-manris" | "katim";

const TABS: { key: TabKey; label: string }[] = [
  { key: "pegawai", label: "Pegawai" },
  { key: "tim-manris", label: "Tim Manris" },
  { key: "katim", label: "Katim" },
];

/** Kelola User = satu menu PIC berisi tab Pegawai, Tim Manris (anggotas), dan Katim per IKSK. */
export function KelolaUserView() {
  const [tab, setTab] = useState<TabKey>("pegawai");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "tim-manris" || q === "katim" || q === "pegawai") setTab(q);
  }, []);

  const select = (key: TabKey) => {
    setTab(key);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", key);
    window.history.replaceState(null, "", url.toString());
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => select(t.key)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t.key ? "bg-[#005baa] text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "pegawai" && <UserManagementView />}
      {tab === "tim-manris" && <ManrisTeamView />}
      {tab === "katim" && <KatimAssignmentView />}
    </div>
  );
}

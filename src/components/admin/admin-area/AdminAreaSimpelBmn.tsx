"use client";

import FooterUserArea from "@/components/main/user-area/Footer";
import HeaderUserArea from "@/components/main/user-area/Header";
import { getUser } from "@/features/authSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import SidebarAdminSimpelBmn from "./sidebar/SidebarAdminSimpelBmn";
import AdminDashboardSimpelBmn from "../simpel-bmn/AdminDashboardSimpelBmn";
import AdminBarangSimpelBmn from "../simpel-bmn/AdminBarangSimpelBmn";
import AdminPemeliharaanSimpelBmn from "../simpel-bmn/AdminPemeliharaanSimpelBmn";
import AdminLaporanSimpelBmn from "../simpel-bmn/AdminLaporanSimpelBmn";

export default function AdminAreaSimpelBmn() {
    const [callName, setCallName] = useState<string>("");
    const { user } = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch<AppDispatch>();
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        dispatch(getUser());
    }, [dispatch]);

    useEffect(() => {
        if (user) {
            setCallName(user.call_name || "");
            const isSuperadmin = user.role?.level === "superadmin";
            const isAdminSimpelBmn =
                user.role?.level === "admin" &&
                Array.isArray(user.sites) &&
                user.sites.some(
                    (s: any) =>
                        Number(s?.id) === 4 ||
                        String(s?.name || "").toLowerCase().includes("simpel") ||
                        String(s?.link || "").toLowerCase().includes("simpel-bmn")
                );

            if (!isSuperadmin && !isAdminSimpelBmn) {
                router.replace("/unauthorized");
                return;
            }
            if (pathname === "/admin/simpel-bmn/fungsi" || pathname === "/admin/simpel-bmn/user") {
                router.replace("/admin/simpel-bmn");
            }
        }
    }, [user, router, pathname]);

    return (
        <main className="flex h-screen bg-gray-100 w-full">
            <SidebarAdminSimpelBmn />
            <div className="flex-1 flex flex-col w-[calc(100%-4rem)] lg:w-[calc(100%-13rem)]">
                <HeaderUserArea user={user} callName={callName} />
                <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
                    {pathname === "/admin/simpel-bmn" && user && <AdminDashboardSimpelBmn />}
                    {pathname === "/admin/simpel-bmn/barang" && user && <AdminBarangSimpelBmn />}
                    {pathname === "/admin/simpel-bmn/pemeliharaan" && user && <AdminPemeliharaanSimpelBmn />}
                    {pathname === "/admin/simpel-bmn/laporan" && user && <AdminLaporanSimpelBmn />}
                    <FooterUserArea />
                </div>
            </div>
        </main>
    );
}

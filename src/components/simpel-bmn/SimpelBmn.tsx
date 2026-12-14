"use client"
import { showAlert } from "@/features/alertSlice";
import { getUser, logout } from "@/features/authSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import ModalDetailPemeliharaan from "./pemeliharaan/detail/ModalDetailPemeliharaan";

export default function MainSimpelBmn() {
    const dispatch = useDispatch<AppDispatch>()
    const { user } = useSelector((state: RootState) => state.auth)
    const pathname = usePathname()
    const modalTrackingRef = useRef<HTMLDialogElement>(null)
    const inputCodeRef = useRef<HTMLInputElement>(null)
    const [code, setCode] = useState<string>("")
    const [showModalDetailPemeliharaan, setShowModalDetailPemeliharaan] = useState<boolean>(false)
    const router = useRouter()

    const tracking = () => {
        setShowModalDetailPemeliharaan(true)
        modalTrackingRef.current?.close()
        setTimeout(() => {
            setCode("")
        }, 100);
    }

    const openModalTracking = () => {
        modalTrackingRef.current?.showModal()
        setTimeout(() => {
            inputCodeRef.current?.focus()
        }, 100);
    }

    useEffect(() => {
        dispatch(getUser());
    }, [dispatch]);


    const handleClick = () => {
        dispatch(logout())
        dispatch(showAlert({ type: 'success', message: 'You have been logged out', description: 'logout success' }))
        router.push('/login')
    }

    return (
        <>
            <div className="relative h-screen">
                <Image src={"/assets/images/simpel-bmn/bg-simpel-bmn.webp"} alt="Background simpel bmn" fill priority className="object-cover" />
                <div className="backdrop flex h-full w-full absolute bg-bpom-blue/10">

                    {/* button logout */}
                    {
                        user &&
                        <button
                            onClick={handleClick}
                            className="fixed top-6 right-6 z-50 btn btn-error btn-circle p-4 rounded-full shadow-lg transition-all duration-200 hover:scale-110 flex items-center justify-center tooltip tooltip-left"
                            data-tip="Logout"
                        >
                            <span className="material-symbols-outlined text-xl">
                                logout
                            </span>
                        </button>
                    }

                    <div className="welcome flex-1 flex flex-col justify-center items-center text-center p-8 max-w-3xl mx-auto">
                        <motion.div
                            initial={{ y: -20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.2 }}
                        >
                            <Link href="/" title="Kembali ke Halaman Utama" className="inline-block transition-transform hover:scale-105">
                                <Image src={"/assets/images/bpom.webp"} alt="Logo BPOM" priority width={150} height={150} className="w-36 sm:w-40 mb-6 mx-auto" />
                            </Link>
                        </motion.div>
                        <motion.h1
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="text-primary mb-8">
                            <motion.strong
                                initial={{ filter: "blur(10px)" }}
                                animate={{ filter: "none" }}
                                transition={{ delay: 0.3 }}
                                className="block text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight">
                                SIMPEL BMN
                            </motion.strong>
                            <motion.strong
                                initial={{ filter: "blur(10px)" }}
                                animate={{ filter: "none" }}
                                transition={{ delay: 0.6 }}
                                className="block text-sm sm:text-base md:text-lg mt-2 tracking-wide">
                                SISTEM MANAJEMEN PEMELIHARAAN BMN
                            </motion.strong>
                            <span className="block text-xs sm:text-sm font-medium text-emerald-700 mt-1.5">
                                Balai Besar Pengawas Obat dan Makanan di Mataram
                            </span>
                        </motion.h1>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.8 }}
                            className="buttons w-full"
                        >
                            {user ?
                                <div className="flex flex-col items-center gap-3">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                                        <Link
                                            href="/simpel-bmn/pemeliharaan"
                                            className="btn btn-primary w-full justify-center rounded-xl shadow-sm">
                                            DATA PEMELIHARAAN
                                        </Link>

                                        <Link
                                            href="/simpel-bmn/pemeliharaan-rutin"
                                            className="btn btn-secondary w-full justify-center rounded-xl shadow-sm">
                                            PEMELIHARAAN RUTIN ASET
                                        </Link>

                                        <motion.a
                                            href="/simpel-bmn/pemeliharaan/form"
                                            className="btn btn-error w-full justify-center rounded-xl shadow-sm text-white">
                                            AJUKAN PEMELIHARAAN
                                        </motion.a>

                                        {/* MODAL TRACKING PEMELIHARAAN  */}
                                        <motion.button className="btn btn-accent w-full justify-center rounded-xl shadow-sm" onClick={openModalTracking}>
                                            TRACKING PEMELIHARAAN
                                        </motion.button>
                                    </div>

                                    <Link
                                        href="/simpel-bmn/handbook"
                                        className="btn btn-outline btn-primary btn-sm rounded-xl mt-2 gap-2 px-5 bg-white/80 hover:bg-primary hover:text-white"
                                    >
                                        <span className="material-symbols-outlined !text-[18px]">menu_book</span>
                                        BUKU PANDUAN (HANDBOOK) SIMPEL BMN
                                    </Link>

                                    <dialog id="my_modal_2" className="modal" ref={modalTrackingRef}>
                                        <div className="modal-box text-left">
                                            <h3 className="font-bold text-lg mb-4">Masukkan kode pemeliharaan!</h3>
                                            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} className="ar-input-text-purple w-full" ref={inputCodeRef} />
                                            <div className="modal-action">
                                                <button className="btn btn-accent" onClick={tracking}>Cari</button>
                                            </div>
                                        </div>
                                        <form method="dialog" className="modal-backdrop">
                                            <button>Tutup</button>
                                        </form>
                                    </dialog>

                                    <ModalDetailPemeliharaan
                                        show={showModalDetailPemeliharaan}
                                        onClose={() => setShowModalDetailPemeliharaan(false)}
                                        code={code}
                                    />
                                </div>
                                :
                                <div className="flex flex-col items-center gap-3">
                                    <Link href={`/login?redirectUrl=${pathname}`}>
                                        <motion.button
                                            className="btn btn-primary rounded-xl px-8 py-2">
                                            Masuk
                                        </motion.button>
                                    </Link>
                                    <Link
                                        href="/simpel-bmn/handbook"
                                        className="btn btn-outline btn-primary btn-sm rounded-xl gap-2 px-5 bg-white/80"
                                    >
                                        <span className="material-symbols-outlined !text-[18px]">menu_book</span>
                                        BUKU PANDUAN (HANDBOOK) SIMPEL BMN
                                    </Link>
                                </div>
                            }
                        </motion.div>
                    </div>
                </div>
            </div >
        </>
    )
}
"use client";

import { showAlert } from "@/features/alertSlice";
import { getUser, register } from "@/features/authSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import { LoginOrRegisterResponse } from "@/types/auth";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import SignatureCanvas from "react-signature-canvas";
import Turnstile from "react-turnstile";
import FormRegisterAdditionalExternal from "./FormAdditionalExternal";
import FormRegisterAdditionalMahasiswa from "./FormAdditionalMahasiswa";
import FormRegisterUserGeneral from "./FormUserGeneral";

export default function RegisterForm() {
    const [accountType, setAccountType] = useState("student");
    const [captchaToken, setCaptchaToken] = useState("");
    const [captchaKey, setCaptchaKey] = useState(0);

    const signatureSelectRef = useRef<any>(null)
    const formRegisterRef = useRef<any>(null)

    const dispatch = useDispatch<AppDispatch>();

    const router = useRouter();

    const { user, loading } = useSelector((state: RootState) => state.auth);

    // redirect ke form login setelah reg karena setelah register hanya membuat akun dan belum login
    const callbackUrl = "login";

    // const callbackUrl = searchParams.get("redirectUrl") || "/profile";

    useEffect(() => {
        dispatch(getUser())
    }, [dispatch])

    useEffect(() => {
        if (user) {
            dispatch(showAlert({ type: "success", message: `You are already logged in as ${user.name}`, description: "Redirecting..." }));
            router.push(callbackUrl);
        }
    })

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!captchaToken) {
            dispatch(showAlert({
                type: "error",
                message: "Please verify you are human",
                description: "Captcha validation is required.",
            }));
            return;
        }

        const formDataRegister = new FormData(formRegisterRef.current);

        // Get the signature data URL
        const signatureDataURL = signatureSelectRef.current.toDataURL();
        formDataRegister.append('signature_path', signatureDataURL);
        formDataRegister.append('turnstile_token', captchaToken);

        dispatch(register(formDataRegister))
            .unwrap()
            .then((data: LoginOrRegisterResponse) => {
                dispatch(showAlert({ type: "success", message: data.message || 'Register success', description: data.message ?? "No Message from Backend" }));
                router.push(callbackUrl);
            })
            .catch((err) => {
                setCaptchaKey(k => k + 1);
                setCaptchaToken("");

                let errorMessage = err?.message || "Registration failed";
                let errorDescription = err?.error || "Terjadi kesalahan saat mendaftar.";

                // Parse Laravel validation errors
                if (err?.errors) {
                    const validationMessages = Object.values(err.errors)
                        .flat()
                        .join(", ");
                    errorDescription = validationMessages;
                } else if (typeof err === "string") {
                    errorDescription = err;
                }

                dispatch(showAlert({ 
                    type: "error", 
                    message: errorMessage, 
                    description: errorDescription 
                }));
                console.log('Register failed', err);
            });
    };

    return (
        <div className="flex min-h-screen items-center justify-center">
            <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl bg-white/70 font-serif my-4 overflow-auto max-h-[calc(100vh-2rem)] pr-8">
                <Link href="/" title="Kembali ke Halaman Utama" className="block w-fit mx-auto transition-transform hover:scale-105">
                    <Image src="/assets/images/bpom.webp" alt="Icon BPOM" width={100} height={100} priority className="mx-auto mb-6 w-auto h-auto" />
                </Link>
                <h1 className="text-center text-2xl font-bold tracking-wide">REGISTER FORM</h1>
                <p className="text-center mb-4 text-gray-500">Balai Besar POM di Mataram</p>

                <div className="mb-2 flex items-center gap-1 animate-pulse">
                    (<span className="ar-label-required"></span>)<span>Wajib diisi</span>
                </div>
                <form onSubmit={handleRegister} className="space-y-4" ref={formRegisterRef}>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 ar-label-required">
                            Role
                        </label>
                        <select
                            name="account_type"
                            value={accountType}
                            onChange={(e) => setAccountType(e.target.value)}
                            required
                            className="ar-input-text-purple"
                        >
                            <option value="student">Mahasiswa</option>
                            <option value="external" disabled>Eksternal (Cooming soon)</option>
                        </select>
                    </div>

                    {/* FORM GENERAL */}
                    <FormRegisterUserGeneral />

                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Tanda Tangan
                        </label>
                        <SignatureCanvas
                            canvasProps={{ className: 'ar-input-text-purple mt-1 w-56 h-40' }}
                            ref={signatureSelectRef}
                        />
                        <button className="mt-1 w-fit text-red-500 flex items-center justify-start gap-1 text-sm" type="button" onClick={() => signatureSelectRef.current.clear()}>
                            <span className="material-symbols-outlined !text-[20px]">
                                change_circle
                            </span> <span>Clear</span>
                        </button>
                    </div>

                    {/* FORM MAHASISWA OR EXTERNAL */}
                    {accountType === "student" && <FormRegisterAdditionalMahasiswa />}
                    {accountType === "external" && <FormRegisterAdditionalExternal />}

                    {/* Captcha Turnstile */}
                    <Turnstile
                        key={captchaKey}
                        sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                        onVerify={(token) => setCaptchaToken(token)}
                    />

                    <div className="flex gap-0.5 mt-10">
                        <button
                            type="button"
                            disabled={loading}
                            className="ar-btn-purple flex gap-1 w-fit"
                            onClick={() => window.history.back()}
                        >
                            <span className="material-symbols-outlined">
                                arrow_left_alt
                            </span> <span>Back</span>
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="ar-btn-purple flex-1"
                        >
                            {loading ? "Loading..." : "Register"}
                        </button>
                    </div>

                    <div className="w-fit underline mt-10" aria-label="Login instead if you already have an account">
                        <Link href={"/login"}>
                            Login Instead
                        </Link>
                    </div>
                </form>
            </div >
        </div >
    );
}
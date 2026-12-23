"use client";

import { showAlert } from "@/features/alertSlice";
import type { AppDispatch } from "@/redux/store";
import api from "@/utils/axios";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";

type ResetChannel = "email" | "telegram";

export default function ForgotPasswordForm() {
    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [step, setStep] = useState<"request" | "reset">("request");
    const [channel, setChannel] = useState<ResetChannel>("email");
    const [email, setEmail] = useState("");
    const [telegramHint, setTelegramHint] = useState<string | null>(null);
    const [otp, setOtp] = useState("");
    const [password, setPassword] = useState("");
    const [passwordConfirmation, setPasswordConfirmation] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [infoMessage, setInfoMessage] = useState<string | null>(null);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => {
            setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const handleRequestOtp = async (e?: React.FormEvent, overrideChannel?: ResetChannel) => {
        e?.preventDefault();
        const targetChannel = overrideChannel || channel;
        const cleanEmail = email.trim();
        if (!cleanEmail || submitting) return;

        setSubmitting(true);
        setErrorMessage(null);
        setInfoMessage(null);

        const endpoint =
            targetChannel === "email"
                ? `${authUrl}/api/forgot-password/email/request`
                : `${authUrl}/api/forgot-password/telegram/request`;

        try {
            const res = await api.post(endpoint, { email: cleanEmail });
            const msg =
                res.data?.message ||
                (targetChannel === "email"
                    ? "Kode OTP reset password telah dikirim ke email Anda."
                    : "Kode OTP reset password telah dikirim ke Telegram Anda.");
            setChannel(targetChannel);
            setTelegramHint(targetChannel === "telegram" ? res.data?.telegram_hint || null : null);
            setStep("reset");
            setCooldown(60);
            setInfoMessage(msg);
            dispatch(
                showAlert({
                    type: "success",
                    message: targetChannel === "email" ? "OTP Terkirim ke Email" : "OTP Terkirim ke Telegram",
                    description: msg,
                })
            );
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                err?.response?.data?.errors?.email?.[0] ||
                `Gagal mengirim kode OTP ke ${targetChannel === "email" ? "Email" : "Telegram"}.`;
            setErrorMessage(msg);
            dispatch(
                showAlert({
                    type: "error",
                    message: "Gagal Mengirim OTP",
                    description: msg,
                })
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (submitting) return;

        const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);
        if (cleanOtp.length !== 6) {
            setErrorMessage("Kode OTP harus terdiri dari 6 digit angka.");
            return;
        }
        if (password.length < 8) {
            setErrorMessage("Password baru minimal 8 karakter.");
            return;
        }
        if (password !== passwordConfirmation) {
            setErrorMessage("Konfirmasi password tidak cocok.");
            return;
        }

        setSubmitting(true);
        setErrorMessage(null);

        try {
            const res = await api.post(`${authUrl}/api/forgot-password/reset`, {
                email: email.trim(),
                otp: cleanOtp,
                password,
                password_confirmation: passwordConfirmation,
            });
            const msg =
                res.data?.message ||
                "Password berhasil direset. Silakan login menggunakan password baru Anda.";
            dispatch(
                showAlert({
                    type: "success",
                    message: "Reset Password Berhasil",
                    description: msg,
                })
            );
            router.push("/login");
        } catch (err: any) {
            const fieldErrors = err?.response?.data?.errors;
            const firstFieldErr = fieldErrors
                ? (Object.values(fieldErrors).flat()[0] as string | undefined)
                : undefined;
            const msg =
                firstFieldErr ||
                err?.response?.data?.message ||
                "Gagal mereset password. Periksa kembali kode OTP Anda.";
            setErrorMessage(msg);
            dispatch(
                showAlert({
                    type: "error",
                    message: "Reset Password Gagal",
                    description: msg,
                })
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center px-4 py-8">
            <div className="w-full max-w-sm rounded-2xl p-6 shadow-xl bg-white/80 backdrop-blur-xs font-serif">
                <Link
                    href="/"
                    title="Kembali ke Halaman Utama"
                    className="block w-fit mx-auto transition-transform hover:scale-105"
                >
                    <Image
                        src="/assets/images/bpom.webp"
                        alt="Icon BPOM"
                        width={90}
                        height={90}
                        priority
                        className="mx-auto mb-4 w-auto h-auto"
                    />
                </Link>

                <h1 className="text-center text-xl font-bold tracking-wide">
                    RESET PASSWORD
                </h1>
                <p className="text-center mb-4 text-xs text-gray-500">
                    Verifikasi Kode OTP — BBPOM di Mataram
                </p>

                {errorMessage && (
                    <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-sans text-rose-700 leading-relaxed">
                        {errorMessage}
                    </div>
                )}

                {infoMessage && (
                    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-sans text-emerald-800 leading-relaxed">
                        {infoMessage}
                    </div>
                )}

                {step === "request" ? (
                    <form onSubmit={(e) => handleRequestOtp(e)} className="space-y-4">
                        {/* Pilihan Metode Pengiriman OTP */}
                        <div className="font-sans">
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Pilih Metode Kirim Kode OTP
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => {
                                        setChannel("email");
                                        setErrorMessage(null);
                                    }}
                                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                                        channel === "email"
                                            ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    <span className="material-symbols-outlined !text-[16px]">mail</span>
                                    <span>Email</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => {
                                        setChannel("telegram");
                                        setErrorMessage(null);
                                    }}
                                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                                        channel === "telegram"
                                            ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    <span className="material-symbols-outlined !text-[16px]">send</span>
                                    <span>Telegram</span>
                                </button>
                            </div>
                        </div>

                        <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-[11px] font-sans text-slate-600 leading-relaxed">
                            {channel === "email" ? (
                                <>
                                    Kode OTP 6 digit akan dikirim ke <strong className="text-slate-800">alamat email</strong> akun SSO Anda (periksa kotak masuk / spam).
                                </>
                            ) : (
                                <>
                                    Kode OTP 6 digit akan dikirim ke <strong className="text-slate-800">Telegram</strong> yang sudah terhubung dengan akun SSO Anda.
                                </>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">
                                Email Akun SSO
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@pom.go.id"
                                required
                                disabled={submitting}
                                className="ar-input-text-green w-full"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || !email.trim()}
                            className="ar-btn-green w-full"
                        >
                            {submitting
                                ? "Mengirim OTP..."
                                : channel === "email"
                                ? "Kirim Kode OTP ke Email"
                                : "Kirim Kode OTP ke Telegram"}
                        </button>

                        <div className="flex items-center justify-between text-xs font-sans pt-2">
                            <Link href="/login" className="underline text-gray-600 hover:text-emerald-700">
                                ← Kembali ke Login
                            </Link>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!email.trim()) {
                                        setErrorMessage("Masukkan email akun terlebih dahulu.");
                                        return;
                                    }
                                    setErrorMessage(null);
                                    setStep("reset");
                                }}
                                className="underline text-emerald-700 hover:text-emerald-900 cursor-pointer"
                            >
                                Sudah punya kode OTP?
                            </button>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={handleResetPassword} className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-sans">
                            <div className="min-w-0">
                                <p className="font-semibold text-slate-800 truncate">{email}</p>
                                <p className="text-[11px] text-slate-500">
                                    Metode:{" "}
                                    <strong>
                                        {channel === "email"
                                            ? "Email"
                                            : telegramHint
                                            ? `Telegram (${telegramHint})`
                                            : "Telegram"}
                                    </strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => {
                                    setStep("request");
                                    setErrorMessage(null);
                                    setInfoMessage(null);
                                }}
                                className="shrink-0 text-[11px] font-semibold text-emerald-700 underline cursor-pointer"
                            >
                                Ganti
                            </button>
                        </div>

                        <div>
                            <div className="flex items-center justify-between">
                                <label className="block text-sm font-medium text-gray-700">
                                    Kode OTP (6 Digit)
                                </label>
                                <button
                                    type="button"
                                    disabled={submitting || cooldown > 0}
                                    onClick={() => handleRequestOtp()}
                                    className="text-[11px] font-sans font-semibold text-emerald-700 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                                >
                                    {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : "Kirim Ulang OTP"}
                                </button>
                            </div>
                            <input
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="000000"
                                required
                                disabled={submitting}
                                className="ar-input-text-green w-full text-center tracking-[0.4em] font-mono text-base font-bold"
                            />
                        </div>

                        <div className="relative">
                            <label className="block text-sm font-medium text-gray-700">
                                Password Baru
                            </label>
                            <input
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Minimal 8 karakter"
                                minLength={8}
                                required
                                disabled={submitting}
                                className="ar-input-text-green w-full pr-10"
                            />
                            <button
                                tabIndex={-1}
                                type="button"
                                className="absolute right-3 top-8"
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                <span className="material-symbols-outlined !text-[20px]">
                                    {showPassword ? "visibility_off" : "visibility"}
                                </span>
                            </button>
                        </div>

                        <div className="relative">
                            <label className="block text-sm font-medium text-gray-700">
                                Konfirmasi Password Baru
                            </label>
                            <input
                                type={showConfirmPassword ? "text" : "password"}
                                value={passwordConfirmation}
                                onChange={(e) => setPasswordConfirmation(e.target.value)}
                                placeholder="Ulangi password baru"
                                minLength={8}
                                required
                                disabled={submitting}
                                className="ar-input-text-green w-full pr-10"
                            />
                            <button
                                tabIndex={-1}
                                type="button"
                                className="absolute right-3 top-8"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            >
                                <span className="material-symbols-outlined !text-[20px]">
                                    {showConfirmPassword ? "visibility_off" : "visibility"}
                                </span>
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || otp.length !== 6 || password.length < 8}
                            className="ar-btn-green w-full mt-2"
                        >
                            {submitting ? "Memproses..." : "Simpan Password Baru"}
                        </button>

                        <div className="text-center text-xs font-sans pt-1">
                            <Link href="/login" className="underline text-gray-600 hover:text-emerald-700">
                                ← Kembali ke Login
                            </Link>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

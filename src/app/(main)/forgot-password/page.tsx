"use client";

import ForgotPasswordForm from "@/components/main/ForgotPasswordForm";
import ParticlesBackground from "@/components/simandalika/hero/ParticlesBackground";
import { Suspense, useState } from "react";

export default function ForgotPasswordPage() {
  const [particleColor] = useState("#10b981");

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ParticlesBackground particleColor={particleColor} />
      <ForgotPasswordForm />
    </Suspense>
  );
}

import { redirect } from "next/navigation";

/** Jadwal pengisian kini diatur di menu masing-masing (Survei MR, Usulan Manris, Usulan Risiko). */
export default function Redirect() {
  redirect("/simanris/usulan-risiko");
}

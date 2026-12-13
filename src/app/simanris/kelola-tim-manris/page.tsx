import { redirect } from "next/navigation";

/** Dipindah menjadi tab di Kelola User. */
export default function Redirect() {
  redirect("/simanris/kelola-user?tab=tim-manris");
}

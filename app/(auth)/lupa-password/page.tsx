import type { Metadata } from "next";
import { LupaPasswordForm } from "./lupa-form";

export const metadata: Metadata = {
  title: "Lupa Password",
  description: "Minta link untuk mengatur ulang password akun Manymoney.",
};

export default function LupaPasswordPage() {
  return <LupaPasswordForm />;
}

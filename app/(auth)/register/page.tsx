import type { Metadata } from "next";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun Manymoney gratis dan mulai atur keuanganmu.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}

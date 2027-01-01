"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { simpanProfil, ubahPassword } from "@/app/actions/profil";
import type { Profil } from "@/lib/tipe";
import { useRustSiap } from "@/lib/rust/use-rust";
import { EngineBadge } from "@/components/engine-badge";
import { Toast, useNotif } from "@/components/toast";
import { TombolKeluar } from "@/components/tombol-keluar";
import {
  IconAlert,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLogout,
  IconShield,
  IconSparkles,
  IconWallet,
} from "@/components/icons";

type Props = {
  profil: Profil;
  email: string;
  statistik: { transaksi: number; kategori: number; anggaran: number };
};

export function PengaturanKlien({ profil, email, statistik }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();
  const rustSiap = useRustSiap();

  const [nama, setNama] = useState(profil.nama);
  const [menyimpanNama, setMenyimpanNama] = useState(false);
  const [errorNama, setErrorNama] = useState("");

  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [menyimpanPassword, setMenyimpanPassword] = useState(false);
  const [errorPassword, setErrorPassword] = useState("");

  const inisial = (nama || email || "U").trim().charAt(0).toUpperCase();
  const namaBerubah = nama.trim() !== profil.nama && nama.trim().length > 0;

  async function simpanNama(e: React.FormEvent) {
    e.preventDefault();
    setErrorNama("");

    if (!nama.trim()) {
      setErrorNama("Nama wajib diisi.");
      return;
    }

    setMenyimpanNama(true);
    const hasil = await simpanProfil({ nama: nama.trim() });
    setMenyimpanNama(false);

    if (!hasil.ok) {
      setErrorNama(hasil.pesan);
      return;
    }
    tampilkan("sukses", hasil.pesan ?? "Profil disimpan.");
    router.refresh();
  }

  async function simpanPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorPassword("");

    if (password.length < 8) {
      setErrorPassword("Password baru minimal 8 karakter.");
      return;
    }
    if (password !== konfirmasi) {
      setErrorPassword("Konfirmasi password tidak sama.");
      return;
    }

    setMenyimpanPassword(true);
    const hasil = await ubahPassword({ password, konfirmasi });
    setMenyimpanPassword(false);

    if (!hasil.ok) {
      setErrorPassword(hasil.pesan);
      return;
    }

    setPassword("");
    setKonfirmasi("");
    setLihat(false);
    tampilkan("sukses", hasil.pesan ?? "Password berhasil diubah.");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola profil, keamanan akun, dan lihat informasi aplikasi.
        </p>
      </div>

      {/* Kartu profil */}
      <section className="kartu p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-lg font-extrabold text-white">
            {inisial}
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">Profil</h2>
            <p className="truncate text-xs text-slate-400">{email}</p>
          </div>
        </div>

        <form onSubmit={simpanNama} className="space-y-4" noValidate>
          {errorNama && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorNama}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profil-nama" className="label">
                Nama
              </label>
              <input
                id="profil-nama"
                type="text"
                className="input"
                value={nama}
                maxLength={80}
                onChange={(e) => setNama(e.target.value)}
                required
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Nama ini tampil di sapaan dashboard dan sidebar.
              </p>
            </div>
            <div>
              <label htmlFor="profil-email" className="label">
                Email
              </label>
              <input
                id="profil-email"
                type="email"
                className="input"
                value={email}
                disabled
                readOnly
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Email dipakai untuk masuk dan tidak bisa diubah dari sini.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={menyimpanNama || !namaBerubah}
              className="btn btn-primary"
            >
              {menyimpanNama ? "Menyimpan..." : "Simpan Profil"}
            </button>
          </div>
        </form>
      </section>

      {/* Kartu password */}
      <section className="kartu p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <IconShield className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Ubah Password</h2>
            <p className="text-xs text-slate-400">
              Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
            </p>
          </div>
        </div>

        <form onSubmit={simpanPassword} className="space-y-4" noValidate>
          {errorPassword && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorPassword}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pass-baru" className="label">
                Password Baru
              </label>
              <div className="relative">
                <input
                  id="pass-baru"
                  type={lihat ? "text" : "password"}
                  className="input pr-11"
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setLihat((v) => !v)}
                  aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  {lihat ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="pass-konfirmasi" className="label">
                Ulangi Password Baru
              </label>
              <input
                id="pass-konfirmasi"
                type={lihat ? "text" : "password"}
                className="input"
                autoComplete="new-password"
                placeholder="Ketik ulang password baru"
                value={konfirmasi}
                onChange={(e) => setKonfirmasi(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={menyimpanPassword || !password || !konfirmasi}
              className="btn btn-primary"
            >
              {menyimpanPassword ? "Menyimpan..." : "Ubah Password"}
            </button>
          </div>
        </form>
      </section>

      {/* Info aplikasi + keluar */}
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconSparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Tentang Aplikasi</h2>
              <p className="text-xs text-slate-400">Manymoney v0.1.0</p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Transaksi
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-slate-800">{statistik.transaksi}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Kategori
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-slate-800">{statistik.kategori}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Anggaran
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-slate-800">{statistik.anggaran}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-slate-100 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <EngineBadge engine={rustSiap ? "rust" : "js"} />
              <p className="text-xs text-slate-500">
                {rustSiap
                  ? "Mesin hitung Rust WebAssembly aktif di browser ini."
                  : "Menunggu WASM termuat — sementara memakai fallback JavaScript."}
              </p>
            </div>
            {rustSiap && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                <IconCheck className="h-3.5 w-3.5" /> Aktif
              </span>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            Data keuanganmu disimpan di Supabase dengan Row Level Security — hanya akun kamu yang
            bisa membaca dan mengubahnya. Dibangun dengan Next.js, TypeScript, Tailwind CSS,
            Supabase, Rust WebAssembly, dan Vercel.
          </p>
        </section>

        <section className="kartu flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <IconWallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Sesi Akun</h2>
              <p className="text-xs text-slate-400">Keluar dari perangkat ini</p>
            </div>
          </div>
          <p className="flex-1 text-sm leading-relaxed text-slate-500">
            Kalau kamu selesai memakai Manymoney di perangkat bersama atau publik, keluar dulu
            supaya akun dan datamu tetap aman.
          </p>
          <TombolKeluar
            denganLabel
            className="mt-5 w-full border border-slate-200 bg-white py-3 hover:border-rose-200"
          />
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <IconLogout className="h-3.5 w-3.5" /> Kamu akan diarahkan ke halaman masuk.
          </p>
        </section>
      </div>

      <Toast notif={notif} />
    </div>
  );
}

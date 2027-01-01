import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, LogoMark } from "@/components/logo";
import {
  IconArrowRight,
  IconCheck,
  IconPie,
  IconShield,
  IconSparkles,
  IconTarget,
  IconTransaksi,
  IconWallet,
} from "@/components/icons";
import { getAuthUser } from "@/lib/supabase/server";

const FITUR = [
  {
    ikon: IconTransaksi,
    judul: "Catat Pemasukan & Pengeluaran",
    deskripsi:
      "Tambah transaksi dalam hitungan detik. Pilih kategori, isi jumlah, selesai. Filter berdasarkan jenis, bulan, atau kata kunci.",
    warna: "bg-teal-50 text-teal-700",
  },
  {
    ikon: IconTarget,
    judul: "Anggaran Bulanan & Tahunan",
    deskripsi:
      "Tetapkan batas pengeluaran per kategori untuk tiap bulan atau setahun penuh. Lihat progresnya langsung, lengkap dengan peringatan saat mendekati batas.",
    warna: "bg-amber-50 text-amber-700",
  },
  {
    ikon: IconPie,
    judul: "Laporan Otomatis",
    deskripsi:
      "Ringkasan bulanan dan tahunan langsung jadi: arus kas, rincian per kategori, realisasi anggaran, sampai rata-rata pengeluaran harian.",
    warna: "bg-indigo-50 text-indigo-700",
  },
  {
    ikon: IconWallet,
    judul: "Ekspor CSV & Cetak PDF",
    deskripsi:
      "Simpan laporan sebagai CSV untuk Excel/Google Sheets, atau cetak jadi PDF rapi langsung dari browser.",
    warna: "bg-rose-50 text-rose-700",
  },
  {
    ikon: IconSparkles,
    judul: "Mesin Hitung Rust",
    deskripsi:
      "Perhitungan ringkasan dan laporan dijalankan oleh modul Rust WebAssembly di browser — cepat, presisi, dan tetap punya fallback JavaScript.",
    warna: "bg-emerald-50 text-emerald-700",
  },
  {
    ikon: IconShield,
    judul: "Data Aman Milikmu",
    deskripsi:
      "Login terlindungi Supabase Auth dan setiap baris data dikunci Row Level Security. Hanya kamu yang bisa melihat catatanmu.",
    warna: "bg-sky-50 text-sky-700",
  },
];

const LANGKAH = [
  {
    nomor: "01",
    judul: "Buat akun gratis",
    deskripsi: "Daftar pakai email dalam 30 detik. Kategori umum sudah disiapkan otomatis.",
  },
  {
    nomor: "02",
    judul: "Catat & atur anggaran",
    deskripsi: "Masukkan pemasukan, pengeluaran, lalu tentukan batas anggaran tiap kategori.",
  },
  {
    nomor: "03",
    judul: "Pantau laporan",
    deskripsi: "Buka dashboard atau laporan bulanan/tahunan kapan pun untuk melihat posisi keuanganmu.",
  },
];

const BULAN_MINI = [42, 55, 38, 64, 50, 72, 45, 60, 48, 68, 52, 76];

export default async function LandingPage() {
  const user = await getAuthUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-[#f6f8f8] text-slate-900">
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-900/5 bg-[#f6f8f8]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#fitur" className="transition hover:text-teal-700">Fitur</a>
            <a href="#cara-kerja" className="transition hover:text-teal-700">Cara Kerja</a>
            <a href="#teknologi" className="transition hover:text-teal-700">Teknologi</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost px-3 py-2">Masuk</Link>
            <Link href="/register" className="btn btn-primary px-4 py-2">Daftar Gratis</Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 top-0 h-96 w-96 rounded-full bg-teal-200/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 top-24 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
          <div className="animasi-muncul">
            <span className="chip border border-teal-600/15 bg-teal-50 text-teal-700">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
              Budgeting pribadi · gratis · tanpa ribet
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem]">
              Atur uangmu,
              <br />
              <span className="bg-gradient-to-r from-teal-600 to-emerald-500 bg-clip-text text-transparent">
                wujudkan targetmu.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Manymoney membantumu mencatat pemasukan dan pengeluaran, menyusun anggaran
              bulanan maupun tahunan, lalu menyajikannya dalam laporan keuangan yang mudah
              dipahami — semua di satu tempat.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/register" className="btn btn-primary px-6 py-3 text-base">
                Mulai Sekarang — Gratis
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn btn-outline px-6 py-3 text-base">
                Sudah punya akun? Masuk
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Tanpa kartu kredit", "Kategori siap pakai", "Bisa ekspor CSV"].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <IconCheck className="h-4 w-4 text-teal-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* MOCKUP DASHBOARD */}
          <div className="animasi-muncul relative mx-auto w-full max-w-md lg:max-w-none" style={{ animationDelay: "120ms" }}>
            <div className="kartu relative z-10 p-5 shadow-xl shadow-teal-900/10 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ringkasan Januari
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-800">Halo, Rina 👋</p>
                </div>
                <span className="chip bg-teal-50 text-teal-700">
                  <IconSparkles className="h-3 w-3" /> Rust WASM
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-semibold text-emerald-700">Pemasukan</p>
                  <p className="mt-1 text-[13px] font-extrabold text-emerald-800 sm:text-sm">Rp8.500.000</p>
                </div>
                <div className="rounded-xl bg-rose-50/70 p-3">
                  <p className="text-[11px] font-semibold text-rose-700">Pengeluaran</p>
                  <p className="mt-1 text-[13px] font-extrabold text-rose-800 sm:text-sm">Rp4.200.000</p>
                </div>
                <div className="rounded-xl bg-teal-50/80 p-3">
                  <p className="text-[11px] font-semibold text-teal-700">Sisa</p>
                  <p className="mt-1 text-[13px] font-extrabold text-teal-800 sm:text-sm">Rp4.300.000</p>
                </div>
              </div>

              <div className="mt-5 flex h-28 items-end gap-1.5 sm:gap-2">
                {BULAN_MINI.map((tinggi, i) => (
                  <div key={i} className="flex h-full flex-1 flex-col justify-end gap-1">
                    <div
                      className={`animasi-bar w-full rounded-t-md ${
                        i === 0 ? "bg-emerald-500" : "bg-teal-200"
                      }`}
                      style={{ height: `${tinggi}%`, animationDelay: `${i * 40}ms` }}
                    />
                    <span className="text-center text-[9px] font-medium text-slate-400">
                      {["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][i]}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">🍜 Makan &amp; Minum</span>
                    <span className="text-slate-500">Rp1.440.000 / Rp2.000.000</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 w-[72%] rounded-full bg-teal-500" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">🚌 Transportasi</span>
                    <span className="text-slate-500">Rp480.000 / Rp1.000.000</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 w-[48%] rounded-full bg-teal-500" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">🎮 Hiburan</span>
                    <span className="font-semibold text-rose-600">Rp330.000 / Rp300.000 · lebih</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 w-full rounded-full bg-rose-500" />
                  </div>
                </div>
              </div>
            </div>

            <div className="kartu absolute -right-3 -top-5 z-20 hidden items-center gap-2.5 px-3.5 py-2.5 shadow-lg shadow-slate-900/5 sm:flex">
              <LogoMark className="h-8 w-8 rounded-lg" />
              <div>
                <p className="text-[10px] font-medium text-slate-400">Anggaran terpakai</p>
                <p className="text-xs font-bold text-slate-800">68% · masih aman</p>
              </div>
            </div>
            <div className="kartu absolute -bottom-6 -left-2 z-20 hidden items-center gap-2.5 px-3.5 py-2.5 shadow-lg shadow-slate-900/5 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <IconPie className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[10px] font-medium text-slate-400">Laporan tahunan</p>
                <p className="text-xs font-bold text-slate-800">Siap diunduh CSV</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FITUR */}
      <section id="fitur" className="scroll-mt-20 border-t border-slate-900/5 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-teal-600">Fitur</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Semua yang kamu butuhkan untuk rapiin keuangan
            </h2>
            <p className="mt-3 text-slate-600">
              Fokus ke kebiasaan baik, bukan ribetnya pencatatan. Manymoney menyiapkan sisanya.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FITUR.map((f) => (
              <div key={f.judul} className="kartu p-6 transition hover:-translate-y-0.5 hover:shadow-md">
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.warna}`}>
                  <f.ikon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.judul}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.deskripsi}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CARA KERJA */}
      <section id="cara-kerja" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-teal-600">Cara Kerja</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Tiga langkah, keuangan lebih terkendali
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {LANGKAH.map((l) => (
              <div key={l.nomor} className="kartu relative overflow-hidden p-6">
                <span className="text-4xl font-extrabold tracking-tight text-teal-100">{l.nomor}</span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{l.judul}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{l.deskripsi}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TEKNOLOGI */}
      <section id="teknologi" className="scroll-mt-20 border-t border-slate-900/5 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Dibangun dengan teknologi modern
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {["Next.js 16", "TypeScript", "Tailwind CSS", "Supabase Auth & Postgres", "Rust → WebAssembly", "Vercel"].map((t) => (
              <span
                key={t}
                className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm font-semibold text-slate-600"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-16 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 px-6 py-14 text-center shadow-xl shadow-teal-900/20 sm:px-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-emerald-300/20 blur-2xl" />
          <h2 className="relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Siap bikin keuanganmu lebih tertata?
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-teal-50/90">
            Gratis, cepat, dan datamu tetap milikmu. Mulai catat transaksi pertamamu hari ini.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="btn bg-white px-6 py-3 text-base text-teal-700 shadow-lg shadow-teal-900/10 hover:bg-teal-50"
            >
              Daftar Gratis Sekarang
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="btn border border-white/30 px-6 py-3 text-base text-white hover:bg-white/10"
            >
              Masuk ke Akun
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-900/5 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
          <Logo />
          <p>© {new Date().getFullYear()} Manymoney. Dibuat untuk keuangan yang lebih sehat.</p>
        </div>
      </footer>
    </div>
  );
}

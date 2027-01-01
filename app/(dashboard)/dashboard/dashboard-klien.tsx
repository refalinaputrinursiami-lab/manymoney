"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type {
  Anggaran,
  Kategori,
  RencanaLiburan,
  TargetTabungan,
  Transaksi,
  WishlistItem,
} from "@/lib/tipe";
import type { RingkasanInput } from "@/lib/rust/tipe";
import { useRingkasan } from "@/lib/rust/use-hitung";
import {
  NAMA_BULAN,
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  persenFormat,
} from "@/lib/format";
import { GrafikBulanan } from "@/components/grafik-bulanan";
import { DonutKategori } from "@/components/donut-kategori";
import { EngineBadge } from "@/components/engine-badge";
import { TargetTabunganSection } from "@/components/target-tabungan";
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconCalendar,
  IconHeart,
  IconPlane,
  IconPlus,
  IconTarget,
  IconWallet,
} from "@/components/icons";

type Props = {
  nama: string;
  sapaan: string;
  tahun: number;
  bulan: number;
  tahunIni: number;
  kategori: Kategori[];
  transaksi: Transaksi[];
  anggaran: Anggaran[];
  terbaru: Transaksi[];
  wishlist: WishlistItem[];
  liburan: RencanaLiburan[];
  target: TargetTabungan[];
};

const LABEL_STATUS_WISHLIST: Record<WishlistItem["status"], string> = {
  wishlist: "Wishlist",
  menabung: "Menabung",
  siap_dibeli: "Siap dibeli",
  sudah_dibeli: "Sudah dibeli",
};

const CHIP_STATUS_WISHLIST: Record<WishlistItem["status"], string> = {
  wishlist: "bg-slate-100 text-slate-600",
  menabung: "bg-sky-50 text-sky-700",
  siap_dibeli: "bg-amber-50 text-amber-700",
  sudah_dibeli: "bg-emerald-50 text-emerald-700",
};

const LABEL_STATUS_LIBURAN: Record<RencanaLiburan["status"], string> = {
  rencana: "Rencana",
  menabung: "Menabung",
  siap: "Siap berangkat",
  selesai: "Selesai",
};

const CHIP_STATUS_LIBURAN: Record<RencanaLiburan["status"], string> = {
  rencana: "bg-slate-100 text-slate-600",
  menabung: "bg-sky-50 text-sky-700",
  siap: "bg-amber-50 text-amber-700",
  selesai: "bg-emerald-50 text-emerald-700",
};

function kelasStatus(persen: number): { bar: string; chip: string; label: string } {
  if (persen > 100) {
    return {
      bar: "bg-rose-500",
      chip: "bg-rose-50 text-rose-700",
      label: "Lebih",
    };
  }
  if (persen >= 80) {
    return {
      bar: "bg-amber-500",
      chip: "bg-amber-50 text-amber-700",
      label: "Hampir penuh",
    };
  }
  return {
    bar: "bg-teal-500",
    chip: "bg-teal-50 text-teal-700",
    label: "Aman",
  };
}

export function DashboardKlien({
  nama,
  sapaan,
  tahun,
  bulan,
  tahunIni,
  kategori,
  transaksi,
  anggaran,
  terbaru,
  wishlist,
  liburan,
  target,
}: Props) {
  const router = useRouter();

  const petaKategori = useMemo(() => {
    const map = new Map<string, Kategori>();
    for (const k of kategori) map.set(k.id, k);
    return map;
  }, [kategori]);

  const inputRingkasan = useMemo<RingkasanInput>(
    () => ({
      tahun,
      bulan,
      transaksi: transaksi.map((t) => ({
        tanggal: t.tanggal,
        jenis: t.jenis,
        jumlah: t.jumlah,
        kategori_id: t.category_id,
      })),
      anggaran: anggaran.map((a) => ({
        kategori_id: a.category_id,
        periode: a.periode,
        tanggal_mulai: a.tanggal_mulai,
        jumlah: a.jumlah,
      })),
    }),
    [tahun, bulan, transaksi, anggaran]
  );

  const { data, engine } = useRingkasan(inputRingkasan);

  const daftarTahun = useMemo(() => {
    const set = new Set<number>();
    for (let t = tahunIni - 4; t <= tahunIni + 2; t++) set.add(t);
    set.add(tahun);
    return [...set].sort((a, b) => b - a);
  }, [tahunIni, tahun]);

  const donut = data.per_kategori
    .filter((k) => k.jenis === "pengeluaran")
    .map((k) => {
      const kat = petaKategori.get(k.kategori_id);
      return {
        label: kat?.nama ?? "Tanpa kategori",
        nilai: k.total,
        warna: kat?.warna ?? "#64748b",
        ikon: kat?.ikon ?? "📦",
      };
    });

  const anggaranTampil = [...data.anggaran].sort((a, b) => b.persen - a.persen).slice(0, 5);
  const totalAnggaran = data.anggaran.reduce((s, a) => s + a.anggaran, 0);
  const totalTerpakaiAnggaran = data.anggaran.reduce((s, a) => s + a.terpakai, 0);
  const persenTotalAnggaran =
    totalAnggaran > 0 ? (totalTerpakaiAnggaran / totalAnggaran) * 100 : 0;

  const tanggalTerbaru = (t: Transaksi) => {
    const kat = petaKategori.get(t.category_id);
    return (
      <li
        key={t.id}
        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
          style={{ backgroundColor: `${kat?.warna ?? "#64748b"}1a` }}
        >
          {kat?.ikon ?? "📦"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-800">
            {kat?.nama ?? "Tanpa kategori"}
          </p>
          <p className="truncate text-xs text-slate-400">
            {formatTanggal(t.tanggal)}
            {t.catatan ? ` · ${t.catatan}` : ""}
          </p>
        </div>
        <span
          className={`shrink-0 text-sm font-bold tabular-nums ${
            t.jenis === "pemasukan" ? "text-emerald-600" : "text-rose-600"
          }`}
        >
          {t.jenis === "pemasukan" ? "+" : "−"}
          {formatRupiah(t.jumlah)}
        </span>
      </li>
    );
  };

  const gantiPeriode = (t: number, b: number) => {
    router.push(`/dashboard?tahun=${t}&bulan=${b}`);
  };

  const wishlistAktif = wishlist.filter((w) => w.status !== "sudah_dibeli");
  const totalEstimasiWishlist = wishlistAktif.reduce((s, w) => s + w.estimasi_harga, 0);
  const totalDanaWishlist = wishlistAktif.reduce((s, w) => s + w.dana_terkumpul, 0);

  const liburanAktif = liburan.filter((l) => l.status !== "selesai");
  const totalEstimasiLiburan = liburanAktif.reduce((s, l) => s + l.estimasi_biaya, 0);
  const totalDanaLiburan = liburanAktif.reduce((s, l) => s + l.dana_terkumpul, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{sapaan},</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {nama} 👋
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <EngineBadge engine={engine} />
            <span className="text-xs text-slate-400">Ringkasan {formatBulanTahun(tahun, bulan)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="pilih-bulan">
            Bulan
          </label>
          <select
            id="pilih-bulan"
            className="input w-auto py-2 pr-8 text-sm font-semibold"
            value={bulan}
            onChange={(e) => gantiPeriode(tahun, Number(e.target.value))}
          >
            {NAMA_BULAN.map((n, i) => (
              <option key={n} value={i + 1}>
                {n}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="pilih-tahun">
            Tahun
          </label>
          <select
            id="pilih-tahun"
            className="input w-auto py-2 pr-8 text-sm font-semibold"
            value={tahun}
            onChange={(e) => gantiPeriode(Number(e.target.value), bulan)}
          >
            {daftarTahun.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <Link href="/transaksi?tambah=1" className="btn btn-primary py-2">
            <IconPlus className="h-4 w-4" />
            Transaksi
          </Link>
        </div>
      </div>

      {/* Kartu ringkasan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="kartu relative overflow-hidden p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pemasukan
              </p>
              <p className="mt-1.5 text-[22px] font-extrabold tracking-tight text-emerald-600 sm:text-2xl">
                {formatRupiah(data.total_pemasukan)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <IconArrowDownLeft className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">{formatBulanTahun(tahun, bulan)}</p>
        </div>

        <div className="kartu relative overflow-hidden p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pengeluaran
              </p>
              <p className="mt-1.5 text-[22px] font-extrabold tracking-tight text-rose-600 sm:text-2xl">
                {formatRupiah(data.total_pengeluaran)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <IconArrowUpRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">{formatBulanTahun(tahun, bulan)}</p>
        </div>

        <div className="kartu relative overflow-hidden p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {data.selisih >= 0 ? "Sisa / Selisih" : "Defisit"}
              </p>
              <p
                className={`mt-1.5 text-[22px] font-extrabold tracking-tight sm:text-2xl ${
                  data.selisih >= 0 ? "text-teal-700" : "text-rose-600"
                }`}
              >
                {data.selisih < 0 ? "−" : ""}
                {formatRupiah(Math.abs(data.selisih))}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconWallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {data.total_pemasukan > 0
              ? `Rasio tabungan ${persenFormat((data.selisih / data.total_pemasukan) * 100)}`
              : "Belum ada pemasukan bulan ini"}
          </p>
        </div>
      </div>

      {/* Grafik + donut */}
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Arus Kas {tahun}</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Pemasukan vs pengeluaran tiap bulan
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Pemasukan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Pengeluaran
              </span>
            </div>
          </div>
          <GrafikBulanan data={data.per_bulan} bulanAktif={bulan} />
        </section>

        <section className="kartu p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Pengeluaran per Kategori</h2>
            <p className="mt-0.5 text-xs text-slate-400">{formatBulanTahun(tahun, bulan)}</p>
          </div>
          <DonutKategori items={donut} judulTotal="Total keluar" />
        </section>
      </div>

      {/* Anggaran + transaksi terbaru */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggaran Bulan Ini</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {data.anggaran.length > 0
                  ? `${formatRupiah(totalTerpakaiAnggaran)} dari ${formatRupiah(totalAnggaran)} terpakai`
                  : formatBulanTahun(tahun, bulan)}
              </p>
            </div>
            <Link
              href="/anggaran"
              className="flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
            >
              Kelola <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.anggaran.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <IconTarget className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Belum ada anggaran bulan ini
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Tetapkan batas pengeluaran per kategori supaya pengeluaranmu lebih terkendali.
              </p>
              <Link href="/anggaran?tambah=1" className="btn btn-soft mt-4 py-2 text-xs">
                <IconPlus className="h-3.5 w-3.5" />
                Buat anggaran
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {totalAnggaran > 0 && (
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Total anggaran</span>
                    <span className="font-bold text-slate-700">
                      {persenFormat(persenTotalAnggaran)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        kelasStatus(persenTotalAnggaran).bar
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, persenTotalAnggaran))}%` }}
                    />
                  </div>
                </div>
              )}

              <ul className="space-y-4">
                {anggaranTampil.map((a) => {
                  const kat = petaKategori.get(a.kategori_id);
                  const status = kelasStatus(a.persen);
                  return (
                    <li key={a.kategori_id}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-700">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm"
                            style={{ backgroundColor: `${kat?.warna ?? "#64748b"}1a` }}
                          >
                            {kat?.ikon ?? "📦"}
                          </span>
                          <span className="truncate">{kat?.nama ?? "Tanpa kategori"}</span>
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-slate-500">
                          {formatRupiah(a.terpakai)} / {formatRupiah(a.anggaran)}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                          <div
                            className={`h-1.5 rounded-full ${status.bar}`}
                            style={{ width: `${Math.min(100, Math.max(0, a.persen))}%` }}
                          />
                        </div>
                        <span className={`chip shrink-0 py-0.5 text-[10px] ${status.chip}`}>
                          {a.persen > 100
                            ? `Lebih ${formatRupiah(Math.abs(a.sisa))}`
                            : `Sisa ${formatRupiah(a.sisa)}`}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
              <p className="mt-0.5 text-xs text-slate-400">5 catatan terakhir</p>
            </div>
            <Link
              href="/transaksi"
              className="flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
            >
              Semua <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {terbaru.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <IconWallet className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada transaksi</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Mulai catat pemasukan atau pengeluaran pertamamu sekarang.
              </p>
              <Link href="/transaksi?tambah=1" className="btn btn-primary mt-4 py-2 text-xs">
                <IconPlus className="h-3.5 w-3.5" />
                Catat transaksi
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">{terbaru.map(tanggalTerbaru)}</ul>
          )}
        </section>
      </div>

      {/* Wishlist barang + rencana liburan (terpisah dari anggaran kategori) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                <IconHeart className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Wishlist Barang</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {wishlistAktif.length > 0
                    ? `${wishlistAktif.length} barang · ${formatRupiah(totalDanaWishlist)} dari ${formatRupiah(totalEstimasiWishlist)}`
                    : "Belum ada barang impian"}
                </p>
              </div>
            </div>
            <Link
              href="/wishlist?tab=barang"
              className="flex shrink-0 items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
            >
              Kelola <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {wishlistAktif.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <IconHeart className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Belum ada barang di wishlist
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Catat laptop, handphone, kamera, sepatu, tas, atau barang impian lain beserta
                target dan dana terkumpulnya.
              </p>
              <Link
                href="/wishlist?tab=barang"
                className="btn btn-soft mt-4 py-2 text-xs"
              >
                <IconPlus className="h-3.5 w-3.5" />
                Tambah wishlist
              </Link>
            </div>
          ) : (
            <div>
              {totalEstimasiWishlist > 0 && (
                <div className="mb-4 rounded-xl bg-slate-50 px-3.5 py-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Total dana terkumpul</span>
                    <span className="font-bold tabular-nums text-slate-700">
                      {persenFormat((totalDanaWishlist / totalEstimasiWishlist) * 100)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-200/70">
                    <div
                      className="h-2 rounded-full bg-teal-500 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, (totalDanaWishlist / totalEstimasiWishlist) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              <ul className="space-y-3.5">
                {wishlistAktif.slice(0, 6).map((w) => {
                  const persen = w.estimasi_harga > 0 ? (w.dana_terkumpul / w.estimasi_harga) * 100 : 0;
                  const tercapai = w.dana_terkumpul >= w.estimasi_harga;
                  return (
                    <li key={w.id} className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-300">
                        {w.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={w.foto_url}
                            alt={`Foto ${w.nama}`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <IconHeart className="h-5 w-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {w.nama}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`chip py-0.5 text-[10px] ${CHIP_STATUS_WISHLIST[w.status]}`}
                              >
                                {LABEL_STATUS_WISHLIST[w.status]}
                              </span>
                              {w.target_tanggal && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                                  <IconCalendar className="h-3 w-3" />
                                  {formatTanggal(w.target_tanggal)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-bold tabular-nums text-slate-800">
                              {formatRupiah(w.dana_terkumpul)}
                            </p>
                            <p className="text-[10px] tabular-nums text-slate-400">
                              / {formatRupiah(w.estimasi_harga)}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              tercapai ? "bg-emerald-500" : "bg-teal-500"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, persen))}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {wishlistAktif.length > 6 && (
                <Link
                  href="/wishlist?tab=barang"
                  className="mt-4 inline-flex text-xs font-bold text-teal-700 hover:underline"
                >
                  +{wishlistAktif.length - 6} barang lainnya
                </Link>
              )}
            </div>
          )}
        </section>

        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <IconPlane className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Rencana Liburan</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {liburanAktif.length > 0
                    ? `${liburanAktif.length} rencana · ${formatRupiah(totalDanaLiburan)} dari ${formatRupiah(totalEstimasiLiburan)}`
                    : "Belum ada rencana liburan"}
                </p>
              </div>
            </div>
            <Link
              href="/wishlist?tab=liburan"
              className="flex shrink-0 items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
            >
              Kelola <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {liburanAktif.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <IconPlane className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Belum ada rencana liburan
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Rencanakan liburanmu, atur estimasi biayanya, dan pantau dana yang sudah
                terkumpul.
              </p>
              <Link
                href="/wishlist?tab=liburan"
                className="btn btn-soft mt-4 py-2 text-xs"
              >
                <IconPlus className="h-3.5 w-3.5" />
                Buat rencana liburan
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {liburanAktif.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-sky-50/70 px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700/70">
                      Estimasi Biaya
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900">
                      {formatRupiah(totalEstimasiLiburan)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50/70 px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700/70">
                      Dana Terkumpul
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-teal-700">
                      {formatRupiah(totalDanaLiburan)}
                    </p>
                  </div>
                </div>
              )}
              <ul className="space-y-4">
                {liburanAktif.slice(0, 5).map((l) => {
                  const persen = l.estimasi_biaya > 0 ? (l.dana_terkumpul / l.estimasi_biaya) * 100 : 0;
                  const tercapai = l.dana_terkumpul >= l.estimasi_biaya;
                  return (
                    <li key={l.id}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {l.nama}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {l.destinasi && (
                              <span className="truncate text-[11px] text-slate-400">
                                {l.destinasi}
                              </span>
                            )}
                            <span
                              className={`chip py-0.5 text-[10px] ${CHIP_STATUS_LIBURAN[l.status]}`}
                            >
                              {LABEL_STATUS_LIBURAN[l.status]}
                            </span>
                            {l.target_tanggal && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                                <IconCalendar className="h-3 w-3" />
                                {formatTanggal(l.target_tanggal)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-bold tabular-nums text-slate-800">
                            {formatRupiah(l.dana_terkumpul)}
                          </p>
                          <p className="text-[10px] tabular-nums text-slate-400">
                            / {formatRupiah(l.estimasi_biaya)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              tercapai ? "bg-emerald-500" : "bg-sky-500"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, persen))}%` }}
                          />
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-semibold tabular-nums ${
                            tercapai ? "text-emerald-600" : "text-slate-500"
                          }`}
                        >
                          {tercapai ? "Cukup" : persenFormat(persen)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {liburanAktif.length > 5 && (
                <Link
                  href="/wishlist?tab=liburan"
                  className="inline-flex text-xs font-bold text-teal-700 hover:underline"
                >
                  +{liburanAktif.length - 5} rencana lainnya
                </Link>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Target tabungan dengan garis finish yang bisa diedit */}
      <TargetTabunganSection goals={target} tautanKelola />
    </div>
  );
}

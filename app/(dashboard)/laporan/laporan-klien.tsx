"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { Anggaran, Kategori, Transaksi } from "@/lib/tipe";
import type {
  BulanTotal,
  KategoriTotal,
  LaporanTahunanInput,
  RingkasanInput,
} from "@/lib/rust/tipe";
import { useLaporanTahunan, useRingkasan } from "@/lib/rust/use-hitung";
import {
  NAMA_BULAN,
  formatBulanTahun,
  formatRupiah,
  formatRupiahRingkas,
  persenFormat,
  selCsv,
  tanggalHariIniWIB,
  tanggalMulaiPeriode,
  unduhFile,
} from "@/lib/format";
import { GrafikBulanan } from "@/components/grafik-bulanan";
import { DonutKategori } from "@/components/donut-kategori";
import { EngineBadge } from "@/components/engine-badge";
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconDownload,
  IconPie,
  IconPrinter,
  IconTarget,
  IconWallet,
} from "@/components/icons";

type Props = {
  kategori: Kategori[];
  transaksi: Transaksi[];
  anggaran: Anggaran[];
  tahun: number;
  bulan: number;
  mode: "bulanan" | "tahunan";
  tahunIni: number;
};

type DataAktif = {
  total_pemasukan: number;
  total_pengeluaran: number;
  selisih: number;
  per_bulan: BulanTotal[];
  per_kategori: KategoriTotal[];
  rataPengeluaran?: number;
};

type Realisasi = {
  kategori_id: string;
  anggaran: number;
  terpakai: number;
  persen: number;
};

function kelasBar(persen: number): string {
  if (persen > 100) return "bg-rose-500";
  if (persen >= 80) return "bg-amber-500";
  return "bg-teal-500";
}

export function LaporanKlien({
  kategori,
  transaksi,
  anggaran,
  tahun,
  bulan,
  mode,
  tahunIni,
}: Props) {
  const router = useRouter();

  const petaKategori = useMemo(() => {
    const map = new Map<string, Kategori>();
    for (const k of kategori) map.set(k.id, k);
    return map;
  }, [kategori]);

  const infoKategori = useCallback(
    (id: string) => {
      const k = petaKategori.get(id);
      return {
        nama: k?.nama ?? "Tanpa kategori",
        ikon: k?.ikon ?? "📦",
        warna: k?.warna ?? "#64748b",
      };
    },
    [petaKategori]
  );

  const transaksiHitung = useMemo(
    () =>
      transaksi.map((t) => ({
        tanggal: t.tanggal,
        jenis: t.jenis,
        jumlah: t.jumlah,
        kategori_id: t.category_id,
      })),
    [transaksi]
  );

  const inputRingkasan = useMemo<RingkasanInput>(
    () => ({
      tahun,
      bulan,
      transaksi: transaksiHitung,
      anggaran: anggaran.map((a) => ({
        kategori_id: a.category_id,
        periode: a.periode,
        tanggal_mulai: a.tanggal_mulai,
        jumlah: a.jumlah,
      })),
    }),
    [tahun, bulan, transaksiHitung, anggaran]
  );
  const { data: ringkasan, engine: engineBulanan } = useRingkasan(inputRingkasan);

  const inputLaporan = useMemo<LaporanTahunanInput>(
    () => ({ tahun, transaksi: transaksiHitung }),
    [tahun, transaksiHitung]
  );
  const { data: laporan, engine: engineTahunan } = useLaporanTahunan(inputLaporan);

  const engine = mode === "bulanan" ? engineBulanan : engineTahunan;

  const aktif: DataAktif =
    mode === "bulanan"
      ? {
          total_pemasukan: ringkasan.total_pemasukan,
          total_pengeluaran: ringkasan.total_pengeluaran,
          selisih: ringkasan.selisih,
          per_bulan: ringkasan.per_bulan,
          per_kategori: ringkasan.per_kategori,
        }
      : {
          total_pemasukan: laporan.total_pemasukan,
          total_pengeluaran: laporan.total_pengeluaran,
          selisih: laporan.selisih,
          per_bulan: laporan.per_bulan,
          per_kategori: laporan.per_kategori,
          rataPengeluaran: laporan.rata_pengeluaran_bulanan,
        };

  const rincianKategori = useMemo(
    () =>
      aktif.per_kategori.map((k) => {
        const info = infoKategori(k.kategori_id);
        const dasar = k.jenis === "pemasukan" ? aktif.total_pemasukan : aktif.total_pengeluaran;
        return {
          ...k,
          nama: info.nama,
          ikon: info.ikon,
          warna: info.warna,
          porsi: dasar > 0 ? (k.total / dasar) * 100 : 0,
        };
      }),
    [aktif.per_kategori, aktif.total_pemasukan, aktif.total_pengeluaran, infoKategori]
  );

  const donut = useMemo(
    () =>
      aktif.per_kategori
        .filter((k) => k.jenis === "pengeluaran")
        .map((k) => {
          const info = infoKategori(k.kategori_id);
          return { label: info.nama, nilai: k.total, warna: info.warna, ikon: info.ikon };
        }),
    [aktif.per_kategori, infoKategori]
  );

  const realisasi: Realisasi[] = useMemo(() => {
    if (mode === "bulanan") {
      return ringkasan.anggaran
        .map((a) => ({
          kategori_id: a.kategori_id,
          anggaran: a.anggaran,
          terpakai: a.terpakai,
          persen: a.persen,
        }))
        .sort((a, b) => b.persen - a.persen);
    }
    const mulai = tanggalMulaiPeriode("tahunan", tahun, 1);
    const petaPakai = new Map<string, number>();
    for (const k of laporan.per_kategori) {
      if (k.jenis === "pengeluaran") petaPakai.set(k.kategori_id, k.total);
    }
    return anggaran
      .filter((a) => a.periode === "tahunan" && a.tanggal_mulai === mulai)
      .map((a) => {
        const terpakai = petaPakai.get(a.category_id) ?? 0;
        return {
          kategori_id: a.category_id,
          anggaran: a.jumlah,
          terpakai,
          persen: a.jumlah > 0 ? (terpakai / a.jumlah) * 100 : 0,
        };
      })
      .sort((a, b) => b.persen - a.persen);
  }, [mode, ringkasan.anggaran, laporan.per_kategori, anggaran, tahun]);

  const daftarTahun = useMemo(() => {
    const set = new Set<number>();
    for (let t = tahunIni - 4; t <= tahunIni + 2; t++) set.add(t);
    set.add(tahun);
    return [...set].sort((a, b) => b - a);
  }, [tahunIni, tahun]);

  function pindah(next: { mode?: "bulanan" | "tahunan"; tahun?: number; bulan?: number }) {
    const m = next.mode ?? mode;
    const t = next.tahun ?? tahun;
    const b = next.bulan ?? bulan;
    router.push(`/laporan?mode=${m}&tahun=${t}&bulan=${b}`);
  }

  const judulPeriode =
    mode === "bulanan" ? formatBulanTahun(tahun, bulan) : `Tahun ${tahun}`;

  function buatCsv(): string {
    const baris: string[] = [];
    baris.push(
      selCsv(
        mode === "bulanan"
          ? `Laporan Keuangan Bulanan - ${formatBulanTahun(tahun, bulan)}`
          : `Laporan Keuangan Tahunan - ${tahun}`
      )
    );
    baris.push("");
    baris.push(["Ringkasan", "Nilai"].map(selCsv).join(","));
    baris.push(["Total Pemasukan", Math.round(aktif.total_pemasukan)].join(","));
    baris.push(["Total Pengeluaran", Math.round(aktif.total_pengeluaran)].join(","));
    baris.push(["Selisih", Math.round(aktif.selisih)].join(","));
    if (mode === "tahunan" && aktif.rataPengeluaran !== undefined) {
      baris.push(["Rata-rata Pengeluaran Bulanan", Math.round(aktif.rataPengeluaran)].join(","));
    }
    baris.push("");
    baris.push(["Kategori", "Jenis", "Total"].map(selCsv).join(","));
    for (const k of rincianKategori) {
      baris.push(
        [k.nama, k.jenis === "pemasukan" ? "Pemasukan" : "Pengeluaran", Math.round(k.total)]
          .map(selCsv)
          .join(",")
      );
    }
    baris.push("");
    baris.push(["Bulan", "Pemasukan", "Pengeluaran", "Selisih"].map(selCsv).join(","));
    for (const b of aktif.per_bulan) {
      baris.push(
        [
          NAMA_BULAN[b.bulan - 1],
          Math.round(b.pemasukan),
          Math.round(b.pengeluaran),
          Math.round(b.selisih),
        ]
          .map(selCsv)
          .join(",")
      );
    }
    baris.push(
      [
        "Total",
        Math.round(aktif.total_pemasukan),
        Math.round(aktif.total_pengeluaran),
        Math.round(aktif.selisih),
      ]
        .map(selCsv)
        .join(",")
    );
    if (realisasi.length > 0) {
      baris.push("");
      baris.push(["Kategori", "Anggaran", "Terpakai", "Sisa", "Persen"].map(selCsv).join(","));
      for (const r of realisasi) {
        baris.push(
          [
            infoKategori(r.kategori_id).nama,
            Math.round(r.anggaran),
            Math.round(r.terpakai),
            Math.round(r.anggaran - r.terpakai),
            `${Math.round(r.persen * 100) / 100}%`,
          ]
            .map(selCsv)
            .join(",")
        );
      }
    }
    return baris.join("\r\n");
  }

  function unduhCsv() {
    const nama =
      mode === "bulanan"
        ? `laporan-bulanan-${tahun}-${String(bulan).padStart(2, "0")}.csv`
        : `laporan-tahunan-${tahun}.csv`;
    unduhFile(nama, buatCsv());
  }

  const totalAnggaranRealisasi = realisasi.reduce((s, r) => s + r.anggaran, 0);
  const totalTerpakaiRealisasi = realisasi.reduce((s, r) => s + r.terpakai, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Laporan Keuangan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan {judulPeriode} — rapi, otomatis, siap dicetak atau diekspor.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <EngineBadge engine={engine} />
            <span className="text-xs text-slate-400 sm:hidden">Manymoney</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 tanpa-cetak">
          <button type="button" onClick={() => window.print()} className="btn btn-outline py-2">
            <IconPrinter className="h-4 w-4" />
            Cetak / PDF
          </button>
          <button type="button" onClick={unduhCsv} className="btn btn-primary py-2">
            <IconDownload className="h-4 w-4" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* Kontrol periode */}
      <div className="kartu p-4 tanpa-cetak sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[auto_1fr_1fr] sm:items-end">
          <div>
            <span className="label">Jenis laporan</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(["bulanan", "tahunan"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => pindah({ mode: m })}
                  aria-pressed={mode === m}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    mode === m
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {m === "bulanan" ? "Bulanan" : "Tahunan"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="lap-bulan" className="label">
              Bulan
            </label>
            <select
              id="lap-bulan"
              className="input py-2"
              value={bulan}
              disabled={mode === "tahunan"}
              onChange={(e) => pindah({ bulan: Number(e.target.value) })}
            >
              {NAMA_BULAN.map((n, i) => (
                <option key={n} value={i + 1}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lap-tahun" className="label">
              Tahun
            </label>
            <select
              id="lap-tahun"
              className="input py-2"
              value={tahun}
              onChange={(e) => pindah({ tahun: Number(e.target.value) })}
            >
              {daftarTahun.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Kop untuk cetak */}
      <div className="hidden items-center justify-between border-b border-slate-200 pb-3 print:flex">
        <div>
          <p className="text-lg font-extrabold text-slate-900">Manymoney</p>
          <p className="text-xs text-slate-500">Laporan Keuangan {judulPeriode}</p>
        </div>
        <p className="text-xs text-slate-400">Dicetak {tanggalHariIniWIB()}</p>
      </div>

      {/* Kartu ringkasan */}
      <div
        className={`grid gap-4 sm:grid-cols-2 ${
          mode === "tahunan" ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        <div className="kartu p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Pemasukan
              </p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-emerald-600 sm:text-2xl">
                {formatRupiah(aktif.total_pemasukan)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <IconArrowDownLeft className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">{judulPeriode}</p>
        </div>

        <div className="kartu p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Pengeluaran
              </p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-rose-600 sm:text-2xl">
                {formatRupiah(aktif.total_pengeluaran)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <IconArrowUpRight className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">{judulPeriode}</p>
        </div>

        <div className="kartu p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {aktif.selisih >= 0 ? "Selisih / Sisa" : "Defisit"}
              </p>
              <p
                className={`mt-1.5 text-xl font-extrabold tabular-nums sm:text-2xl ${
                  aktif.selisih >= 0 ? "text-teal-700" : "text-rose-600"
                }`}
              >
                {aktif.selisih < 0 ? "−" : ""}
                {formatRupiah(Math.abs(aktif.selisih))}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconWallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {aktif.total_pemasukan > 0
              ? `Rasio tabungan ${persenFormat((aktif.selisih / aktif.total_pemasukan) * 100)}`
              : "Belum ada pemasukan di periode ini"}
          </p>
        </div>

        {mode === "tahunan" && (
          <div className="kartu p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Rata-rata Pengeluaran
                </p>
                <p className="mt-1.5 text-xl font-extrabold tabular-nums text-slate-800 sm:text-2xl">
                  {formatRupiah(aktif.rataPengeluaran ?? 0)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <IconPie className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">Per bulan sepanjang {tahun}</p>
          </div>
        )}
      </div>

      {/* Grafik arus kas */}
      <section className="kartu p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Arus Kas {tahun}</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {mode === "bulanan"
                ? `${formatBulanTahun(tahun, bulan)} disorot · pemasukan vs pengeluaran tiap bulan`
                : "Pemasukan vs pengeluaran tiap bulan sepanjang tahun"}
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
        <GrafikBulanan
          data={aktif.per_bulan}
          bulanAktif={mode === "bulanan" ? bulan : undefined}
        />
      </section>

      {/* Donut + tabel kategori */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Proporsi Pengeluaran</h2>
            <p className="mt-0.5 text-xs text-slate-400">Berdasarkan kategori · {judulPeriode}</p>
          </div>
          <DonutKategori items={donut} judulTotal="Total keluar" />
        </section>

        <section className="kartu overflow-hidden">
          <div className="p-5 pb-3 sm:p-6 sm:pb-3">
            <h2 className="text-base font-bold text-slate-900">Rincian per Kategori</h2>
            <p className="mt-0.5 text-xs text-slate-400">Diurutkan dari nominal terbesar</p>
          </div>

          {rincianKategori.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-slate-400 sm:px-6">
              Belum ada transaksi pada periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-5 py-2.5 sm:px-6">Kategori</th>
                    <th className="px-3 py-2.5">Jenis</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="hidden px-3 py-2.5 sm:table-cell">Porsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rincianKategori.map((k) => (
                    <tr key={`${k.kategori_id}-${k.jenis}`} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 sm:px-6">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm"
                            style={{ backgroundColor: `${k.warna}1a` }}
                          >
                            {k.ikon}
                          </span>
                          <span className="font-semibold text-slate-800">{k.nama}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`chip py-0.5 text-[10px] ${
                            k.jenis === "pemasukan"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {k.jenis === "pemasukan" ? "Masuk" : "Keluar"}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums ${
                          k.jenis === "pemasukan" ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatRupiah(k.total)}
                      </td>
                      <td className="hidden w-28 px-3 py-3 sm:table-cell">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-14 rounded-full bg-slate-100">
                            <div
                              className="h-1.5 rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, k.porsi))}%`,
                                backgroundColor: k.warna,
                              }}
                            />
                          </div>
                          <span className="text-[11px] font-medium tabular-nums text-slate-400">
                            {persenFormat(k.porsi)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Rincian bulanan + realisasi anggaran */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="kartu overflow-hidden">
          <div className="p-5 pb-3 sm:p-6 sm:pb-3">
            <h2 className="text-base font-bold text-slate-900">Rincian Bulanan {tahun}</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Pemasukan, pengeluaran, dan selisih tiap bulan
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50/60 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-2.5 sm:px-6">Bulan</th>
                  <th className="px-3 py-2.5 text-right">Pemasukan</th>
                  <th className="px-3 py-2.5 text-right">Pengeluaran</th>
                  <th className="px-5 py-2.5 text-right sm:px-6">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aktif.per_bulan.map((b) => {
                  const disorot = mode === "bulanan" && b.bulan === bulan;
                  return (
                    <tr
                      key={b.bulan}
                      className={disorot ? "bg-teal-50/60" : "hover:bg-slate-50/60"}
                    >
                      <td className="whitespace-nowrap px-5 py-2.5 font-semibold text-slate-700 sm:px-6">
                        {NAMA_BULAN[b.bulan - 1]}
                        {disorot && (
                          <span className="ml-2 hidden rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700 sm:inline">
                            dipilih
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-emerald-600">
                        {b.pemasukan > 0 ? formatRupiah(b.pemasukan) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-rose-600">
                        {b.pengeluaran > 0 ? formatRupiah(b.pengeluaran) : "—"}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-2.5 text-right font-semibold tabular-nums sm:px-6 ${
                          b.selisih < 0
                            ? "text-rose-600"
                            : b.selisih > 0
                              ? "text-teal-700"
                              : "text-slate-400"
                        }`}
                      >
                        {b.selisih < 0 ? "−" : ""}
                        {formatRupiah(Math.abs(b.selisih))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50/80 font-bold">
                  <td className="px-5 py-3 sm:px-6">Total</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-emerald-700">
                    {formatRupiah(aktif.total_pemasukan)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-rose-700">
                    {formatRupiah(aktif.total_pengeluaran)}
                  </td>
                  <td
                    className={`whitespace-nowrap px-5 py-3 text-right tabular-nums sm:px-6 ${
                      aktif.selisih < 0 ? "text-rose-700" : "text-teal-700"
                    }`}
                  >
                    {aktif.selisih < 0 ? "−" : ""}
                    {formatRupiah(Math.abs(aktif.selisih))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Realisasi Anggaran {mode === "bulanan" ? "Bulanan" : "Tahunan"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {mode === "bulanan" ? formatBulanTahun(tahun, bulan) : `Tahun ${tahun}`}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconTarget className="h-4 w-4" />
            </span>
          </div>

          {realisasi.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-600">
                Belum ada anggaran {mode === "bulanan" ? "bulanan" : "tahunan"} untuk periode ini
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Buat anggaran di halaman Anggaran agar realisasinya tampil di laporan.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50/80 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600">Total realisasi</span>
                  <span className="font-bold tabular-nums text-slate-700">
                    {formatRupiahRingkas(totalTerpakaiRealisasi)} /{" "}
                    {formatRupiahRingkas(totalAnggaranRealisasi)}
                  </span>
                </div>
              </div>

              <ul className="space-y-4">
                {realisasi.map((r) => {
                  const info = infoKategori(r.kategori_id);
                  return (
                    <li key={r.kategori_id}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-700">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm"
                            style={{ backgroundColor: `${info.warna}1a` }}
                          >
                            {info.ikon}
                          </span>
                          <span className="truncate">{info.nama}</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500">
                          {persenFormat(r.persen)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                        <div
                          className={`h-1.5 rounded-full ${kelasBar(r.persen)}`}
                          style={{ width: `${Math.min(100, Math.max(0, r.persen))}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] tabular-nums text-slate-400">
                        Terpakai {formatRupiah(r.terpakai)} dari {formatRupiah(r.anggaran)}
                        {r.anggaran - r.terpakai < 0
                          ? ` · lebih ${formatRupiah(Math.abs(r.anggaran - r.terpakai))}`
                          : ` · sisa ${formatRupiah(r.anggaran - r.terpakai)}`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <p className="hidden text-[11px] text-slate-400 print:block">
        Laporan dihasilkan oleh Manymoney. Perhitungan dijalankan oleh mesin Rust WebAssembly di
        browser dengan fallback JavaScript.
      </p>
    </div>
  );
}

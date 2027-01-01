"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { hapusAnggaran, simpanAnggaran } from "@/app/actions/anggaran";
import type { Anggaran, Kategori, Periode, Transaksi } from "@/lib/tipe";
import type { LaporanTahunanInput, RingkasanInput } from "@/lib/rust/tipe";
import { useLaporanTahunan, useRingkasan } from "@/lib/rust/use-hitung";
import {
  NAMA_BULAN,
  formatAngka,
  formatAngkaInput,
  formatBulanTahun,
  formatRupiah,
  parseAngkaInput,
  persenFormat,
  tanggalMulaiPeriode,
} from "@/lib/format";
import { Modal } from "@/components/modal";
import { Toast, useNotif } from "@/components/toast";
import { EngineBadge } from "@/components/engine-badge";
import {
  IconAlert,
  IconPencil,
  IconPlus,
  IconTarget,
  IconTrash,
} from "@/components/icons";

type Props = {
  kategori: Kategori[];
  transaksi: Transaksi[];
  anggaran: Anggaran[];
  tahun: number;
  bulan: number;
  tahunIni: number;
  bukaTambah: boolean;
};

type ItemAnggaran = {
  id: string;
  category_id: string;
  anggaran: number;
  terpakai: number;
  sisa: number;
  persen: number;
};

type FormAnggaran = {
  id?: string;
  category_id: string;
  periode: Periode;
  tahun: number;
  bulan: number;
  jumlah: string;
};

function kelasStatus(persen: number) {
  if (persen > 100) {
    return { bar: "bg-rose-500", chip: "bg-rose-50 text-rose-700", label: "Melebihi anggaran" };
  }
  if (persen >= 80) {
    return { bar: "bg-amber-500", chip: "bg-amber-50 text-amber-700", label: "Hampir penuh" };
  }
  return { bar: "bg-teal-500", chip: "bg-teal-50 text-teal-700", label: "Aman" };
}

export function AnggaranKlien({
  kategori,
  transaksi,
  anggaran,
  tahun,
  bulan,
  tahunIni,
  bukaTambah,
}: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();

  const kategoriPengeluaran = useMemo(
    () => kategori.filter((k) => k.jenis === "pengeluaran"),
    [kategori]
  );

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
  const { data: ringkasan, engine: engineBulanan } = useRingkasan(inputRingkasan);

  const inputLaporan = useMemo<LaporanTahunanInput>(
    () => ({
      tahun,
      transaksi: transaksi.map((t) => ({
        tanggal: t.tanggal,
        jenis: t.jenis,
        jumlah: t.jumlah,
        kategori_id: t.category_id,
      })),
    }),
    [tahun, transaksi]
  );
  const { data: laporan, engine: engineTahunan } = useLaporanTahunan(inputLaporan);

  const engine = engineBulanan === "rust" || engineTahunan === "rust" ? "rust" : "js";

  // ----- Anggaran bulanan terpilih -----
  const mulaiBulanan = tanggalMulaiPeriode("bulanan", tahun, bulan);
  const bulanan: ItemAnggaran[] = useMemo(() => {
    const baris = anggaran.filter(
      (a) => a.periode === "bulanan" && a.tanggal_mulai === mulaiBulanan
    );
    const petaId = new Map(baris.map((b) => [b.category_id, b.id]));
    return ringkasan.anggaran
      .map((a) => ({
        id: petaId.get(a.kategori_id) ?? "",
        category_id: a.kategori_id,
        anggaran: a.anggaran,
        terpakai: a.terpakai,
        sisa: a.sisa,
        persen: a.persen,
      }))
      .sort((a, b) => b.persen - a.persen);
  }, [anggaran, ringkasan.anggaran, mulaiBulanan]);

  // ----- Anggaran tahunan terpilih -----
  const mulaiTahunan = tanggalMulaiPeriode("tahunan", tahun, 1);
  const tahunan: ItemAnggaran[] = useMemo(() => {
    const terpakaiPeta = new Map<string, number>();
    for (const k of laporan.per_kategori) {
      if (k.jenis === "pengeluaran") terpakaiPeta.set(k.kategori_id, k.total);
    }
    return anggaran
      .filter((a) => a.periode === "tahunan" && a.tanggal_mulai === mulaiTahunan)
      .map((a) => {
        const terpakai = terpakaiPeta.get(a.category_id) ?? 0;
        const sisa = Math.round((a.jumlah - terpakai) * 100) / 100;
        const persen = a.jumlah > 0 ? Math.round((terpakai / a.jumlah) * 10000) / 100 : 0;
        return {
          id: a.id,
          category_id: a.category_id,
          anggaran: a.jumlah,
          terpakai,
          sisa,
          persen,
        };
      })
      .sort((a, b) => b.persen - a.persen);
  }, [anggaran, laporan.per_kategori, mulaiTahunan]);

  const totalBulanan = useMemo(
    () => ({
      anggaran: bulanan.reduce((s, a) => s + a.anggaran, 0),
      terpakai: bulanan.reduce((s, a) => s + a.terpakai, 0),
    }),
    [bulanan]
  );
  const totalTahunan = useMemo(
    () => ({
      anggaran: tahunan.reduce((s, a) => s + a.anggaran, 0),
      terpakai: tahunan.reduce((s, a) => s + a.terpakai, 0),
    }),
    [tahunan]
  );

  const daftarTahun = useMemo(() => {
    const set = new Set<number>();
    for (let t = tahunIni - 4; t <= tahunIni + 2; t++) set.add(t);
    set.add(tahun);
    return [...set].sort((a, b) => b - a);
  }, [tahunIni, tahun]);

  // ----- Form -----
  const [modalBuka, setModalBuka] = useState(bukaTambah);
  const [form, setForm] = useState<FormAnggaran>(() => ({
    category_id: kategoriPengeluaran[0]?.id ?? "",
    periode: "bulanan",
    tahun,
    bulan,
    jumlah: "",
  }));
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hapusTujuan, setHapusTujuan] = useState<ItemAnggaran | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  function bukaTambahForm(periode: Periode) {
    setForm({
      category_id: kategoriPengeluaran[0]?.id ?? "",
      periode,
      tahun,
      bulan,
      jumlah: "",
    });
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(a: ItemAnggaran) {
    const baris = anggaran.find((b) => b.id === a.id);
    if (!baris) return;
    const [th, bl] = baris.tanggal_mulai.split("-").map(Number);
    setForm({
      id: baris.id,
      category_id: baris.category_id,
      periode: baris.periode,
      tahun: th,
      bulan: bl,
      jumlah: formatAngka(baris.jumlah),
    });
    setErrorForm("");
    setModalBuka(true);
  }

  function gantiPeriodeKe(t: number, b: number) {
    router.push(`/anggaran?tahun=${t}&bulan=${b}`);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    if (!form.category_id) {
      setErrorForm("Pilih kategori pengeluaran dulu.");
      return;
    }
    const jumlah = parseAngkaInput(form.jumlah);
    if (jumlah <= 0) {
      setErrorForm("Jumlah anggaran harus lebih dari 0.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanAnggaran({
      category_id: form.category_id,
      periode: form.periode,
      tahun: form.tahun,
      bulan: form.periode === "bulanan" ? form.bulan : 1,
      jumlah,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }

    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Anggaran tersimpan.");
    router.refresh();
  }

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    if (!hapusTujuan.id) {
      tampilkan("error", "Anggaran tidak ditemukan. Muat ulang halaman lalu coba lagi.");
      setHapusTujuan(null);
      return;
    }
    setMenghapus(true);
    const hasil = await hapusAnggaran(hapusTujuan.id);
    setMenghapus(false);

    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Anggaran dihapus.");
    router.refresh();
  }

  const labelKategori = (id: string) => {
    const k = petaKategori.get(id);
    return { nama: k?.nama ?? "Tanpa kategori", ikon: k?.ikon ?? "📦", warna: k?.warna ?? "#64748b" };
  };

  const daftar = (items: ItemAnggaran[], total: { anggaran: number; terpakai: number }, periode: Periode) => {
    const persenTotal = total.anggaran > 0 ? (total.terpakai / total.anggaran) * 100 : 0;
    const statusTotal = kelasStatus(persenTotal);

    if (items.length === 0) {
      return (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
            <IconTarget className="h-6 w-6" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">
            Belum ada anggaran {periode === "bulanan" ? "bulanan" : "tahunan"} untuk periode ini
          </p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
            {periode === "bulanan"
              ? "Tetapkan batas pengeluaran tiap kategori untuk bulan ini."
              : "Tentukan target pengeluaran setahun penuh per kategori."}
          </p>
          <button
            type="button"
            onClick={() => bukaTambahForm(periode)}
            disabled={kategoriPengeluaran.length === 0}
            className="btn btn-soft mt-4 py-2 text-xs"
          >
            <IconPlus className="h-3.5 w-3.5" />
            Buat anggaran {periode === "bulanan" ? "bulanan" : "tahunan"}
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* Ringkasan total */}
        <div className="rounded-2xl bg-slate-50/80 p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total anggaran
              </p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">
                {formatRupiah(total.terpakai)}{" "}
                <span className="text-sm font-semibold text-slate-400">
                  / {formatRupiah(total.anggaran)}
                </span>
              </p>
            </div>
            <span className={`chip ${statusTotal.chip}`}>
              {persenFormat(persenTotal)} terpakai
            </span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-slate-200/70">
            <div
              className={`h-2 rounded-full transition-all ${statusTotal.bar}`}
              style={{ width: `${Math.min(100, Math.max(0, persenTotal))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {total.anggaran - total.terpakai >= 0
              ? `Sisa ${formatRupiah(total.anggaran - total.terpakai)} lagi dari total anggaran.`
              : `Total pengeluaran sudah melebihi anggaran sebesar ${formatRupiah(
                  Math.abs(total.anggaran - total.terpakai)
                )}.`}
          </p>
        </div>

        {/* Daftar item */}
        <ul className="space-y-4">
          {items.map((a) => {
            const kat = labelKategori(a.category_id);
            const status = kelasStatus(a.persen);
            return (
              <li key={a.category_id} className="rounded-2xl border border-slate-200/80 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                      style={{ backgroundColor: `${kat.warna}1a` }}
                    >
                      {kat.ikon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">{kat.nama}</p>
                      <p className="text-xs text-slate-400">
                        {formatRupiah(a.terpakai)} dari {formatRupiah(a.anggaran)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => bukaEdit(a)}
                      title="Ubah anggaran"
                      aria-label={`Ubah anggaran ${kat.nama}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    >
                      <IconPencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTujuan(a)}
                      title="Hapus anggaran"
                      aria-label={`Hapus anggaran ${kat.nama}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full transition-all ${status.bar}`}
                      style={{ width: `${Math.min(100, Math.max(0, a.persen))}%` }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right text-xs font-bold tabular-nums text-slate-600">
                    {persenFormat(a.persen)}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className={`chip ${status.chip}`}>{status.label}</span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      a.sisa < 0 ? "text-rose-600" : "text-slate-500"
                    }`}
                  >
                    {a.sisa < 0
                      ? `Lebih ${formatRupiah(Math.abs(a.sisa))}`
                      : `Sisa ${formatRupiah(a.sisa)}`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Anggaran
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tetapkan batas pengeluaran bulanan dan tahunan per kategori.
          </p>
          <div className="mt-2">
            <EngineBadge engine={engine} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih bulan"
            className="input w-auto py-2 pr-8 text-sm font-semibold"
            value={bulan}
            onChange={(e) => gantiPeriodeKe(tahun, Number(e.target.value))}
          >
            {NAMA_BULAN.map((n, i) => (
              <option key={n} value={i + 1}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih tahun"
            className="input w-auto py-2 pr-8 text-sm font-semibold"
            value={tahun}
            onChange={(e) => gantiPeriodeKe(Number(e.target.value), bulan)}
          >
            {daftarTahun.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => bukaTambahForm("bulanan")}
            className="btn btn-primary py-2"
          >
            <IconPlus className="h-4 w-4" />
            Tambah Anggaran
          </button>
        </div>
      </div>

      {kategoriPengeluaran.length === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Kamu belum punya kategori pengeluaran.{" "}
            <Link href="/kategori" className="font-bold underline underline-offset-2">
              Buat kategori pengeluaran dulu
            </Link>{" "}
            supaya bisa menyusun anggaran.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggaran Bulanan</h2>
              <p className="mt-0.5 text-xs text-slate-400">{formatBulanTahun(tahun, bulan)}</p>
            </div>
            <button
              type="button"
              onClick={() => bukaTambahForm("bulanan")}
              title="Tambah anggaran bulanan"
              aria-label="Tambah anggaran bulanan"
              className="rounded-xl bg-teal-50 p-2 text-teal-700 transition hover:bg-teal-100"
            >
              <IconPlus className="h-4 w-4" />
            </button>
          </div>
          {daftar(bulanan, totalBulanan, "bulanan")}
        </section>

        <section className="kartu p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggaran Tahunan</h2>
              <p className="mt-0.5 text-xs text-slate-400">Tahun {tahun}</p>
            </div>
            <button
              type="button"
              onClick={() => bukaTambahForm("tahunan")}
              title="Tambah anggaran tahunan"
              aria-label="Tambah anggaran tahunan"
              className="rounded-xl bg-teal-50 p-2 text-teal-700 transition hover:bg-teal-100"
            >
              <IconPlus className="h-4 w-4" />
            </button>
          </div>
          {daftar(tahunan, totalTahunan, "tahunan")}
        </section>
      </div>

      {/* Modal form anggaran */}
      <Modal
        buka={modalBuka}
        tutup={() => {
          if (!menyimpan) setModalBuka(false);
        }}
        judul={form.id ? "Ubah Anggaran" : "Tambah Anggaran"}
        subjudul={
          form.id
            ? "Perbarui nominal anggaran. Kategori dan periode dikunci agar riwayat tetap rapi."
            : "Kalau anggaran untuk kategori dan periode ini sudah ada, nominalnya akan diperbarui."
        }
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          <div>
            <span className="label">Periode</span>
            <div className="grid grid-cols-2 gap-2">
              {(["bulanan", "tahunan"] as Periode[]).map((p) => {
                const aktif = form.periode === p;
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={Boolean(form.id)}
                    aria-pressed={aktif}
                    onClick={() => setForm((f) => ({ ...f, periode: p }))}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${
                      aktif
                        ? "border-teal-500 bg-teal-50 text-teal-700 ring-2 ring-teal-500/15"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {p === "bulanan" ? "Bulanan" : "Tahunan"}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="ang-kategori" className="label">
              Kategori Pengeluaran
            </label>
            <select
              id="ang-kategori"
              className="input"
              value={form.category_id}
              disabled={Boolean(form.id)}
              onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              required
            >
              <option value="" disabled>
                Pilih kategori
              </option>
              {kategoriPengeluaran.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.ikon} {k.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ang-bulan" className="label">
                Bulan
              </label>
              <select
                id="ang-bulan"
                className="input"
                value={form.bulan}
                disabled={Boolean(form.id) || form.periode === "tahunan"}
                onChange={(e) => setForm((f) => ({ ...f, bulan: Number(e.target.value) }))}
              >
                {NAMA_BULAN.map((n, i) => (
                  <option key={n} value={i + 1}>
                    {n}
                  </option>
                ))}
              </select>
              {form.periode === "tahunan" && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Anggaran tahunan berlaku untuk Januari–Desember.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="ang-tahun" className="label">
                Tahun
              </label>
              <select
                id="ang-tahun"
                className="input"
                value={form.tahun}
                disabled={Boolean(form.id)}
                onChange={(e) => setForm((f) => ({ ...f, tahun: Number(e.target.value) }))}
              >
                {daftarTahun.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ang-jumlah" className="label">
              Jumlah Anggaran
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                Rp
              </span>
              <input
                id="ang-jumlah"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="input pl-9 font-semibold tabular-nums"
                placeholder="0"
                value={form.jumlah}
                onChange={(e) => setForm((f) => ({ ...f, jumlah: formatAngkaInput(e.target.value) }))}
                required
              />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalBuka(false)}
              disabled={menyimpan}
              className="btn btn-outline flex-1"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={menyimpan || kategoriPengeluaran.length === 0}
              className="btn btn-primary flex-1"
            >
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Anggaran"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal hapus */}
      <Modal
        buka={hapusTujuan !== null}
        tutup={() => {
          if (!menghapus) setHapusTujuan(null);
        }}
        judul="Hapus Anggaran?"
        subjudul="Transaksi yang sudah tercatat tidak ikut terhapus."
      >
        {hapusTujuan && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-800">
                {labelKategori(hapusTujuan.category_id).nama}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {anggaran.find((b) => b.id === hapusTujuan.id)?.periode === "tahunan"
                  ? `Anggaran tahunan ${tahun}`
                  : `Anggaran bulanan ${formatBulanTahun(tahun, bulan)}`}{" "}
                · {formatRupiah(hapusTujuan.anggaran)}
              </p>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setHapusTujuan(null)}
                disabled={menghapus}
                className="btn btn-outline flex-1"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={konfirmasiHapus}
                disabled={menghapus}
                className="btn flex-1 bg-rose-600 text-white shadow-sm hover:bg-rose-700"
              >
                {menghapus ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast notif={notif} />
    </div>
  );
}

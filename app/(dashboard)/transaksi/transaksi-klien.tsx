"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { hapusTransaksi, simpanTransaksi } from "@/app/actions/transaksi";
import type { Jenis, Kategori, Transaksi } from "@/lib/tipe";
import {
  formatAngka,
  formatAngkaInput,
  formatBulanTahun,
  formatRupiah,
  formatTanggal,
  parseAngkaInput,
  selCsv,
  tanggalHariIniWIB,
  unduhFile,
} from "@/lib/format";
import { Modal } from "@/components/modal";
import { Toast, useNotif } from "@/components/toast";
import {
  IconAlert,
  IconDownload,
  IconPencil,
  IconPlus,
  IconTrash,
  IconWallet,
} from "@/components/icons";

type Props = {
  kategori: Kategori[];
  transaksi: Transaksi[];
  bukaTambah: boolean;
  hariIni: string;
};

type FormTransaksi = {
  id?: string;
  jenis: Jenis;
  category_id: string;
  jumlah: string;
  tanggal: string;
  catatan: string;
};

function formKosong(kategori: Kategori[], hariIni: string, jenis: Jenis = "pengeluaran"): FormTransaksi {
  const pertama = kategori.find((k) => k.jenis === jenis);
  return {
    jenis,
    category_id: pertama?.id ?? "",
    jumlah: "",
    tanggal: hariIni,
    catatan: "",
  };
}

const LABEL_JENIS: Record<Jenis, string> = {
  pemasukan: "Pemasukan",
  pengeluaran: "Pengeluaran",
};

export function TransaksiKlien({ kategori, transaksi, bukaTambah, hariIni }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();

  const [modalBuka, setModalBuka] = useState(bukaTambah);
  const [form, setForm] = useState<FormTransaksi>(() =>
    formKosong(kategori, hariIni, "pengeluaran")
  );
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const [hapusTujuan, setHapusTujuan] = useState<Transaksi | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  const [cari, setCari] = useState("");
  const [filterJenis, setFilterJenis] = useState<"semua" | Jenis>("semua");
  const [filterPeriode, setFilterPeriode] = useState<string>("semua");

  const petaKategori = useMemo(() => {
    const map = new Map<string, Kategori>();
    for (const k of kategori) map.set(k.id, k);
    return map;
  }, [kategori]);

  const kategoriUntukJenis = useMemo(
    () => kategori.filter((k) => k.jenis === form.jenis),
    [kategori, form.jenis]
  );

  const opsiPeriode = useMemo(() => {
    const set = new Set<string>();
    const bulanIni = tanggalHariIniWIB().slice(0, 7);
    set.add(bulanIni);
    for (const t of transaksi) set.add(t.tanggal.slice(0, 7));
    return [...set].sort((a, b) => (a < b ? 1 : -1));
  }, [transaksi]);

  const terfilter = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return transaksi.filter((t) => {
      if (filterJenis !== "semua" && t.jenis !== filterJenis) return false;
      if (filterPeriode !== "semua" && t.tanggal.slice(0, 7) !== filterPeriode) return false;
      if (kata) {
        const kat = petaKategori.get(t.category_id);
        const gabung = `${kat?.nama ?? ""} ${t.catatan}`.toLowerCase();
        if (!gabung.includes(kata)) return false;
      }
      return true;
    });
  }, [transaksi, filterJenis, filterPeriode, cari, petaKategori]);

  const ringkas = useMemo(() => {
    let pemasukan = 0;
    let pengeluaran = 0;
    for (const t of terfilter) {
      if (t.jenis === "pemasukan") pemasukan += t.jumlah;
      else pengeluaran += t.jumlah;
    }
    return { pemasukan, pengeluaran, selisih: pemasukan - pengeluaran };
  }, [terfilter]);

  const filterAktif = cari.trim() !== "" || filterJenis !== "semua" || filterPeriode !== "semua";

  function bukaTambahForm() {
    setForm(formKosong(kategori, hariIni, filterJenis === "pemasukan" ? "pemasukan" : "pengeluaran"));
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(t: Transaksi) {
    setForm({
      id: t.id,
      jenis: t.jenis,
      category_id: t.category_id,
      jumlah: formatAngka(t.jumlah),
      tanggal: t.tanggal,
      catatan: t.catatan,
    });
    setErrorForm("");
    setModalBuka(true);
  }

  function gantiJenis(jenis: Jenis) {
    setForm((f) => {
      const katSekarang = kategori.find((k) => k.id === f.category_id);
      if (katSekarang && katSekarang.jenis === jenis) return { ...f, jenis };
      const pertama = kategori.find((k) => k.jenis === jenis);
      return { ...f, jenis, category_id: pertama?.id ?? "" };
    });
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    if (!form.category_id) {
      setErrorForm(`Pilih kategori ${LABEL_JENIS[form.jenis].toLowerCase()} dulu.`);
      return;
    }
    const jumlah = parseAngkaInput(form.jumlah);
    if (jumlah <= 0) {
      setErrorForm("Jumlah harus lebih dari 0.");
      return;
    }
    if (!form.tanggal) {
      setErrorForm("Tanggal wajib diisi.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanTransaksi({
      id: form.id,
      jenis: form.jenis,
      category_id: form.category_id,
      jumlah,
      tanggal: form.tanggal,
      catatan: form.catatan,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }

    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Transaksi tersimpan.");
    router.refresh();
  }

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    setMenghapus(true);
    const hasil = await hapusTransaksi(hapusTujuan.id);
    setMenghapus(false);

    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Transaksi dihapus.");
    router.refresh();
  }

  function unduhCsv() {
    if (terfilter.length === 0) {
      tampilkan("error", "Tidak ada transaksi untuk diunduh.");
      return;
    }
    const baris = [
      ["Tanggal", "Jenis", "Kategori", "Jumlah", "Catatan"].map(selCsv).join(","),
      ...terfilter.map((t) => {
        const kat = petaKategori.get(t.category_id);
        return [
          t.tanggal,
          LABEL_JENIS[t.jenis],
          kat?.nama ?? "Tanpa kategori",
          Math.round(t.jumlah),
          t.catatan,
        ]
          .map(selCsv)
          .join(",");
      }),
    ];
    unduhFile(`transaksi-manymoney-${tanggalHariIniWIB()}.csv`, baris.join("\r\n"));
    tampilkan("sukses", `${terfilter.length} transaksi diunduh sebagai CSV.`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Transaksi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat dan kelola semua pemasukan serta pengeluaranmu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={unduhCsv} className="btn btn-outline py-2">
            <IconDownload className="h-4 w-4" />
            Unduh CSV
          </button>
          <button type="button" onClick={bukaTambahForm} className="btn btn-primary py-2">
            <IconPlus className="h-4 w-4" />
            Tambah Transaksi
          </button>
        </div>
      </div>

      {/* Ringkasan hasil filter */}
      <div className="grid grid-cols-3 gap-3">
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pemasukan
          </p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-emerald-600 sm:text-lg">
            {formatRupiah(ringkas.pemasukan)}
          </p>
        </div>
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pengeluaran
          </p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-rose-600 sm:text-lg">
            {formatRupiah(ringkas.pengeluaran)}
          </p>
        </div>
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Selisih
          </p>
          <p
            className={`mt-1 text-base font-extrabold tabular-nums sm:text-lg ${
              ringkas.selisih >= 0 ? "text-teal-700" : "text-rose-600"
            }`}
          >
            {ringkas.selisih < 0 ? "−" : ""}
            {formatRupiah(Math.abs(ringkas.selisih))}
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="kartu p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <label htmlFor="cari-transaksi" className="sr-only">
              Cari transaksi
            </label>
            <input
              id="cari-transaksi"
              type="search"
              className="input py-2"
              placeholder="Cari catatan atau kategori..."
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="filter-jenis" className="sr-only">
              Filter jenis
            </label>
            <select
              id="filter-jenis"
              className="input py-2"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as "semua" | Jenis)}
            >
              <option value="semua">Semua jenis</option>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-periode" className="sr-only">
              Filter bulan
            </label>
            <select
              id="filter-periode"
              className="input py-2"
              value={filterPeriode}
              onChange={(e) => setFilterPeriode(e.target.value)}
            >
              <option value="semua">Semua bulan</option>
              {opsiPeriode.map((p) => {
                const [th, bl] = p.split("-").map(Number);
                return (
                  <option key={p} value={p}>
                    {formatBulanTahun(th, bl)}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Menampilkan <span className="font-bold text-slate-600">{terfilter.length}</span> dari{" "}
            {transaksi.length} transaksi
          </span>
          {filterAktif && (
            <button
              type="button"
              onClick={() => {
                setCari("");
                setFilterJenis("semua");
                setFilterPeriode("semua");
              }}
              className="font-semibold text-teal-700 hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      {/* Daftar transaksi */}
      <section className="kartu overflow-hidden">
        {transaksi.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <IconWallet className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-base font-bold text-slate-800">Belum ada transaksi</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Mulai catat pemasukan atau pengeluaran pertamamu. Nanti semua otomatis tampil di
              dashboard dan laporan.
            </p>
            <button type="button" onClick={bukaTambahForm} className="btn btn-primary mt-5">
              <IconPlus className="h-4 w-4" />
              Catat transaksi pertama
            </button>
          </div>
        ) : terfilter.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <IconAlert className="h-6 w-6" />
            </span>
            <h2 className="mt-3 text-base font-bold text-slate-800">
              Tidak ada transaksi yang cocok
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Coba ubah kata kunci atau filter jenis dan bulannya.
            </p>
            {filterAktif && (
              <button
                type="button"
                onClick={() => {
                  setCari("");
                  setFilterJenis("semua");
                  setFilterPeriode("semua");
                }}
                className="btn btn-outline mt-4 py-2"
              >
                Reset filter
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {terfilter.map((t) => {
              const kat = petaKategori.get(t.category_id);
              const pemasukan = t.jenis === "pemasukan";
              return (
                <li
                  key={t.id}
                  className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                    style={{ backgroundColor: `${kat?.warna ?? "#64748b"}1a` }}
                    aria-hidden="true"
                  >
                    {kat?.ikon ?? "📦"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {kat?.nama ?? "Tanpa kategori"}
                      </p>
                      <span
                        className={`chip py-0.5 text-[10px] ${
                          pemasukan
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {LABEL_JENIS[t.jenis]}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {formatTanggal(t.tanggal)}
                      {t.catatan ? ` · ${t.catatan}` : ""}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-sm font-extrabold tabular-nums ${
                      pemasukan ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {pemasukan ? "+" : "−"}
                    {formatRupiah(t.jumlah)}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => bukaEdit(t)}
                      aria-label={`Ubah transaksi ${kat?.nama ?? ""}`}
                      title="Ubah"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    >
                      <IconPencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTujuan(t)}
                      aria-label={`Hapus transaksi ${kat?.nama ?? ""}`}
                      title="Hapus"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal tambah/ubah */}
      <Modal
        buka={modalBuka}
        tutup={() => {
          if (!menyimpan) setModalBuka(false);
        }}
        judul={form.id ? "Ubah Transaksi" : "Tambah Transaksi"}
        subjudul={form.id ? "Perbarui detail transaksi lalu simpan." : "Isi detail transaksi baru."}
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          <div>
            <span className="label">Jenis</span>
            <div className="grid grid-cols-2 gap-2">
              {(["pengeluaran", "pemasukan"] as Jenis[]).map((j) => {
                const aktif = form.jenis === j;
                return (
                  <button
                    key={j}
                    type="button"
                    onClick={() => gantiJenis(j)}
                    aria-pressed={aktif}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      aktif
                        ? j === "pemasukan"
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/15"
                          : "border-rose-500 bg-rose-50 text-rose-700 ring-2 ring-rose-500/15"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {LABEL_JENIS[j]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="trx-kategori" className="label">
              Kategori
            </label>
            {kategoriUntukJenis.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                Belum ada kategori {LABEL_JENIS[form.jenis].toLowerCase()}.{" "}
                <Link href="/kategori" className="font-bold underline underline-offset-2">
                  Tambah kategori dulu
                </Link>
                .
              </div>
            ) : (
              <select
                id="trx-kategori"
                className="input"
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
                required
              >
                <option value="" disabled>
                  Pilih kategori
                </option>
                {kategoriUntukJenis.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.ikon} {k.nama}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="trx-jumlah" className="label">
                Jumlah
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="trx-jumlah"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.jumlah}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, jumlah: formatAngkaInput(e.target.value) }))
                  }
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="trx-tanggal" className="label">
                Tanggal
              </label>
              <input
                id="trx-tanggal"
                type="date"
                className="input"
                value={form.tanggal}
                onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="trx-catatan" className="label">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="trx-catatan"
              className="input min-h-[72px] resize-y"
              placeholder="Contoh: makan siang bersama tim"
              maxLength={300}
              value={form.catatan}
              onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
            />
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
              disabled={menyimpan || kategoriUntukJenis.length === 0}
              className="btn btn-primary flex-1"
            >
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Transaksi"}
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
        judul="Hapus Transaksi?"
        subjudul="Tindakan ini tidak bisa dibatalkan."
      >
        {hapusTujuan && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-800">
                {petaKategori.get(hapusTujuan.category_id)?.nama ?? "Tanpa kategori"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatTanggal(hapusTujuan.tanggal)}
                {hapusTujuan.catatan ? ` · ${hapusTujuan.catatan}` : ""}
              </p>
              <p
                className={`mt-2 text-base font-extrabold tabular-nums ${
                  hapusTujuan.jenis === "pemasukan" ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {hapusTujuan.jenis === "pemasukan" ? "+" : "−"}
                {formatRupiah(hapusTujuan.jumlah)}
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

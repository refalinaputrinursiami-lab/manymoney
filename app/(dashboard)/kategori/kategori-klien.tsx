"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { hapusKategori, simpanKategori } from "@/app/actions/kategori";
import type { Anggaran, Jenis, Kategori, Transaksi } from "@/lib/tipe";
import { Modal } from "@/components/modal";
import { Toast, useNotif } from "@/components/toast";
import {
  IconAlert,
  IconCheck,
  IconPencil,
  IconPlus,
  IconTags,
  IconTrash,
} from "@/components/icons";

type Props = {
  kategori: Kategori[];
  transaksi: Transaksi[];
  anggaran: Anggaran[];
  bukaTambah: boolean;
};

type FormKategori = {
  id?: string;
  nama: string;
  jenis: Jenis;
  ikon: string;
  warna: string;
};

const EMOJI_PILIHAN = [
  "🍜",
  "🍔",
  "☕",
  "🛒",
  "🚌",
  "⛽",
  "🏠",
  "💡",
  "📱",
  "💳",
  "🏥",
  "💊",
  "🎓",
  "📚",
  "🎮",
  "🎬",
  "✈️",
  "🏋️",
  "🎁",
  "👕",
  "🐾",
  "👶",
  "💰",
  "💼",
  "📈",
  "🏪",
  "➕",
  "📦",
  "🧾",
  "🛠️",
];

const WARNA_PILIHAN = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#16a34a",
  "#059669",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#ec4899",
  "#64748b",
];

const LABEL_JENIS: Record<Jenis, string> = {
  pemasukan: "Pemasukan",
  pengeluaran: "Pengeluaran",
};

export function KategoriKlien({ kategori, transaksi, anggaran, bukaTambah }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();

  const [filterJenis, setFilterJenis] = useState<"semua" | Jenis>("semua");

  const [modalBuka, setModalBuka] = useState(bukaTambah);
  const [form, setForm] = useState<FormKategori>({
    nama: "",
    jenis: "pengeluaran",
    ikon: "📦",
    warna: "#64748b",
  });
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const [hapusTujuan, setHapusTujuan] = useState<Kategori | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  const jumlahTransaksi = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transaksi) map.set(t.category_id, (map.get(t.category_id) ?? 0) + 1);
    return map;
  }, [transaksi]);

  const jumlahAnggaran = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of anggaran) map.set(a.category_id, (map.get(a.category_id) ?? 0) + 1);
    return map;
  }, [anggaran]);

  const terfilter = useMemo(
    () =>
      kategori
        .filter((k) => filterJenis === "semua" || k.jenis === filterJenis)
        .sort((a, b) => {
          if (a.jenis !== b.jenis) return a.jenis === "pengeluaran" ? -1 : 1;
          return a.nama.localeCompare(b.nama, "id");
        }),
    [kategori, filterJenis]
  );

  const jumlahKeluar = kategori.filter((k) => k.jenis === "pengeluaran").length;
  const jumlahMasuk = kategori.filter((k) => k.jenis === "pemasukan").length;

  function bukaTambahForm() {
    setForm({
      nama: "",
      jenis: filterJenis === "pemasukan" ? "pemasukan" : "pengeluaran",
      ikon: "📦",
      warna: filterJenis === "pemasukan" ? "#16a34a" : "#64748b",
    });
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(k: Kategori) {
    setForm({ id: k.id, nama: k.nama, jenis: k.jenis, ikon: k.ikon, warna: k.warna });
    setErrorForm("");
    setModalBuka(true);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    const nama = form.nama.trim();
    if (!nama) {
      setErrorForm("Nama kategori wajib diisi.");
      return;
    }
    if (!form.ikon.trim()) {
      setErrorForm("Pilih atau ketik ikon untuk kategori ini.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanKategori({
      id: form.id,
      nama,
      jenis: form.jenis,
      ikon: form.ikon.trim(),
      warna: form.warna,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }

    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Kategori tersimpan.");
    router.refresh();
  }

  const jumlahPakai = (id: string) =>
    (jumlahTransaksi.get(id) ?? 0) + (jumlahAnggaran.get(id) ?? 0);

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    if (jumlahPakai(hapusTujuan.id) > 0) return;

    setMenghapus(true);
    const hasil = await hapusKategori(hapusTujuan.id);
    setMenghapus(false);

    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Kategori dihapus.");
    router.refresh();
  }

  const tab: { nilai: "semua" | Jenis; label: string; jumlah: number }[] = [
    { nilai: "semua", label: "Semua", jumlah: kategori.length },
    { nilai: "pengeluaran", label: "Pengeluaran", jumlah: jumlahKeluar },
    { nilai: "pemasukan", label: "Pemasukan", jumlah: jumlahMasuk },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Kategori
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Atur kategori pemasukan dan pengeluaran sesuai gaya keuanganmu.
          </p>
        </div>
        <button type="button" onClick={bukaTambahForm} className="btn btn-primary py-2">
          <IconPlus className="h-4 w-4" />
          Tambah Kategori
        </button>
      </div>

      {/* Tab filter */}
      <div className="flex flex-wrap items-center gap-2">
        {tab.map((t) => {
          const aktif = filterJenis === t.nilai;
          return (
            <button
              key={t.nilai}
              type="button"
              onClick={() => setFilterJenis(t.nilai)}
              aria-pressed={aktif}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
                aktif
                  ? "bg-teal-600 text-white shadow-sm shadow-teal-600/20"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  aktif ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {t.jumlah}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar kategori */}
      {kategori.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
            <IconTags className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-slate-800">Belum ada kategori</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Buat kategori pertama untuk mulai mencatat transaksi dan menyusun anggaran.
          </p>
          <button type="button" onClick={bukaTambahForm} className="btn btn-primary mt-5">
            <IconPlus className="h-4 w-4" />
            Tambah kategori
          </button>
        </div>
      ) : terfilter.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-600">
            Belum ada kategori {LABEL_JENIS[filterJenis as Jenis].toLowerCase()}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Tambahkan kategori baru atau pindah ke tab lain.
          </p>
          <button type="button" onClick={bukaTambahForm} className="btn btn-soft mt-4 py-2">
            <IconPlus className="h-4 w-4" />
            Tambah kategori
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {terfilter.map((k) => {
            const trx = jumlahTransaksi.get(k.id) ?? 0;
            const ang = jumlahAnggaran.get(k.id) ?? 0;
            const pemasukan = k.jenis === "pemasukan";
            return (
              <div key={k.id} className="kartu group p-4 transition hover:shadow-md">
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
                    style={{ backgroundColor: `${k.warna}1f` }}
                    aria-hidden="true"
                  >
                    {k.ikon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{k.nama}</p>
                    <span
                      className={`chip mt-1 py-0.5 text-[10px] ${
                        pemasukan
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {LABEL_JENIS[k.jenis]}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => bukaEdit(k)}
                      title="Ubah kategori"
                      aria-label={`Ubah kategori ${k.nama}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    >
                      <IconPencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTujuan(k)}
                      title="Hapus kategori"
                      aria-label={`Hapus kategori ${k.nama}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-400">
                  <span className="font-semibold text-slate-600">{trx}</span> transaksi
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-600">{ang}</span> anggaran
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal tambah/ubah */}
      <Modal
        buka={modalBuka}
        tutup={() => {
          if (!menyimpan) setModalBuka(false);
        }}
        judul={form.id ? "Ubah Kategori" : "Tambah Kategori"}
        subjudul={
          form.id
            ? "Jenis kategori tidak bisa diubah agar transaksi lama tetap konsisten."
            : "Pilih jenis, beri nama, lalu tentukan ikon dan warnanya."
        }
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          {/* Pratinjau */}
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
              style={{ backgroundColor: `${form.warna}1f` }}
            >
              {form.ikon || "📦"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800">
                {form.nama.trim() || "Nama kategori"}
              </p>
              <p className="text-xs text-slate-400">Pratinjau tampilan kategori</p>
            </div>
          </div>

          <div>
            <span className="label">Jenis</span>
            <div className="grid grid-cols-2 gap-2">
              {(["pengeluaran", "pemasukan"] as Jenis[]).map((j) => {
                const aktif = form.jenis === j;
                return (
                  <button
                    key={j}
                    type="button"
                    disabled={Boolean(form.id)}
                    aria-pressed={aktif}
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        jenis: j,
                        warna: j === "pemasukan" ? "#16a34a" : "#64748b",
                      }));
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${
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
            <label htmlFor="kat-nama" className="label">
              Nama Kategori
            </label>
            <input
              id="kat-nama"
              type="text"
              className="input"
              placeholder="Contoh: Makan & Minum"
              maxLength={60}
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              required
            />
          </div>

          <div>
            <label htmlFor="kat-ikon" className="label">
              Ikon
            </label>
            <div className="flex items-center gap-2">
              <input
                id="kat-ikon"
                type="text"
                className="input w-20 text-center text-xl"
                value={form.ikon}
                maxLength={16}
                onChange={(e) => setForm((f) => ({ ...f, ikon: e.target.value }))}
                aria-label="Ikon kategori"
              />
              <span className="text-xs text-slate-400">
                Pilih dari daftar atau ketik emoji lain.
              </span>
            </div>
            <div className="mt-2.5 grid max-h-36 grid-cols-10 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
              {EMOJI_PILIHAN.map((e) => {
                const aktif = form.ikon === e;
                return (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, ikon: e }))}
                    aria-label={`Pilih ikon ${e}`}
                    aria-pressed={aktif}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-lg transition ${
                      aktif
                        ? "bg-teal-50 ring-2 ring-teal-500"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    {e}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="label">Warna</span>
            <div className="flex flex-wrap gap-2">
              {WARNA_PILIHAN.map((w) => {
                const aktif = form.warna.toLowerCase() === w.toLowerCase();
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, warna: w }))}
                    aria-label={`Pilih warna ${w}`}
                    aria-pressed={aktif}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:scale-110 ${
                      aktif ? "ring-2 ring-slate-900 ring-offset-2" : ""
                    }`}
                    style={{ backgroundColor: w }}
                  >
                    {aktif && <IconCheck className="h-4 w-4 text-white" />}
                  </button>
                );
              })}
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
            <button type="submit" disabled={menyimpan} className="btn btn-primary flex-1">
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Kategori"}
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
        judul="Hapus Kategori?"
        subjudul={
          hapusTujuan && jumlahPakai(hapusTujuan.id) > 0
            ? "Kategori ini masih dipakai."
            : "Tindakan ini tidak bisa dibatalkan."
        }
      >
        {hapusTujuan && (
          <div>
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
                style={{ backgroundColor: `${hapusTujuan.warna}1f` }}
              >
                {hapusTujuan.ikon}
              </span>
              <div>
                <p className="text-sm font-bold text-slate-800">{hapusTujuan.nama}</p>
                <p className="text-xs text-slate-500">{LABEL_JENIS[hapusTujuan.jenis]}</p>
              </div>
            </div>

            {jumlahPakai(hapusTujuan.id) > 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Kategori ini dipakai oleh{" "}
                  <strong>{jumlahTransaksi.get(hapusTujuan.id) ?? 0} transaksi</strong> dan{" "}
                  <strong>{jumlahAnggaran.get(hapusTujuan.id) ?? 0} anggaran</strong>. Hapus atau
                  pindahkan data tersebut ke kategori lain dulu sebelum menghapus kategori ini.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                Kategori ini belum dipakai transaksi maupun anggaran, jadi aman untuk dihapus.
              </p>
            )}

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
                disabled={menghapus || jumlahPakai(hapusTujuan.id) > 0}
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

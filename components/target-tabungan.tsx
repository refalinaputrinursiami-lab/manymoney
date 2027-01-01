"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { hapusTarget, simpanTarget } from "@/app/actions/target";
import type { TargetTabungan } from "@/lib/tipe";
import {
  formatAngka,
  formatAngkaInput,
  formatRupiah,
  formatTanggal,
  parseAngkaInput,
  persenFormat,
  tanggalHariIniWIB,
} from "@/lib/format";
import { Modal } from "@/components/modal";
import { Toast, useNotif } from "@/components/toast";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconFlag,
  IconPencil,
  IconPlus,
  IconTarget,
  IconTrash,
} from "@/components/icons";

type Props = {
  goals: TargetTabungan[];
  tautanKelola?: boolean;
};

type FormTarget = {
  id?: string;
  nama: string;
  target_nominal: string;
  terkumpul: string;
  target_tanggal: string;
  ikon: string;
  warna: string;
  catatan: string;
};

const IKON_PILIHAN = [
  "🎯",
  "🏠",
  "🚗",
  "💍",
  "🎓",
  "✈️",
  "🏥",
  "💻",
  "📱",
  "🛡️",
  "👶",
  "🎁",
  "💰",
  "🏝️",
  "📈",
  "🎸",
];

const WARNA_PILIHAN = [
  "#0d9488",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#16a34a",
  "#64748b",
];

function formKosong(): FormTarget {
  return {
    nama: "",
    target_nominal: "",
    terkumpul: "",
    target_tanggal: "",
    ikon: "🎯",
    warna: "#0d9488",
    catatan: "",
  };
}

export function TargetTabunganSection({ goals, tautanKelola = false }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();
  const [modalBuka, setModalBuka] = useState(false);
  const [form, setForm] = useState<FormTarget>(formKosong);
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hapusTujuan, setHapusTujuan] = useState<TargetTabungan | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  function bukaTambah() {
    setForm(formKosong());
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(g: TargetTabungan) {
    setForm({
      id: g.id,
      nama: g.nama,
      target_nominal: formatAngka(g.target_nominal),
      terkumpul: g.terkumpul > 0 ? formatAngka(g.terkumpul) : "",
      target_tanggal: g.target_tanggal ?? "",
      ikon: g.ikon,
      warna: g.warna,
      catatan: g.catatan,
    });
    setErrorForm("");
    setModalBuka(true);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    if (!form.nama.trim()) {
      setErrorForm("Nama target wajib diisi.");
      return;
    }
    const targetNominal = parseAngkaInput(form.target_nominal);
    if (targetNominal <= 0) {
      setErrorForm("Target nominal harus lebih dari 0.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanTarget({
      id: form.id,
      nama: form.nama,
      target_nominal: targetNominal,
      terkumpul: parseAngkaInput(form.terkumpul),
      target_tanggal: form.target_tanggal,
      ikon: form.ikon,
      warna: form.warna,
      catatan: form.catatan,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }

    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Target tabungan tersimpan.");
    router.refresh();
  }

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    setMenghapus(true);
    const hasil = await hapusTarget(hapusTujuan.id);
    setMenghapus(false);
    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Target tabungan dihapus.");
    router.refresh();
  }

  return (
    <section className="kartu p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Target Tabungan</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Garis finish tiap target bisa kamu ubah kapan saja.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tautanKelola && (
            <Link
              href="/wishlist?tab=target"
              className="flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
            >
              Kelola <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <button type="button" onClick={bukaTambah} className="btn btn-soft py-2 text-xs">
            <IconPlus className="h-3.5 w-3.5" />
            Tambah
          </button>
        </div>
      </div>

      {goals.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
            <IconTarget className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada target tabungan</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
            Buat target seperti dana darurat, DP rumah, atau dana pensiun. Lengkapi dengan garis
            finish nominal dan tanggalnya.
          </p>
          <button type="button" onClick={bukaTambah} className="btn btn-primary mt-4 py-2 text-xs">
            <IconPlus className="h-3.5 w-3.5" />
            Buat target pertama
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((g) => {
            const persen = g.target_nominal > 0 ? (g.terkumpul / g.target_nominal) * 100 : 0;
            const tercapai = g.terkumpul >= g.target_nominal;
            const sisa = Math.max(0, g.target_nominal - g.terkumpul);
            return (
              <div
                key={g.id}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                    style={{ backgroundColor: `${g.warna}1f` }}
                    aria-hidden="true"
                  >
                    {g.ikon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{g.nama}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {g.target_tanggal ? `Target ${formatTanggal(g.target_tanggal)}` : "Tanpa tenggat"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => bukaEdit(g)}
                      aria-label={`Ubah target ${g.nama}`}
                      title="Ubah target"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    >
                      <IconPencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTujuan(g)}
                      aria-label={`Hapus target ${g.nama}`}
                      title="Hapus target"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold tabular-nums text-slate-900">
                      {formatRupiah(g.terkumpul)}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      dari target {formatRupiah(g.target_nominal)}
                    </p>
                  </div>
                  <span
                    className={`chip shrink-0 py-0.5 text-[10px] tabular-nums ${
                      tercapai ? "bg-emerald-50 text-emerald-700" : "bg-teal-50 text-teal-700"
                    }`}
                  >
                    {tercapai ? (
                      <>
                        <IconCheck className="h-3 w-3" /> Tercapai
                      </>
                    ) : (
                      persenFormat(persen)
                    )}
                  </span>
                </div>

                {/* Track + garis finish */}
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-2.5 rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, persen))}%`,
                        backgroundColor: tercapai ? "#10b981" : g.warna,
                      }}
                    />
                  </div>
                  <span
                    title={`Garis finish: ${formatRupiah(g.target_nominal)}`}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed ${
                      tercapai
                        ? "border-emerald-500 bg-emerald-50 text-emerald-600"
                        : "border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    <IconFlag className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className={tercapai ? "font-semibold text-emerald-600" : "text-slate-400"}>
                    {tercapai ? "Target tercapai! 🎉" : `Kurang ${formatRupiah(sisa)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => bukaEdit(g)}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Ubah target
                  </button>
                </div>

                {g.catatan && (
                  <p className="mt-2 line-clamp-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                    {g.catatan}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        buka={modalBuka}
        tutup={() => {
          if (!menyimpan) setModalBuka(false);
        }}
        judul={form.id ? "Ubah Target Tabungan" : "Tambah Target Tabungan"}
        subjudul="Atur nominal garis finish dan dana yang sudah terkumpul."
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          <div>
            <label htmlFor="target-nama" className="label">
              Nama Target
            </label>
            <input
              id="target-nama"
              type="text"
              className="input"
              placeholder="Contoh: Dana Darurat"
              maxLength={100}
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="target-nominal" className="label">
                Garis Finish / Target Nominal
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="target-nominal"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.target_nominal}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, target_nominal: formatAngkaInput(e.target.value) }))
                  }
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="target-terkumpul" className="label">
                Dana Terkumpul
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="target-terkumpul"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.terkumpul}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, terkumpul: formatAngkaInput(e.target.value) }))
                  }
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="target-tanggal" className="label">
              Target Tanggal <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              id="target-tanggal"
              type="date"
              className="input"
              min={tanggalHariIniWIB()}
              value={form.target_tanggal}
              onChange={(e) => setForm((f) => ({ ...f, target_tanggal: e.target.value }))}
            />
          </div>

          <div>
            <span className="label">Ikon</span>
            <div className="grid grid-cols-8 gap-1.5">
              {IKON_PILIHAN.map((ikon) => (
                <button
                  key={ikon}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, ikon }))}
                  aria-pressed={form.ikon === ikon}
                  className={`flex h-9 items-center justify-center rounded-lg text-lg transition ${
                    form.ikon === ikon
                      ? "bg-teal-50 ring-2 ring-teal-500"
                      : "bg-slate-50 hover:bg-slate-100"
                  }`}
                >
                  {ikon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label">Warna</span>
            <div className="flex flex-wrap gap-2">
              {WARNA_PILIHAN.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, warna: w }))}
                  aria-label={`Pilih warna ${w}`}
                  aria-pressed={form.warna.toLowerCase() === w}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition hover:scale-110 ${
                    form.warna.toLowerCase() === w ? "ring-2 ring-slate-900 ring-offset-2" : ""
                  }`}
                  style={{ backgroundColor: w }}
                >
                  {form.warna.toLowerCase() === w && <IconCheck className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="target-catatan" className="label">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="target-catatan"
              className="input min-h-[64px] resize-y"
              maxLength={300}
              placeholder="Contoh: sisihkan 20% gaji tiap bulan"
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
            <button type="submit" disabled={menyimpan} className="btn btn-primary flex-1">
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Target"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        buka={hapusTujuan !== null}
        tutup={() => {
          if (!menghapus) setHapusTujuan(null);
        }}
        judul="Hapus Target Tabungan?"
        subjudul="Tindakan ini tidak bisa dibatalkan."
      >
        {hapusTujuan && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-bold text-slate-800">{hapusTujuan.nama}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatRupiah(hapusTujuan.terkumpul)} dari {formatRupiah(hapusTujuan.target_nominal)}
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
    </section>
  );
}

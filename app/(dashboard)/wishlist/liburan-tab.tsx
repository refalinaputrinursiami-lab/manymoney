"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { hapusLiburan, simpanLiburan } from "@/app/actions/liburan";
import type { RencanaLiburan, StatusLiburan } from "@/lib/tipe";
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
  IconCalendar,
  IconPencil,
  IconPlane,
  IconPlus,
  IconTrash,
} from "@/components/icons";

type Props = {
  liburan: RencanaLiburan[];
};

type FormLiburan = {
  id?: string;
  nama: string;
  destinasi: string;
  estimasi_biaya: string;
  dana_terkumpul: string;
  target_tanggal: string;
  status: StatusLiburan;
  catatan: string;
};

const LABEL_STATUS: Record<StatusLiburan, string> = {
  rencana: "Rencana",
  menabung: "Sedang menabung",
  siap: "Siap berangkat",
  selesai: "Selesai",
};

const CHIP_STATUS: Record<StatusLiburan, string> = {
  rencana: "bg-slate-100 text-slate-600",
  menabung: "bg-sky-50 text-sky-700",
  siap: "bg-amber-50 text-amber-700",
  selesai: "bg-emerald-50 text-emerald-700",
};

function formKosong(): FormLiburan {
  return {
    nama: "",
    destinasi: "",
    estimasi_biaya: "",
    dana_terkumpul: "",
    target_tanggal: "",
    status: "rencana",
    catatan: "",
  };
}

export function LiburanTab({ liburan }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();

  const [filterStatus, setFilterStatus] = useState<"semua" | StatusLiburan>("semua");
  const [modalBuka, setModalBuka] = useState(false);
  const [form, setForm] = useState<FormLiburan>(formKosong);
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hapusTujuan, setHapusTujuan] = useState<RencanaLiburan | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  const ringkas = useMemo(() => {
    return liburan.reduce(
      (acc, l) => {
        acc.estimasi += l.estimasi_biaya;
        acc.terkumpul += l.dana_terkumpul;
        if (l.status !== "selesai") acc.aktif += 1;
        return acc;
      },
      { estimasi: 0, terkumpul: 0, aktif: 0 }
    );
  }, [liburan]);

  const terfilter = useMemo(() => {
    const data =
      filterStatus === "semua" ? liburan : liburan.filter((l) => l.status === filterStatus);
    return [...data].sort((a, b) => {
      if (a.target_tanggal && b.target_tanggal) {
        if (a.target_tanggal !== b.target_tanggal) return a.target_tanggal < b.target_tanggal ? -1 : 1;
      } else if (a.target_tanggal) return -1;
      else if (b.target_tanggal) return 1;
      return 0;
    });
  }, [liburan, filterStatus]);

  function bukaTambah() {
    setForm(formKosong());
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(l: RencanaLiburan) {
    setForm({
      id: l.id,
      nama: l.nama,
      destinasi: l.destinasi,
      estimasi_biaya: formatAngka(l.estimasi_biaya),
      dana_terkumpul: l.dana_terkumpul > 0 ? formatAngka(l.dana_terkumpul) : "",
      target_tanggal: l.target_tanggal ?? "",
      status: l.status,
      catatan: l.catatan,
    });
    setErrorForm("");
    setModalBuka(true);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    if (!form.nama.trim()) {
      setErrorForm("Nama rencana liburan wajib diisi.");
      return;
    }
    const estimasi = parseAngkaInput(form.estimasi_biaya);
    if (estimasi <= 0) {
      setErrorForm("Estimasi biaya harus lebih dari 0.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanLiburan({
      id: form.id,
      nama: form.nama,
      destinasi: form.destinasi,
      estimasi_biaya: estimasi,
      dana_terkumpul: parseAngkaInput(form.dana_terkumpul),
      target_tanggal: form.target_tanggal,
      status: form.status,
      catatan: form.catatan,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }
    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Rencana liburan tersimpan.");
    router.refresh();
  }

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    setMenghapus(true);
    const hasil = await hapusLiburan(hapusTujuan.id);
    setMenghapus(false);
    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Rencana liburan dihapus.");
    router.refresh();
  }

  const tabStatus: { nilai: "semua" | StatusLiburan; label: string }[] = [
    { nilai: "semua", label: "Semua" },
    { nilai: "rencana", label: "Rencana" },
    { nilai: "menabung", label: "Menabung" },
    { nilai: "siap", label: "Siap" },
    { nilai: "selesai", label: "Selesai" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Rencana</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900">{ringkas.aktif}</p>
          <p className="text-[11px] text-slate-400">rencana aktif</p>
        </div>
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Estimasi
          </p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-slate-900 sm:text-lg">
            {formatRupiah(ringkas.estimasi)}
          </p>
        </div>
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Dana Terkumpul
          </p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-teal-700 sm:text-lg">
            {formatRupiah(ringkas.terkumpul)}
          </p>
        </div>
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Kurang</p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-rose-600 sm:text-lg">
            {formatRupiah(Math.max(0, ringkas.estimasi - ringkas.terkumpul))}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabStatus.map((t) => {
            const aktif = filterStatus === t.nilai;
            return (
              <button
                key={t.nilai}
                type="button"
                onClick={() => setFilterStatus(t.nilai)}
                aria-pressed={aktif}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  aktif
                    ? "bg-teal-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={bukaTambah} className="btn btn-primary py-2">
          <IconPlus className="h-4 w-4" />
          Tambah Rencana Liburan
        </button>
      </div>

      {liburan.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
            <IconPlane className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-slate-800">Belum ada rencana liburan</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Rencanakan liburan impianmu dan kumpulkan dananya bertahap. Nominalnya akan tampil
            terpisah di dashboard.
          </p>
          <button type="button" onClick={bukaTambah} className="btn btn-primary mt-5">
            <IconPlus className="h-4 w-4" />
            Buat rencana liburan
          </button>
        </div>
      ) : terfilter.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-600">
            Belum ada rencana berstatus {LABEL_STATUS[filterStatus as StatusLiburan].toLowerCase()}
          </p>
          <button type="button" onClick={bukaTambah} className="btn btn-soft mt-4 py-2">
            <IconPlus className="h-4 w-4" /> Tambah rencana lain
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {terfilter.map((l) => {
            const persen =
              l.estimasi_biaya > 0 ? (l.dana_terkumpul / l.estimasi_biaya) * 100 : 0;
            const tercapai = l.dana_terkumpul >= l.estimasi_biaya;
            const sisa = Math.max(0, l.estimasi_biaya - l.dana_terkumpul);
            return (
              <div
                key={l.id}
                className="kartu flex flex-col p-4 transition hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                    <IconPlane className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{l.nama}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {l.destinasi || "Destinasi belum diisi"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => bukaEdit(l)}
                      aria-label={`Ubah rencana ${l.nama}`}
                      title="Ubah"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    >
                      <IconPencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTujuan(l)}
                      aria-label={`Hapus rencana ${l.nama}`}
                      title="Hapus"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className={`chip py-0.5 text-[10px] ${CHIP_STATUS[l.status]}`}>
                    {LABEL_STATUS[l.status]}
                  </span>
                  {l.target_tanggal && (
                    <span className="chip bg-slate-50 py-0.5 text-[10px] text-slate-500">
                      <IconCalendar className="h-3 w-3" />
                      {formatTanggal(l.target_tanggal)}
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-extrabold tabular-nums text-slate-900">
                        {formatRupiah(l.dana_terkumpul)}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        dari {formatRupiah(l.estimasi_biaya)}
                      </p>
                    </div>
                    <span
                      className={`chip shrink-0 py-0.5 text-[10px] tabular-nums ${
                        tercapai ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {persenFormat(persen)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        tercapai ? "bg-emerald-500" : "bg-sky-500"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, persen))}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {tercapai ? "Dana sudah cukup! 🎉" : `Kurang ${formatRupiah(sisa)}`}
                  </p>
                </div>

                {l.catatan && (
                  <p className="mt-3 line-clamp-2 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
                    {l.catatan}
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
        judul={form.id ? "Ubah Rencana Liburan" : "Tambah Rencana Liburan"}
        subjudul="Catat estimasi biaya dan dana yang sudah kamu sisihkan."
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lib-nama" className="label">
                Nama Rencana
              </label>
              <input
                id="lib-nama"
                type="text"
                className="input"
                placeholder="Contoh: Liburan Bali"
                maxLength={100}
                value={form.nama}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="lib-destinasi" className="label">
                Destinasi <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="lib-destinasi"
                type="text"
                className="input"
                placeholder="Contoh: Ubud, Bali"
                maxLength={120}
                value={form.destinasi}
                onChange={(e) => setForm((f) => ({ ...f, destinasi: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lib-estimasi" className="label">
                Estimasi Biaya
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="lib-estimasi"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.estimasi_biaya}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      estimasi_biaya: formatAngkaInput(e.target.value),
                    }))
                  }
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="lib-dana" className="label">
                Dana Terkumpul
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="lib-dana"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.dana_terkumpul}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      dana_terkumpul: formatAngkaInput(e.target.value),
                    }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lib-tanggal" className="label">
                Target Berangkat <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="lib-tanggal"
                type="date"
                className="input"
                min={tanggalHariIniWIB()}
                value={form.target_tanggal}
                onChange={(e) => setForm((f) => ({ ...f, target_tanggal: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="lib-status" className="label">
                Status
              </label>
              <select
                id="lib-status"
                className="input"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as StatusLiburan }))
                }
              >
                {(Object.keys(LABEL_STATUS) as StatusLiburan[]).map((s) => (
                  <option key={s} value={s}>
                    {LABEL_STATUS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="lib-catatan" className="label">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="lib-catatan"
              className="input min-h-[72px] resize-y"
              maxLength={500}
              placeholder="Contoh: 4 hari 3 malam, tiket pesawat + hotel"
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
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Rencana"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        buka={hapusTujuan !== null}
        tutup={() => {
          if (!menghapus) setHapusTujuan(null);
        }}
        judul="Hapus Rencana Liburan?"
        subjudul="Tindakan ini tidak bisa dibatalkan."
      >
        {hapusTujuan && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-bold text-slate-800">{hapusTujuan.nama}</p>
              <p className="mt-1 text-xs text-slate-500">
                {hapusText(hapusTujuan)}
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

function hapusText(l: RencanaLiburan): string {
  return `${formatRupiah(l.dana_terkumpul)} dari ${formatRupiah(l.estimasi_biaya)}`;
}

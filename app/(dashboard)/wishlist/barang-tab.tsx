"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { hapusWishlist, simpanWishlist } from "@/app/actions/wishlist";
import type { Prioritas, StatusWishlist, WishlistItem } from "@/lib/tipe";
import {
  formatAngka,
  formatAngkaInput,
  formatRupiah,
  formatTanggal,
  parseAngkaInput,
  persenFormat,
  tanggalHariIniWIB,
} from "@/lib/format";
import { kompresGambarKeBlob } from "@/lib/gambar";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/modal";
import { Toast, useNotif } from "@/components/toast";
import {
  IconAlert,
  IconCalendar,
  IconCamera,
  IconCheck,
  IconHeart,
  IconLink,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUpload,
} from "@/components/icons";

type Props = {
  userId: string;
  wishlist: WishlistItem[];
};

type FormBarang = {
  id?: string;
  nama: string;
  foto_url: string;
  estimasi_harga: string;
  link_produk: string;
  prioritas: Prioritas;
  target_tanggal: string;
  dana_terkumpul: string;
  catatan: string;
  status: StatusWishlist;
};

const LABEL_PRIORITAS: Record<Prioritas, string> = {
  rendah: "Rendah",
  sedang: "Sedang",
  tinggi: "Tinggi",
};

const CHIP_PRIORITAS: Record<Prioritas, string> = {
  rendah: "bg-slate-100 text-slate-600",
  sedang: "bg-amber-50 text-amber-700",
  tinggi: "bg-rose-50 text-rose-700",
};

const LABEL_STATUS: Record<StatusWishlist, string> = {
  wishlist: "Wishlist",
  menabung: "Sedang menabung",
  siap_dibeli: "Siap dibeli",
  sudah_dibeli: "Sudah dibeli",
};

const CHIP_STATUS: Record<StatusWishlist, string> = {
  wishlist: "bg-slate-100 text-slate-600",
  menabung: "bg-sky-50 text-sky-700",
  siap_dibeli: "bg-amber-50 text-amber-700",
  sudah_dibeli: "bg-emerald-50 text-emerald-700",
};

const CONTOH_BARANG = [
  "Laptop",
  "Handphone",
  "Kamera",
  "Sepatu",
  "Tas",
  "Peralatan rumah",
  "Barang elektronik",
];

function formKosong(): FormBarang {
  return {
    nama: "",
    foto_url: "",
    estimasi_harga: "",
    link_produk: "",
    prioritas: "sedang",
    target_tanggal: "",
    dana_terkumpul: "",
    catatan: "",
    status: "wishlist",
  };
}

function ekstensiDariBlob(blob: Blob): string {
  return blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
}

export function BarangTab({ userId, wishlist }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();
  const inputFotoRef = useRef<HTMLInputElement>(null);

  const [filterStatus, setFilterStatus] = useState<"semua" | StatusWishlist>("semua");
  const [filterPrioritas, setFilterPrioritas] = useState<"semua" | Prioritas>("semua");
  const [modalBuka, setModalBuka] = useState(false);
  const [form, setForm] = useState<FormBarang>(formKosong);
  const [pratinjauFoto, setPratinjauFoto] = useState("");
  const [mengunggahFoto, setMengunggahFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState("");
  const [errorForm, setErrorForm] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hapusTujuan, setHapusTujuan] = useState<WishlistItem | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  const ringkas = useMemo(() => {
    return wishlist.reduce(
      (acc, w) => {
        acc.estimasi += w.estimasi_harga;
        acc.terkumpul += w.dana_terkumpul;
        if (w.status === "siap_dibeli") acc.siap += 1;
        if (w.status !== "sudah_dibeli") acc.aktif += 1;
        return acc;
      },
      { estimasi: 0, terkumpul: 0, siap: 0, aktif: 0 }
    );
  }, [wishlist]);

  const terfilter = useMemo(() => {
    const data = wishlist.filter((w) => {
      if (filterStatus !== "semua" && w.status !== filterStatus) return false;
      if (filterPrioritas !== "semua" && w.prioritas !== filterPrioritas) return false;
      return true;
    });
    const urutanPrioritas: Record<Prioritas, number> = { tinggi: 0, sedang: 1, rendah: 2 };
    return [...data].sort((a, b) => {
      if (urutanPrioritas[a.prioritas] !== urutanPrioritas[b.prioritas]) {
        return urutanPrioritas[a.prioritas] - urutanPrioritas[b.prioritas];
      }
      if (a.target_tanggal && b.target_tanggal) {
        if (a.target_tanggal !== b.target_tanggal) {
          return a.target_tanggal < b.target_tanggal ? -1 : 1;
        }
      } else if (a.target_tanggal) return -1;
      else if (b.target_tanggal) return 1;
      return 0;
    });
  }, [wishlist, filterStatus, filterPrioritas]);

  function bukaTambah() {
    setForm(formKosong());
    setPratinjauFoto("");
    setErrorFoto("");
    setErrorForm("");
    setModalBuka(true);
  }

  function bukaEdit(w: WishlistItem) {
    setForm({
      id: w.id,
      nama: w.nama,
      foto_url: w.foto_url,
      estimasi_harga: formatAngka(w.estimasi_harga),
      link_produk: w.link_produk,
      prioritas: w.prioritas,
      target_tanggal: w.target_tanggal ?? "",
      dana_terkumpul: w.dana_terkumpul > 0 ? formatAngka(w.dana_terkumpul) : "",
      catatan: w.catatan,
      status: w.status,
    });
    setPratinjauFoto(w.foto_url);
    setErrorFoto("");
    setErrorForm("");
    setModalBuka(true);
  }

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorFoto("File harus berupa gambar (JPG, PNG, atau WebP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorFoto("Ukuran foto maksimal 15 MB.");
      return;
    }

    setErrorFoto("");
    const urlLokal = URL.createObjectURL(file);
    setPratinjauFoto(urlLokal);
    setMengunggahFoto(true);

    try {
      const blob = await kompresGambarKeBlob(file, 900, 0.82);
      const supabase = createClient();
      const namaFile = `${userId}/${crypto.randomUUID()}.${ekstensiDariBlob(blob)}`;
      const { error } = await supabase.storage.from("wishlist").upload(namaFile, blob, {
        contentType: "image/jpeg",
        upsert: false,
      });
      if (error) {
        setPratinjauFoto(form.foto_url);
        setErrorFoto("Gagal mengunggah foto. Coba lagi atau simpan tanpa foto.");
        return;
      }
      const { data } = supabase.storage.from("wishlist").getPublicUrl(namaFile);
      setForm((f) => ({ ...f, foto_url: data.publicUrl }));
    } catch {
      setPratinjauFoto(form.foto_url);
      setErrorFoto("Foto tidak bisa diproses. Coba foto lain.");
    } finally {
      setMengunggahFoto(false);
      URL.revokeObjectURL(urlLokal);
    }
  }

  function hapusFoto() {
    setForm((f) => ({ ...f, foto_url: "" }));
    setPratinjauFoto("");
    setErrorFoto("");
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm("");

    if (!form.nama.trim()) {
      setErrorForm("Nama barang wajib diisi.");
      return;
    }
    const harga = parseAngkaInput(form.estimasi_harga);
    if (harga <= 0) {
      setErrorForm("Estimasi harga harus lebih dari 0.");
      return;
    }
    if (form.link_produk.trim() && !/^https?:\/\//i.test(form.link_produk.trim())) {
      setErrorForm("Link produk harus diawali http:// atau https://");
      return;
    }
    if (mengunggahFoto) {
      setErrorForm("Tunggu foto selesai diunggah.");
      return;
    }

    setMenyimpan(true);
    const hasil = await simpanWishlist({
      id: form.id,
      nama: form.nama,
      foto_url: form.foto_url,
      estimasi_harga: harga,
      link_produk: form.link_produk,
      prioritas: form.prioritas,
      target_tanggal: form.target_tanggal,
      dana_terkumpul: parseAngkaInput(form.dana_terkumpul),
      catatan: form.catatan,
      status: form.status,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setErrorForm(hasil.pesan);
      return;
    }
    setModalBuka(false);
    tampilkan("sukses", hasil.pesan ?? "Barang wishlist tersimpan.");
    router.refresh();
  }

  async function konfirmasiHapus() {
    if (!hapusTujuan) return;
    setMenghapus(true);
    const hasil = await hapusWishlist(hapusTujuan.id);
    setMenghapus(false);
    if (!hasil.ok) {
      tampilkan("error", hasil.pesan);
      setHapusTujuan(null);
      return;
    }
    setHapusTujuan(null);
    tampilkan("sukses", hasil.pesan ?? "Barang wishlist dihapus.");
    router.refresh();
  }

  const tabStatus: { nilai: "semua" | StatusWishlist; label: string }[] = [
    { nilai: "semua", label: "Semua" },
    { nilai: "wishlist", label: "Wishlist" },
    { nilai: "menabung", label: "Menabung" },
    { nilai: "siap_dibeli", label: "Siap dibeli" },
    { nilai: "sudah_dibeli", label: "Sudah dibeli" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kartu p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Barang</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900">{ringkas.aktif}</p>
          <p className="text-[11px] text-slate-400">belum dibeli</p>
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
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Siap Dibeli
          </p>
          <p className="mt-1 text-lg font-extrabold text-amber-600">{ringkas.siap}</p>
          <p className="text-[11px] text-slate-400">barang</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
          <select
            aria-label="Filter prioritas"
            className="input w-auto py-1.5 pl-3 pr-8 text-xs font-semibold"
            value={filterPrioritas}
            onChange={(e) => setFilterPrioritas(e.target.value as "semua" | Prioritas)}
          >
            <option value="semua">Semua prioritas</option>
            {(Object.keys(LABEL_PRIORITAS) as Prioritas[]).map((p) => (
              <option key={p} value={p}>
                Prioritas {LABEL_PRIORITAS[p].toLowerCase()}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={bukaTambah} className="btn btn-primary py-2">
          <IconPlus className="h-4 w-4" />
          Tambah Barang
        </button>
      </div>

      {wishlist.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <IconHeart className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-bold text-slate-800">Wishlist masih kosong</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Catat barang impianmu seperti laptop, handphone, kamera, sepatu, tas, peralatan rumah,
            atau barang elektronik. Simpan foto, link produk, prioritas, dan dana yang sudah
            terkumpul.
          </p>
          <button type="button" onClick={bukaTambah} className="btn btn-primary mt-5">
            <IconPlus className="h-4 w-4" />
            Tambah barang pertama
          </button>
        </div>
      ) : terfilter.length === 0 ? (
        <div className="kartu flex flex-col items-center px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-600">
            Tidak ada barang sesuai filter yang dipilih.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterStatus("semua");
              setFilterPrioritas("semua");
            }}
            className="btn btn-soft mt-4 py-2"
          >
            Tampilkan semua
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {terfilter.map((w) => {
            const persen = w.estimasi_harga > 0 ? (w.dana_terkumpul / w.estimasi_harga) * 100 : 0;
            const tercapai = w.dana_terkumpul >= w.estimasi_harga;
            const sisa = Math.max(0, w.estimasi_harga - w.dana_terkumpul);
            return (
              <div key={w.id} className="kartu flex flex-col overflow-hidden transition hover:shadow-md">
                <div className="relative h-40 w-full bg-slate-100">
                  {w.foto_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={w.foto_url}
                      alt={`Foto ${w.nama}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-300">
                      <IconCamera className="h-10 w-10" />
                    </div>
                  )}
                  <span
                    className={`chip absolute left-3 top-3 py-0.5 text-[10px] shadow-sm ${CHIP_STATUS[w.status]}`}
                  >
                    {LABEL_STATUS[w.status]}
                  </span>
                  <span
                    className={`chip absolute right-3 top-3 py-0.5 text-[10px] shadow-sm ${CHIP_PRIORITAS[w.prioritas]}`}
                  >
                    Prioritas {LABEL_PRIORITAS[w.prioritas].toLowerCase()}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-slate-900">{w.nama}</h3>
                      {w.link_produk && (
                        <a
                          href={w.link_produk}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-[11px] font-semibold text-teal-700 hover:underline"
                        >
                          <IconLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">Lihat link produk</span>
                        </a>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => bukaEdit(w)}
                        aria-label={`Ubah barang ${w.nama}`}
                        title="Ubah"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                      >
                        <IconPencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setHapusTujuan(w)}
                        aria-label={`Hapus barang ${w.nama}`}
                        title="Hapus"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <IconTrash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {w.target_tanggal && (
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <IconCalendar className="h-3 w-3" />
                      Target beli {formatTanggal(w.target_tanggal)}
                    </p>
                  )}

                  <div className="mt-3">
                    <div className="flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-extrabold tabular-nums text-slate-900">
                          {formatRupiah(w.dana_terkumpul)}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          dari {formatRupiah(w.estimasi_harga)}
                        </p>
                      </div>
                      <span
                        className={`chip shrink-0 py-0.5 text-[10px] tabular-nums ${
                          tercapai ? "bg-emerald-50 text-emerald-700" : "bg-teal-50 text-teal-700"
                        }`}
                      >
                        {tercapai ? (
                          <>
                            <IconCheck className="h-3 w-3" /> Cukup
                          </>
                        ) : (
                          persenFormat(persen)
                        )}
                      </span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-slate-100">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          tercapai ? "bg-emerald-500" : "bg-teal-500"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, persen))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {tercapai ? "Dana sudah cukup untuk membeli! 🎉" : `Kurang ${formatRupiah(sisa)}`}
                    </p>
                  </div>

                  {w.catatan && (
                    <p className="mt-3 line-clamp-2 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
                      {w.catatan}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        buka={modalBuka}
        tutup={() => {
          if (!menyimpan && !mengunggahFoto) setModalBuka(false);
        }}
        judul={form.id ? "Ubah Barang Wishlist" : "Tambah Barang Wishlist"}
        subjudul="Lengkapi detail barang impianmu. Foto dan link produk membantumu mengingat pilihannya."
        lebar="max-w-lg"
      >
        <form onSubmit={kirim} className="space-y-4" noValidate>
          {errorForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorForm}</span>
            </div>
          )}

          <div>
            <label htmlFor="wish-nama" className="label">
              Nama Barang
            </label>
            <input
              id="wish-nama"
              type="text"
              className="input"
              placeholder="Contoh: Laptop, Handphone, Kamera"
              maxLength={100}
              list="contoh-barang-wishlist"
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              required
            />
            <datalist id="contoh-barang-wishlist">
              {CONTOH_BARANG.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <span className="label">Foto Barang</span>
            <div className="flex items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {pratinjauFoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pratinjauFoto} alt="Pratinjau foto barang" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-slate-300">
                    <IconCamera className="h-6 w-6" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  ref={inputFotoRef}
                  id="wish-foto"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={pilihFoto}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => inputFotoRef.current?.click()}
                    disabled={mengunggahFoto}
                    className="btn btn-outline px-3 py-2 text-xs"
                  >
                    {mengunggahFoto ? (
                      "Mengunggah..."
                    ) : (
                      <>
                        <IconUpload className="h-3.5 w-3.5" />
                        {pratinjauFoto ? "Ganti foto" : "Pilih / Ambil foto"}
                      </>
                    )}
                  </button>
                  {pratinjauFoto && !mengunggahFoto && (
                    <button
                      type="button"
                      onClick={hapusFoto}
                      className="btn btn-danger px-3 py-2 text-xs"
                    >
                      Hapus foto
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  JPG, PNG, atau WebP. Foto otomatis dikompres sebelum diunggah.
                </p>
                {errorFoto && <p className="text-xs font-medium text-rose-600">{errorFoto}</p>}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wish-harga" className="label">
                Estimasi Harga
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="wish-harga"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.estimasi_harga}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, estimasi_harga: formatAngkaInput(e.target.value) }))
                  }
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="wish-dana" className="label">
                Nominal Dana Terkumpul
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  id="wish-dana"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="input pl-9 font-semibold tabular-nums"
                  placeholder="0"
                  value={form.dana_terkumpul}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dana_terkumpul: formatAngkaInput(e.target.value) }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wish-prioritas" className="label">
                Prioritas Pembelian
              </label>
              <select
                id="wish-prioritas"
                className="input"
                value={form.prioritas}
                onChange={(e) =>
                  setForm((f) => ({ ...f, prioritas: e.target.value as Prioritas }))
                }
              >
                {(Object.keys(LABEL_PRIORITAS) as Prioritas[]).map((p) => (
                  <option key={p} value={p}>
                    {LABEL_PRIORITAS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wish-status" className="label">
                Status
              </label>
              <select
                id="wish-status"
                className="input"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as StatusWishlist }))
                }
              >
                {(Object.keys(LABEL_STATUS) as StatusWishlist[]).map((s) => (
                  <option key={s} value={s}>
                    {LABEL_STATUS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wish-tanggal" className="label">
                Target Tanggal Pembelian{" "}
                <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="wish-tanggal"
                type="date"
                className="input"
                min={tanggalHariIniWIB()}
                value={form.target_tanggal}
                onChange={(e) => setForm((f) => ({ ...f, target_tanggal: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="wish-link" className="label">
                Link Produk / Toko <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="wish-link"
                type="url"
                className="input"
                placeholder="https://..."
                maxLength={500}
                value={form.link_produk}
                onChange={(e) => setForm((f) => ({ ...f, link_produk: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="wish-catatan" className="label">
              Catatan Tambahan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="wish-catatan"
              className="input min-h-[64px] resize-y"
              maxLength={500}
              placeholder="Contoh: warna silver, 16GB RAM, beli saat promo"
              value={form.catatan}
              onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalBuka(false)}
              disabled={menyimpan || mengunggahFoto}
              className="btn btn-outline flex-1"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={menyimpan || mengunggahFoto}
              className="btn btn-primary flex-1"
            >
              {menyimpan ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Barang"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        buka={hapusTujuan !== null}
        tutup={() => {
          if (!menghapus) setHapusTujuan(null);
        }}
        judul="Hapus Barang Wishlist?"
        subjudul="Tindakan ini tidak bisa dibatalkan."
      >
        {hapusTujuan && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-bold text-slate-800">{hapusTujuan.nama}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatRupiah(hapusTujuan.dana_terkumpul)} dari{" "}
                {formatRupiah(hapusTujuan.estimasi_harga)}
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

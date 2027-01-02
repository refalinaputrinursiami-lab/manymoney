"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { simpanStruk } from "@/app/actions/struk";
import type { Kategori } from "@/lib/tipe";
import {
  formatAngkaInput,
  formatRupiah,
  parseAngkaInput,
  tanggalHariIniWIB,
} from "@/lib/format";
import { siapkanGambarStruk } from "@/lib/gambar";
import {
  gabungkanHasilStruk,
  parseStruk,
  parseTanggalStruk,
  tebakKategori,
  type JenisPenyesuaianStruk,
  type RincianStruk,
} from "@/lib/struk";
import { Toast, useNotif } from "@/components/toast";
import {
  IconAlert,
  IconCamera,
  IconCheck,
  IconPlus,
  IconReceipt,
  IconSparkles,
  IconTrash,
  IconUpload,
} from "@/components/icons";

type Props = {
  kategori: Kategori[];
  hariIni: string;
};

type BarisItem = {
  key: string;
  nama: string;
  jumlah: string; // terformat, mis. "12.500" (selalu positif; lihat `negatif`)
  category_id: string;
  dipilih: boolean;
  otomatis: boolean;
  negatif?: boolean;
  penyesuaian?: JenisPenyesuaianStruk;
};

function labelPenyesuaian(jenis: JenisPenyesuaianStruk): string {
  if (jenis === "diskon") return "Diskon (mengurangi total)";
  if (jenis === "pajak") return "Pajak";
  if (jenis === "service") return "Service";
  if (jenis === "biaya") return "Biaya tambahan";
  return "Pembulatan";
}

function nilaiBaris(item: BarisItem): number {
  return (item.negatif ? -1 : 1) * parseAngkaInput(item.jumlah);
}

type TesseractWorker = {
  recognize: (gambar: string) => Promise<{ data: { text: string; confidence?: number } }>;
  setParameters: (parameter: Record<string, string | number | boolean>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};

function skorKualitasStruk(hasil: ReturnType<typeof parseStruk>): number {
  let skor = 0;
  if (hasil.merchant && /[A-Za-z]{3,}/.test(hasil.merchant)) skor += 1;
  if (hasil.total && hasil.total >= 100) skor += 1;
  for (const item of hasil.items) {
    if (item.jumlah >= 100) skor += 1;
    if (/[A-Za-z]{3,}/.test(item.nama) && /[aAiIuUeEoO]/.test(item.nama)) skor += 1;
    if (/[=|<>^~{}[\]\\]/.test(item.nama)) skor -= 1;
  }
  if (hasil.items.length >= 2) skor += 1;
  return skor;
}

type TesseractGlobal = {
  createWorker: (
    bahasa: string,
    oem?: number,
    opsi?: { logger?: (m: { status: string; progress: number }) => void }
  ) => Promise<TesseractWorker>;
};

const URL_TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";

function muatTesseract(): Promise<TesseractGlobal> {
  const sudahAda = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
  if (sudahAda) return Promise.resolve(sudahAda);

  return new Promise((resolve, reject) => {
    const skripLama = document.querySelector<HTMLScriptElement>(
      `script[data-tesseract="1"]`
    );
    const selesai = () => {
      const global = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
      if (global) resolve(global);
      else reject(new Error("Mesin OCR gagal dimuat."));
    };
    const gagal = () => {
      // Buang script yang gagal supaya percobaan berikutnya memuat ulang dari awal.
      document
        .querySelectorAll('script[data-tesseract="1"]')
        .forEach((el) => el.remove());
      reject(new Error("Mesin OCR gagal dimuat. Periksa koneksi internet."));
    };

    if (skripLama) {
      skripLama.addEventListener("load", selesai, { once: true });
      skripLama.addEventListener("error", gagal, { once: true });
      return;
    }

    const skrip = document.createElement("script");
    skrip.src = URL_TESSERACT;
    skrip.async = true;
    skrip.dataset.tesseract = "1";
    skrip.addEventListener("load", selesai, { once: true });
    skrip.addEventListener("error", gagal, { once: true });
    document.head.appendChild(skrip);
  });
}

function labelProgres(status: string, progress: number): string {
  const persen = Math.round((progress || 0) * 100);
  if (status.includes("loading tesseract core")) return "Memuat mesin OCR...";
  if (status.includes("initializing tesseract")) return "Menyiapkan mesin OCR...";
  if (status.includes("loading language")) return `Memuat kamus bahasa... ${persen}%`;
  if (status.includes("initializing api")) return "Menyiapkan pembaca struk...";
  if (status.includes("recognizing text")) return `Membaca teks struk... ${persen}%`;
  return "Memproses struk...";
}

let urutanBaris = 0;
function kunciBaris(): string {
  urutanBaris += 1;
  return `item-${Date.now()}-${urutanBaris}`;
}

export function ScanStrukKlien({ kategori, hariIni }: Props) {
  const router = useRouter();
  const { notif, tampilkan } = useNotif();
  const inputKameraRef = useRef<HTMLInputElement>(null);
  const inputGaleriRef = useRef<HTMLInputElement>(null);

  const kategoriPengeluaran = useMemo(
    () => kategori.filter((k) => k.jenis === "pengeluaran"),
    [kategori]
  );
  const petaKategori = useMemo(() => {
    const map = new Map<string, Kategori>();
    for (const k of kategoriPengeluaran) map.set(k.id, k);
    return map;
  }, [kategoriPengeluaran]);

  const [pratinjau, setPratinjau] = useState("");
  const [namaFile, setNamaFile] = useState("");
  const [memindai, setMemindai] = useState(false);
  const [progres, setProgres] = useState("");
  const [error, setError] = useState("");
  const [teksOcr, setTeksOcr] = useState("");
  const [sudahScan, setSudahScan] = useState(false);
  const [merchant, setMerchant] = useState("");
  const [totalStruk, setTotalStruk] = useState<number | null>(null);
  const [rincianStruk, setRincianStruk] = useState<RincianStruk | null>(null);
  const [tanggal, setTanggal] = useState(hariIni);
  const [items, setItems] = useState<BarisItem[]>([]);
  const [menyimpan, setMenyimpan] = useState(false);
  const [tersimpan, setTersimpan] = useState(0);

  const terpilih = useMemo(() => items.filter((i) => i.dipilih), [items]);
  const totalTerpilih = useMemo(
    () => terpilih.reduce((s, i) => s + nilaiBaris(i), 0),
    [terpilih]
  );
  const totalSemuaItem = useMemo(
    () => items.reduce((s, i) => s + nilaiBaris(i), 0),
    [items]
  );
  const selisihTotal =
    totalStruk !== null && totalStruk > 0 ? totalSemuaItem - totalStruk : null;
  const rincianTeks = useMemo(() => {
    if (!rincianStruk) return "";
    const bagian: string[] = [];
    if (rincianStruk.subtotal !== null) {
      bagian.push(`Subtotal ${formatRupiah(rincianStruk.subtotal)}`);
    }
    if (rincianStruk.service > 0) {
      bagian.push(`Service ${formatRupiah(rincianStruk.service)}`);
    }
    if (rincianStruk.pajak > 0) {
      bagian.push(`Pajak ${formatRupiah(rincianStruk.pajak)}`);
    }
    if (rincianStruk.biaya > 0) {
      bagian.push(`Biaya ${formatRupiah(rincianStruk.biaya)}`);
    }
    if (rincianStruk.diskon > 0) {
      bagian.push(`Diskon −${formatRupiah(rincianStruk.diskon)}`);
    }
    if (rincianStruk.pembulatan !== 0) {
      const tanda = rincianStruk.pembulatan < 0 ? "−" : "";
      bagian.push(`Pembulatan ${tanda}${formatRupiah(Math.abs(rincianStruk.pembulatan))}`);
    }
    return bagian.join(" · ");
  }, [rincianStruk]);

  function resetHasil() {
    setSudahScan(false);
    setItems([]);
    setTeksOcr("");
    setMerchant("");
    setTotalStruk(null);
    setRincianStruk(null);
    setError("");
    setTersimpan(0);
  }

  async function pilihFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("File harus berupa foto (JPG, PNG, atau WebP).");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("Ukuran foto maksimal 20 MB.");
      return;
    }

    resetHasil();
    setNamaFile(file.name);
    const url = URL.createObjectURL(file);
    setPratinjau(url);
    await pindaiStruk(file);
  }

  async function pindaiStruk(file: File) {
    if (kategoriPengeluaran.length === 0) {
      setError("Belum ada kategori pengeluaran. Tambahkan dulu di menu Kategori.");
      return;
    }

    setMemindai(true);
    setError("");
    setProgres("Menyiapkan foto struk...");
    let worker: TesseractWorker | null = null;

    try {
      const Tesseract = await muatTesseract();
      worker = await Tesseract.createWorker("ind+eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text" && m.progress < 1) {
            setProgres(labelProgres(m.status, m.progress));
          } else if (
            m.status === "loading tesseract core" ||
            m.status === "loading language traineddata" ||
            m.status === "initializing api" ||
            m.status === "initializing tesseract"
          ) {
            setProgres(labelProgres(m.status, m.progress));
          }
        },
      });
      await worker.setParameters({
        tessedit_pageseg_mode: "6",
        preserve_interword_spaces: "1",
      });

      // Dua pass preprocessing: "lembut" mempertahankan huruf tipis, "lokal"
      // menonjolkan teks di area bayangan. Hasil parse keduanya digabung supaya
      // item yang terlewat di satu pass tetap terbaca.
      const bacaDuaPass = async (
        w: TesseractWorker,
        rotasi: 0 | 90 | 180 | 270
      ) => {
        setProgres(
          rotasi === 0 ? "Memperjelas foto struk..." : `Mencoba memutar foto ${rotasi}°...`
        );
        const gambarLembut = await siapkanGambarStruk(file, {
          maxSisi: 2000,
          rotasi,
          gaya: "lembut",
        });
        setProgres("Membaca teks struk...");
        const hasilLembut = await w.recognize(gambarLembut);
        const teksLembut = hasilLembut.data.text ?? "";
        const parseLembut = parseStruk(teksLembut);

        const gambarLokal = await siapkanGambarStruk(file, {
          maxSisi: 2000,
          rotasi,
          gaya: "lokal",
        });
        const hasilLokal = await w.recognize(gambarLokal);
        const teksLokal = hasilLokal.data.text ?? "";
        const parseLokal = parseStruk(teksLokal);

        const gabungan = gabungkanHasilStruk(parseLembut, parseLokal);
        const teks =
          skorKualitasStruk(parseLembut) >= skorKualitasStruk(parseLokal)
            ? teksLembut
            : teksLokal;
        return {
          parsed: gabungan,
          teks,
          skor: skorKualitasStruk(gabungan),
          conf: Math.max(
            hasilLembut.data.confidence ?? 0,
            hasilLokal.data.confidence ?? 0
          ),
        };
      };

      let hasil = await bacaDuaPass(worker, 0);
      let teksTerbaik = hasil.teks;
      let parsed = hasil.parsed;
      let skorTerbaik = hasil.skor;
      let confTerbaik = hasil.conf;

      // Kalau hasilnya kosong / tampak kacau (mis. foto miring atau terbalik),
      // coba beberapa sudut rotasi lalu pilih hasil yang paling meyakinkan.
      if (parsed.items.length === 0 || skorTerbaik < 4) {
        for (const rotasi of [90, 180, 270] as const) {
          hasil = await bacaDuaPass(worker, rotasi);
          if (
            hasil.skor > skorTerbaik ||
            (hasil.skor === skorTerbaik && hasil.conf > confTerbaik)
          ) {
            parsed = hasil.parsed;
            teksTerbaik = hasil.teks;
            skorTerbaik = hasil.skor;
            confTerbaik = hasil.conf;
          }
          if (skorTerbaik >= 4) break;
        }
      }

      setTeksOcr(teksTerbaik);
      setMerchant(parsed.merchant);
      setTotalStruk(parsed.total);
      setRincianStruk(parsed.rincian);
      const tanggalTerdeteksi = parseTanggalStruk(teksTerbaik);
      if (tanggalTerdeteksi) setTanggal(tanggalTerdeteksi);

      // Pajak / service / biaya mengikuti kategori yang paling banyak dipakai item.
      const konteksMerchant = parsed.merchant ? `${parsed.merchant} ` : "";
      const hitungKategori = new Map<string, number>();
      for (const item of parsed.items) {
        if (item.penyesuaian) continue;
        const id = tebakKategori(konteksMerchant + item.nama, kategoriPengeluaran);
        hitungKategori.set(id, (hitungKategori.get(id) ?? 0) + 1);
      }
      let kategoriDominan = "";
      let jumlahTerbanyak = 0;
      for (const [id, jumlah] of hitungKategori) {
        if (jumlah > jumlahTerbanyak) {
          jumlahTerbanyak = jumlah;
          kategoriDominan = id;
        }
      }

      const baris: BarisItem[] = parsed.items.map((item) => {
        const negatif = item.jumlah < 0;
        const kategoriOtomatis = tebakKategori(
          konteksMerchant + item.nama,
          kategoriPengeluaran
        );
        return {
          key: kunciBaris(),
          nama: item.nama,
          jumlah: formatAngkaInput(String(Math.abs(Math.round(item.jumlah)))),
          category_id:
            item.penyesuaian && kategoriDominan ? kategoriDominan : kategoriOtomatis,
          dipilih: true,
          otomatis: true,
          negatif,
          penyesuaian: item.penyesuaian,
        };
      });
      setItems(baris);
      setSudahScan(true);

      if (baris.length === 0) {
        setError(
          "Tidak ada item yang terbaca dari struk. Coba foto lebih terang dan jelas, atau tambah item manual di bawah."
        );
      }
    } catch {
      setError(
        "Gagal membaca struk. Pastikan koneksi internet stabil, foto tidak buram, lalu coba lagi."
      );
      setSudahScan(true);
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // abaikan
        }
      }
      setMemindai(false);
      setProgres("");
    }
  }

  function ubahItem(key: string, perubahan: Partial<BarisItem>) {
    setItems((daftar) =>
      daftar.map((i) => (i.key === key ? { ...i, ...perubahan } : i))
    );
  }

  function tambahItemManual() {
    setItems((daftar) => [
      ...daftar,
      {
        key: kunciBaris(),
        nama: "",
        jumlah: "",
        category_id:
          kategoriPengeluaran.find((k) => /pengeluaran\s*lain|lainnya/i.test(k.nama))?.id ??
          kategoriPengeluaran[0]?.id ??
          "",
        dipilih: true,
        otomatis: false,
      },
    ]);
    setSudahScan(true);
  }

  function hapusItem(key: string) {
    setItems((daftar) => daftar.filter((i) => i.key !== key));
  }

  async function simpan() {
    setError("");
    if (terpilih.length === 0) {
      setError("Pilih minimal satu item untuk disimpan.");
      return;
    }
    if (!tanggal) {
      setError("Tanggal struk wajib diisi.");
      return;
    }

    const positif: {
      nama: string;
      category_id: string;
      jumlah: number;
      kenaDiskon: boolean;
    }[] = [];
    let totalDiskon = 0;
    for (const item of terpilih) {
      const nama = item.nama.trim();
      const jumlah = parseAngkaInput(item.jumlah);
      if (!nama) {
        setError("Masih ada item terpilih yang namanya kosong.");
        return;
      }
      if (jumlah <= 0) {
        setError(`Jumlah untuk "${nama}" harus lebih dari 0.`);
        return;
      }
      if (item.negatif) {
        totalDiskon += jumlah;
        continue;
      }
      if (!item.category_id || !petaKategori.has(item.category_id)) {
        setError(`Pilih kategori pengeluaran untuk "${nama}".`);
        return;
      }
      positif.push({
        nama,
        category_id: item.category_id,
        jumlah,
        // Diskon hanya mengurangi harga barang, bukan baris pajak/service.
        kenaDiskon: !item.penyesuaian,
      });
    }
    if (positif.length === 0) {
      setError("Pilih minimal satu item pengeluaran (bukan hanya baris diskon).");
      return;
    }

    // Diskon tidak disimpan sebagai transaksi negatif (jumlah transaksi wajib > 0),
    // melainkan dikurangkan proporsional ke item barang; pajak/service tetap utuh.
    let siap = positif;
    if (totalDiskon > 0) {
      const dasar = positif.filter((i) => i.kenaDiskon);
      const totalDasar = dasar.reduce((s, i) => s + i.jumlah, 0);
      const target = totalDasar - totalDiskon;
      if (dasar.length === 0 || totalDiskon >= totalDasar) {
        setError("Diskon tidak boleh melebihi total item pengeluaran.");
        return;
      }
      if (target < dasar.length) {
        setError("Diskon terlalu besar untuk jumlah item.");
        return;
      }
      const alokasi = dasar.map((item) => {
        const tepat = (item.jumlah * target) / totalDasar;
        const bulat = Math.floor(tepat);
        return { item, jumlah: Math.max(1, bulat), pecahan: tepat - bulat };
      });
      let sisa = target - alokasi.reduce((s, a) => s + a.jumlah, 0);
      if (sisa > 0) {
        const urut = [...alokasi].sort((a, b) => b.pecahan - a.pecahan);
        for (let k = 0; sisa > 0; k = (k + 1) % urut.length) {
          urut[k].jumlah += 1;
          sisa -= 1;
        }
      } else if (sisa < 0) {
        const urut = [...alokasi].sort((a, b) => b.jumlah - a.jumlah);
        for (let k = 0; sisa < 0; k = (k + 1) % urut.length) {
          if (urut[k].jumlah > 1) {
            urut[k].jumlah -= 1;
            sisa += 1;
          }
        }
      }
      const baru = new Map(alokasi.map((a) => [a.item, a.jumlah]));
      siap = positif.map((i) => ({
        ...i,
        jumlah: i.kenaDiskon ? (baru.get(i) ?? i.jumlah) : i.jumlah,
      }));
    }
    const kirim = siap.map(({ nama, category_id, jumlah }) => ({
      nama,
      category_id,
      jumlah,
    }));

    setMenyimpan(true);
    const hasil = await simpanStruk({
      tanggal,
      merchant: merchant.trim(),
      items: kirim,
    });
    setMenyimpan(false);

    if (!hasil.ok) {
      setError(hasil.pesan);
      tampilkan("error", hasil.pesan);
      return;
    }

    setTersimpan(siap.length);
    setItems([]);
    setTeksOcr("");
    setSudahScan(false);
    setPratinjau("");
    setNamaFile("");
    setMerchant("");
    setTotalStruk(null);
    setRincianStruk(null);
    tampilkan("sukses", hasil.pesan ?? "Item struk berhasil disimpan.");
    router.refresh();
  }

  function scanLagi() {
    resetHasil();
    setPratinjau("");
    setNamaFile("");
    setTanggal(tanggalHariIniWIB());
    inputKameraRef.current?.click();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Scan Struk
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Foto struk belanja, item dan kategorinya terbaca otomatis, lalu simpan sebagai
            pengeluaran di kategori yang sesuai.
          </p>
        </div>
        <Link href="/transaksi" className="btn btn-outline w-fit py-2">
          <IconReceipt className="h-4 w-4" />
          Lihat Transaksi
        </Link>
      </div>

      {tersimpan > 0 && (
        <div className="animasi-muncul flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <IconCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-emerald-800">
                {tersimpan} item berhasil dicatat sebagai pengeluaran
              </p>
              <p className="mt-0.5 text-xs text-emerald-700/80">
                Kamu bisa lihat dan edit transaksinya di menu Transaksi.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/transaksi" className="btn btn-outline py-2 text-xs">
              Lihat transaksi
            </Link>
            <button type="button" onClick={scanLagi} className="btn btn-primary py-2 text-xs">
              <IconCamera className="h-3.5 w-3.5" />
              Scan struk lain
            </button>
          </div>
        </div>
      )}

      {/* Input foto */}
      <section className="kartu p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_1fr]">
          <div>
            <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
              {pratinjau ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pratinjau}
                  alt="Pratinjau foto struk"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center px-6 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                    <IconReceipt className="h-7 w-7" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Belum ada foto struk
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Ambil foto struk dengan pencahayaan cukup, pastikan tulisan item dan harga
                    terbaca jelas.
                  </p>
                </div>
              )}
              {memindai && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/55 px-6 text-center text-white backdrop-blur-[2px]">
                  <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                  <p className="text-sm font-bold">{progres || "Membaca struk..."}</p>
                  <p className="text-xs text-white/75">
                    Proses ini berjalan di perangkatmu, mohon tunggu sebentar.
                  </p>
                </div>
              )}
            </div>

            <input
              ref={inputKameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={pilihFile}
            />
            <input
              ref={inputGaleriRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={pilihFile}
            />

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => inputKameraRef.current?.click()}
                disabled={memindai}
                className="btn btn-primary py-2.5"
              >
                <IconCamera className="h-4 w-4" />
                Ambil Foto
              </button>
              <button
                type="button"
                onClick={() => inputGaleriRef.current?.click()}
                disabled={memindai}
                className="btn btn-outline py-2.5"
              >
                <IconUpload className="h-4 w-4" />
                Pilih Galeri
              </button>
            </div>
            {namaFile && (
              <p className="mt-2 truncate text-center text-[11px] text-slate-400">{namaFile}</p>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-start gap-3 rounded-2xl bg-teal-50/70 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <IconSparkles className="h-4 w-4" />
              </span>
              <div className="text-xs leading-relaxed text-teal-900">
                <p className="font-bold">Cara kerja scan struk</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                  <li>Foto struk atau pilih gambar dari galeri.</li>
                  <li>
                    Teks struk dibaca otomatis di browser (OCR bahasa Indonesia + Inggris);
                    pajak, service, dan diskon ikut dihitung.
                  </li>
                  <li>Setiap item dikira-kirakan kategorinya dari nama barangnya.</li>
                  <li>Periksa dan ubah bila perlu, lalu simpan sebagai pengeluaran.</li>
                </ol>
              </div>
            </div>

            {error && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {sudahScan && !memindai && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="struk-merchant" className="label">
                      Nama Toko / Merchant
                    </label>
                    <input
                      id="struk-merchant"
                      type="text"
                      className="input"
                      placeholder="Contoh: Indomaret"
                      maxLength={120}
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="struk-tanggal" className="label">
                      Tanggal Struk
                    </label>
                    <input
                      id="struk-tanggal"
                      type="date"
                      className="input"
                      max={tanggalHariIniWIB()}
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                    />
                  </div>
                </div>

                {items.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="chip bg-teal-50 text-teal-700">
                      {items.length} item terbaca
                    </span>
                    <button
                      type="button"
                      onClick={tambahItemManual}
                      className="btn btn-soft px-3 py-1.5 text-xs"
                    >
                      <IconPlus className="h-3.5 w-3.5" />
                      Tambah item manual
                    </button>
                  </div>
                )}
              </div>
            )}

            {(items.length > 0 || (sudahScan && !memindai && items.length === 0)) && (
              <div className="mt-4">
                {items.length === 0 ? (
                  <button
                    type="button"
                    onClick={tambahItemManual}
                    className="btn btn-soft py-2 text-xs"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Tambah item manual
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item, indeks) => (
                      <div
                        key={item.key}
                        className={`rounded-2xl border p-3 transition ${
                          item.dipilih
                            ? "border-slate-200 bg-white"
                            : "border-slate-100 bg-slate-50 opacity-60"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={item.dipilih}
                            onChange={(e) =>
                              ubahItem(item.key, { dipilih: e.target.checked })
                            }
                            aria-label={`Sertakan item ${item.nama || `ke-${indeks + 1}`}`}
                            className="mt-2.5 h-4 w-4 shrink-0 accent-teal-600"
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="grid gap-2 sm:grid-cols-[1fr_150px]">
                              <div>
                                <label className="sr-only" htmlFor={`item-nama-${item.key}`}>
                                  Nama item
                                </label>
                                <input
                                  id={`item-nama-${item.key}`}
                                  type="text"
                                  className="input px-3 py-2 text-sm"
                                  placeholder="Nama item"
                                  maxLength={160}
                                  value={item.nama}
                                  onChange={(e) =>
                                    ubahItem(item.key, { nama: e.target.value, otomatis: false })
                                  }
                                />
                              </div>
                              <div className="relative">
                                <span
                                  className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold ${
                                    item.negatif ? "text-rose-500" : "text-slate-400"
                                  }`}
                                >
                                  {item.negatif ? "−Rp" : "Rp"}
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  aria-label="Jumlah rupiah item"
                                  className={`input py-2 pl-9 text-right text-sm font-semibold tabular-nums ${
                                    item.negatif ? "text-rose-600" : ""
                                  }`}
                                  placeholder="0"
                                  value={item.jumlah}
                                  onChange={(e) =>
                                    ubahItem(item.key, {
                                      jumlah: formatAngkaInput(e.target.value),
                                    })
                                  }
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {!item.negatif && (
                                <>
                                  <label className="sr-only" htmlFor={`item-kat-${item.key}`}>
                                    Kategori item
                                  </label>
                                  <select
                                    id={`item-kat-${item.key}`}
                                    className="input w-auto max-w-full flex-1 py-1.5 pl-3 pr-8 text-xs font-semibold sm:flex-none"
                                    value={item.category_id}
                                    onChange={(e) =>
                                      ubahItem(item.key, {
                                        category_id: e.target.value,
                                        otomatis: false,
                                      })
                                    }
                                  >
                                    {kategoriPengeluaran.map((k) => (
                                      <option key={k.id} value={k.id}>
                                        {k.ikon} {k.nama}
                                      </option>
                                    ))}
                                  </select>
                                </>
                              )}
                              {item.penyesuaian ? (
                                <span
                                  className={`chip py-0.5 text-[10px] ${
                                    item.negatif
                                      ? "bg-rose-50 text-rose-600"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {labelPenyesuaian(item.penyesuaian)}
                                </span>
                              ) : (
                                item.otomatis && (
                                  <span className="chip bg-teal-50 py-0.5 text-[10px] text-teal-700">
                                    <IconSparkles className="h-3 w-3" /> Kategori otomatis
                                  </span>
                                )
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => hapusItem(item.key)}
                            aria-label={`Hapus item ${item.nama || `ke-${indeks + 1}`}`}
                            title="Hapus item"
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <IconTrash className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Ringkasan & simpan */}
      {items.length > 0 && (
        <section className="kartu flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total item dipilih
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {formatRupiah(totalTerpilih)}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {terpilih.length} dari {items.length} item akan disimpan sebagai pengeluaran
              {merchant.trim() ? ` di ${merchant.trim()}` : ""} tanggal {tanggal}
            </p>
            {rincianTeks && (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{rincianTeks}</p>
            )}
            {totalStruk !== null && (
              <p
                className={`mt-1.5 text-xs font-semibold ${
                  selisihTotal === 0 ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {selisihTotal === 0 ? (
                  <>Sesuai total struk {formatRupiah(totalStruk)}</>
                ) : (
                  <>
                    Total struk terbaca {formatRupiah(totalStruk)} · total semua item{" "}
                    {formatRupiah(totalSemuaItem)}
                    {selisihTotal !== null && selisihTotal !== 0
                      ? ` (selisih ${formatRupiah(Math.abs(selisihTotal))}, periksa lagi item/harga)`
                      : ""}
                  </>
                )}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <button
              type="button"
              onClick={simpan}
              disabled={
                menyimpan || memindai || terpilih.length === 0 || totalTerpilih <= 0
              }
              className="btn btn-primary w-full py-2.5 sm:w-auto"
            >
              {menyimpan ? (
                "Menyimpan..."
              ) : (
                <>
                  <IconCheck className="h-4 w-4" />
                  Simpan {terpilih.length} Item sebagai Pengeluaran
                </>
              )}
            </button>
            <p className="text-[11px] text-slate-400">
              Transaksi akan masuk ke kategori masing-masing item.
            </p>
          </div>
        </section>
      )}

      {teksOcr && (
        <details className="kartu p-4 text-xs text-slate-500">
          <summary className="cursor-pointer font-semibold text-slate-600">
            Lihat teks hasil bacaan OCR
          </summary>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-600">
            {teksOcr}
          </pre>
        </details>
      )}

      <Toast notif={notif} />
    </div>
  );
}

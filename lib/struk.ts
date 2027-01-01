import type { Kategori } from "./tipe";

// ============================================================
// Parser teks struk + klasifikasi kategori otomatis (client-side).
// OCR dilakukan oleh Tesseract.js di browser; file ini murni logika.
// ============================================================

export type ItemStruk = {
  nama: string;
  jumlah: number; // total harga baris (Rp)
  qty: number | null;
};

export type HasilParseStruk = {
  merchant: string;
  items: ItemStruk[];
  total: number | null;
};

/**
 * Cari tanggal transaksi pada teks struk (format DD-MM-YYYY, DD/MM/YYYY,
 * atau YYYY-MM-DD). Mengembalikan YYYY-MM-DD atau null bila tidak valid.
 */
export function parseTanggalStruk(teksOcr: string): string | null {
  const teks = teksOcr.replace(/\s+/g, " ");
  const pola = [
    /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/,
    /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/,
  ];

  function valid(tahun: number, bulan: number, hari: number): string | null {
    if (tahun < 2000 || tahun > 2100 || bulan < 1 || bulan > 12 || hari < 1 || hari > 31) {
      return null;
    }
    const d = new Date(Date.UTC(tahun, bulan - 1, hari));
    if (
      d.getUTCFullYear() !== tahun ||
      d.getUTCMonth() !== bulan - 1 ||
      d.getUTCDate() !== hari
    ) {
      return null;
    }
    return `${tahun}-${String(bulan).padStart(2, "0")}-${String(hari).padStart(2, "0")}`;
  }

  const ymd = teks.match(pola[0]);
  if (ymd) {
    const hasil = valid(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    if (hasil) return hasil;
  }

  for (const cocok of teks.matchAll(new RegExp(pola[1].source, "g"))) {
    const a = Number(cocok[1]);
    const b = Number(cocok[2]);
    const tahun = Number(cocok[3]);
    // Utamakan format Indonesia DD-MM-YYYY; kalau tidak valid coba MM-DD-YYYY.
    const hasil = valid(tahun, b, a) ?? valid(tahun, a, b);
    if (hasil) return hasil;
  }

  return null;
}

const POLA_ABAIKAN: RegExp[] = [
  /^(grand\s*)?total\b/i,
  /^sub\s*total\b/i,
  /^subtotal\b/i,
  /^tunai\b/i,
  /^cash\b/i,
  /^kembal(i|ian)\b/i,
  /^change\b/i,
  /^diskon\b/i,
  /^discount\b/i,
  /^potongan\b/i,
  /^hemat\b/i,
  /^ppn\b/i,
  /^pajak\b/i,
  /^tax\b/i,
  /^service\b/i,
  /^servis\b/i,
  /^bayar\b/i,
  /^payment\b/i,
  /^qris\b/i,
  /^debit\b/i,
  /^kredit\b/i,
  /^credit\b/i,
  /^card\b/i,
  /^kartu\b/i,
  /^transfer\b/i,
  /^bank\b/i,
  /^(bca|mandiri|bri|bni|permata|cimb|danamon)\b/i,
  /^ref\b/i,
  /^trx\b/i,
  /^no\.?\s/i,
  /^tanggal\b/i,
  /^date\b/i,
  /^waktu\b/i,
  /^kasir\b/i,
  /^cashier\b/i,
  /^struk\b/i,
  /^receipt\b/i,
  /^terima\s*kasih\b/i,
  /^thank\b/i,
  /^member\b/i,
  /^poin\b/i,
  /^point\b/i,
  /^npwp\b/i,
  /^telp\b/i,
  /^jl\.?\s/i,
  /^jalan\s/i,
  /^alamat\b/i,
  /^www\./i,
  /^https?:\/\//i,
  /^instagram\b/i,
  /^@/,
  /^[-=*_]{3,}$/,
];

function rapikanSpasi(teks: string): string {
  return teks.replace(/\s+/g, " ").trim();
}

function abaikanBaris(baris: string): boolean {
  const bersih = rapikanSpasi(baris);
  if (!bersih) return true;
  return POLA_ABAIKAN.some((pola) => pola.test(bersih));
}

/** "12.500" / "12,500" / "12500" / "12.500,00" -> 12500 */
export function parseNominal(token: string): number | null {
  let teks = token.replace(/rp\.?/gi, "").replace(/[^\d.,]/g, "");
  if (!teks) return null;

  // Buang bagian desimal ,00 / .00 kalau sebelumnya ada pemisah ribuan.
  const desimal = teks.match(/^(.*[.,]\d{3})([.,]\d{2})$/);
  if (desimal) teks = desimal[1];

  const digit = teks.replace(/\D/g, "");
  if (!digit) return null;
  const angka = parseInt(digit, 10);
  return Number.isFinite(angka) ? angka : null;
}

function ambilHargaDiAkhir(baris: string): { nama: string; harga: number } | null {
  const cocok = baris.match(
    /(?:^|\s)(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:\s*[-,*])?\s*$/i
  );
  if (!cocok || cocok.index === undefined) return null;

  const harga = parseNominal(cocok[1]);
  if (harga === null) return null;

  const nama = rapikanSpasi(baris.slice(0, cocok.index));
  return { nama, harga };
}

function bersihkanNamaItem(nama: string): string {
  let teks = rapikanSpasi(nama);

  // Hapus barcode / kode angka panjang di awal.
  teks = teks.replace(/^\d{6,}\s+/, "");

  // Hapus pola qty x harga: "2 x 3.500", "2x3500", "1 x 12.500".
  teks = teks.replace(/\b\d{1,3}\s*[xX×*]\s*(?:rp\.?\s*)?[\d.,]+\b/gi, " ");
  // Hapus pola qty x saja yang tersisa.
  teks = teks.replace(/\b\d{1,3}\s*[xX×*]\s*$/i, " ");
  // Hapus qty berdiri sendiri di akhir (1-2 digit) mis. "AQUA 2".
  teks = teks.replace(/\s+\d{1,2}$/, " ");
  // Hapus kode pendek di awal seperti "01 " atau "* ".
  teks = teks.replace(/^[*#\-•\s]+/, "");
  teks = rapikanSpasi(teks).replace(/[:\-–—]+$/, "").trim();

  return teks;
}

export function parseStruk(teksOcr: string): HasilParseStruk {
  const barisMentah = teksOcr
    .split(/\r?\n/)
    .map((b) => rapikanSpasi(b))
    .filter(Boolean);

  const items: ItemStruk[] = [];
  let merchant = "";
  let total: number | null = null;

  // Merchant ditebak dari baris awal yang mengandung huruf dan bukan header nomor.
  for (const baris of barisMentah.slice(0, 6)) {
    if (abaikanBaris(baris)) continue;
    if (!/[A-Za-z]{3,}/.test(baris)) continue;
    if (ambilHargaDiAkhir(baris) !== null) continue;
    merchant = baris
      .replace(/^[*#\-•\s]+/, "")
      .replace(/[^\w\s.&'-]/g, "")
      .trim()
      .slice(0, 80);
    if (merchant) break;
  }

  for (const baris of barisMentah) {
    const bersih = baris.replace(/^[*#\-•\s]+/, "");
    if (!bersih) continue;

    // Deteksi total (tapi abaikan subtotal / grand total? grand total boleh jadi total akhir)
    if (/^(grand\s*)?total\b/i.test(bersih)) {
      const angka = bersih.match(/(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})/gi);
      if (angka?.length) {
        const nilai = parseNominal(angka[angka.length - 1]);
        if (nilai !== null) total = nilai;
      }
      continue;
    }

    if (abaikanBaris(bersih)) continue;

    const hasil = ambilHargaDiAkhir(bersih);
    if (!hasil) continue;
    if (hasil.harga <= 0 || hasil.harga > 999_999_999_999) continue;

    const cocokQty = hasil.nama.match(/\b(\d{1,3})\s*[xX×*]\s*/);
    const qty = cocokQty ? parseInt(cocokQty[1], 10) : null;

    const nama = bersihkanNamaItem(hasil.nama);
    if (!nama || nama.length < 2) continue;
    if (!/[A-Za-z]{2,}/.test(nama)) continue;
    if (abaikanBaris(nama)) continue;

    // Nama yang isinya cuma angka / tanggal / kode baris dilewati.
    if (/^[\d\s.,:/\-]+$/.test(nama)) continue;

    items.push({ nama, jumlah: hasil.harga, qty: qty && qty > 0 ? qty : null });
  }

  return { merchant, items, total };
}

// ============================================================
// Klasifikasi kategori pengeluaran otomatis
// ============================================================

const KATA_KUNCI_KATEGORI: { kunci: string; kata: string[] }[] = [
  {
    kunci: "makan minum",
    kata: [
      "indomie",
      "mie",
      "mi ",
      "nasi",
      "ayam",
      "kopi",
      "teh",
      "susu",
      "roti",
      "snack",
      "chiki",
      "biskuit",
      "aqua",
      "minuman",
      "makan",
      "bakso",
      "soto",
      "sate",
      "pizza",
      "burger",
      "eskrim",
      "es krim",
      "gula",
      "garam",
      "kecap",
      "saus",
      "telur",
      "daging",
      "ikan",
      "sayur",
      "buah",
      "beras",
      "minyak",
      "bumbu",
      "coklat",
      "cokelat",
      "permen",
      "jus",
      "pocari",
      "le minerale",
      "ultra",
      "cimory",
      "yogurt",
      "sereal",
      "oat",
      "keju",
      "mentega",
      "margarin",
      "milk",
      "coffee",
      "tea",
      "juice",
      "water",
      "food",
      "indomilk",
      "nabati",
      "malkist",
      "oreo",
      "bengbeng",
      "pocky",
      "milo",
      "good day",
      "kapal api",
      "torabika",
      "frisian",
      "dancow",
    ],
  },
  {
    kunci: "transportasi",
    kata: [
      "bensin",
      "pertalite",
      "pertamax",
      "dex",
      "solar",
      "bbm",
      "parkir",
      "tol",
      "e-toll",
      "etoll",
      "grab",
      "gojek",
      "gopay",
      "ojek",
      "taksi",
      "kereta",
      "bus",
      "tiket",
      "ongkir",
      "ongkos",
      "jne",
      "jnt",
      "sicepat",
      "anteraja",
      "pos indonesia",
      "spbu",
      "shell",
      "pertamina",
    ],
  },
  {
    kunci: "tagihan utilitas",
    kata: [
      "listrik",
      "pln",
      "token",
      "pdam",
      "internet",
      "wifi",
      "indihome",
      "pulsa",
      "kuota",
      "paket data",
      "telkom",
      "gas",
      "lpg",
      "iuran",
      "bpjs",
      "sewa",
      "kos",
      "kost",
      "langganan",
      "netflix",
      "spotify",
      "youtube",
      "first media",
      "biznet",
      "myrepublic",
      "tagihan",
    ],
  },
  {
    kunci: "kesehatan",
    kata: [
      "obat",
      "apotek",
      "apotik",
      "paracetamol",
      "parasetamol",
      "vitamin",
      "suplemen",
      "dokter",
      "klinik",
      "rumah sakit",
      "perban",
      "plester",
      "hand sanitizer",
      "alkohol",
      "betadine",
      "tolak angin",
      "antangin",
      "hansaplast",
      "medical",
      "masker medis",
    ],
  },
  {
    kunci: "pendidikan",
    kata: [
      "buku",
      "pulpen",
      "pensil",
      "kertas",
      "fotokopi",
      "fotocopy",
      "print",
      "kursus",
      "les ",
      "sekolah",
      "kuliah",
      "spp",
      "alat tulis",
      "spidol",
      "map",
      "stapler",
      "gunting",
      "lem",
    ],
  },
  {
    kunci: "hiburan",
    kata: [
      "bioskop",
      "nonton",
      "game",
      "top up",
      "topup",
      "mainan",
      "konser",
      "wisata",
      "karaoke",
      "steam",
      "playstation",
      "xbox",
      "netflix",
      "spotify",
    ],
  },
  {
    kunci: "cicilan utang",
    kata: [
      "cicilan",
      "angsuran",
      "kredit",
      "pinjaman",
      "bayar utang",
      "paylater",
      "pay later",
      "kartu kredit",
      "kredivo",
      "akulaku",
      "home credit",
      "adira",
    ],
  },
  {
    kunci: "tabungan investasi",
    kata: [
      "reksadana",
      "reksa dana",
      "saham",
      "deposito",
      "tabungan",
      "emas",
      "antam",
      "investasi",
      "bibit",
      "ajaib",
      "pluang",
      "tanamduit",
    ],
  },
  {
    kunci: "tempat tinggal",
    kata: [
      "kontrakan",
      "sewa rumah",
      "perbaikan",
      "cat tembok",
      "pipa",
      "perabot",
      "furniture",
      "meja",
      "kursi",
      "kasur",
      "lemari",
      "rak",
      "lampu",
      "keran",
      "wastafel",
    ],
  },
  {
    kunci: "belanja",
    kata: [
      "sabun",
      "sampo",
      "shampoo",
      "pasta gigi",
      "odol",
      "sikat gigi",
      "detergen",
      "deterjen",
      "pewangi",
      "tisu",
      "tissue",
      "pembalut",
      "popok",
      "rinso",
      "molto",
      "sunlight",
      "mama",
      "lifebuoy",
      "dove",
      "head should",
      "nivea",
      "handbody",
      "hand body",
      "deodoran",
      "parfum",
      "kosmetik",
      "skincare",
      "baju",
      "kaos",
      "celana",
      "sepatu",
      "sandal",
      "tas",
      "handuk",
      "sprei",
      "bantal",
      "sapu",
      "pel",
      "ember",
      "baterai",
      "kabel",
      "charger",
      "masker",
      "tisue",
      "pantene",
      "clear",
      "wardah",
      "maybelline",
      "impulse",
      "casablanca",
      "rexona",
      "gatsby",
      "pampers",
      "mamy poko",
      "soffell",
      "autan",
      "baygon",
      "hit",
      "kitchen",
      "setrika",
      "rice cooker",
      "magic com",
      "blender",
      "kipas",
    ],
  },
];

function normalisasi(teks: string): string {
  return ` ${teks.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;
}

function cocokKata(teksNormal: string, kata: string): boolean {
  const k = normalisasi(kata).trim();
  if (!k) return false;
  if (k.includes(" ")) return teksNormal.includes(` ${k} `);
  // Kata pendek (<=3 huruf) wajib cocok sebagai kata utuh.
  if (k.length <= 3) return teksNormal.includes(` ${k} `);
  return teksNormal.includes(k);
}

function skorKategori(namaItem: string, kategori: Kategori): number {
  const item = normalisasi(namaItem);
  const namaKat = normalisasi(kategori.nama);
  let skor = 0;

  for (const grup of KATA_KUNCI_KATEGORI) {
    if (!namaKat.includes(grup.kunci)) continue;
    for (const kata of grup.kata) {
      if (cocokKata(item, kata)) skor += Math.max(2, kata.length);
    }
  }

  // Cocokkan juga kata pada nama kategori kustom (mis. kategori "Kopi").
  const tokenKategori = namaKat
    .trim()
    .split(" ")
    .filter((t) => t.length >= 4 && !["lain", "lainnya", "pengeluaran", "pemasukan"].includes(t));
  for (const token of tokenKategori) {
    if (cocokKata(item, token)) skor += token.length;
  }

  return skor;
}

/**
 * Tebak kategori pengeluaran yang paling cocok untuk sebuah nama item.
 * Mengembalikan category_id; kalau tidak ada yang cocok pakai kategori
 * "Pengeluaran Lain" / "Belanja" / kategori pengeluaran pertama.
 */
export function tebakKategori(namaItem: string, kategoriPengeluaran: Kategori[]): string {
  if (kategoriPengeluaran.length === 0) return "";

  let terbaik: Kategori | null = null;
  let skorTerbaik = 0;
  for (const kat of kategoriPengeluaran) {
    const skor = skorKategori(namaItem, kat);
    if (skor > skorTerbaik) {
      skorTerbaik = skor;
      terbaik = kat;
    }
  }
  if (terbaik && skorTerbaik > 0) return terbaik.id;

  const cadangan =
    kategoriPengeluaran.find((k) => /pengeluaran\s* lain|lain-lain|lainnya/i.test(k.nama)) ??
    kategoriPengeluaran.find((k) => /belanja/i.test(k.nama)) ??
    kategoriPengeluaran[kategoriPengeluaran.length - 1];
  return cadangan.id;
}

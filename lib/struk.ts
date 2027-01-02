import type { Kategori } from "./tipe";

// ============================================================
// Parser teks struk + klasifikasi kategori otomatis (client-side).
// OCR dilakukan oleh Tesseract.js di browser; file ini murni logika.
// ============================================================

export type JenisPenyesuaianStruk =
  | "service"
  | "pajak"
  | "biaya"
  | "diskon"
  | "pembulatan";

export type ItemStruk = {
  nama: string;
  jumlah: number; // total harga baris (Rp); negatif untuk diskon
  qty: number | null;
  penyesuaian?: JenisPenyesuaianStruk;
};

export type RincianStruk = {
  subtotal: number | null;
  service: number;
  pajak: number;
  biaya: number;
  diskon: number;
  pembulatan: number;
};

export type HasilParseStruk = {
  merchant: string;
  items: ItemStruk[];
  total: number | null;
  rincian: RincianStruk;
};

const NAMA_BULAN: Record<string, number> = {
  JAN: 1,
  JANUARI: 1,
  JANUARY: 1,
  FEB: 2,
  FEBRUARI: 2,
  FEBRUARY: 2,
  MAR: 3,
  MARET: 3,
  MARCH: 3,
  APR: 4,
  APRIL: 4,
  MEI: 5,
  MAY: 5,
  JUN: 6,
  JUNI: 6,
  JUNE: 6,
  JUL: 7,
  JULI: 7,
  JULY: 7,
  AGU: 8,
  AGT: 8,
  AGS: 8,
  AUG: 8,
  AGUSTUS: 8,
  AUGUST: 8,
  SEP: 9,
  SEPT: 9,
  SEPTEMBER: 9,
  OKT: 10,
  OCT: 10,
  OKTOBER: 10,
  OCTOBER: 10,
  NOV: 11,
  NOP: 11,
  NOVEMBER: 11,
  DES: 12,
  DEC: 12,
  DESEMBER: 12,
  DECEMBER: 12,
};

function perbaikiDigitTanggal(token: string): string {
  return token
    .replace(/[Oo]/g, "0")
    .replace(/[Il|!]/g, "1")
    .replace(/[Ss]/g, "5")
    .replace(/[Bb]/g, "8");
}

function tanggalValid(tahunAwal: number, bulan: number, hari: number): string | null {
  const tahun = tahunAwal < 100 ? 2000 + tahunAwal : tahunAwal;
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

/**
 * Cari tanggal transaksi pada teks struk (format DD-MM-YYYY, DD/MM/YYYY,
 * YYYY-MM-DD, atau nama bulan seperti "01 Jan 2027"). Mengembalikan
 * YYYY-MM-DD atau null bila tidak valid.
 */
export function parseTanggalStruk(teksOcr: string): string | null {
  const teks = teksOcr.replace(/\s+/g, " ");

  // Format angka, toleran terhadap salah baca huruf mirip angka (O, I, S, B).
  for (const cocok of teks.matchAll(
    /\b[0-9OoIl|!SBsb]{1,4}[-/.][0-9OoIl|!SBsb]{1,2}[-/.][0-9OoIl|!SBsb]{2,4}\b/g
  )) {
    const token = perbaikiDigitTanggal(cocok[0]);
    const bagian = token.split(/[-/.]/);
    if (bagian.length !== 3) continue;
    const a = Number(bagian[0]);
    const b = Number(bagian[1]);
    const c = Number(bagian[2]);
    if (![a, b, c].every(Number.isFinite)) continue;

    let hasil: string | null = null;
    if (bagian[0].length === 4) {
      hasil = tanggalValid(a, b, c);
    } else {
      // Utamakan format Indonesia DD-MM-YYYY; kalau tidak valid coba MM-DD-YYYY.
      hasil = tanggalValid(c, b, a) ?? tanggalValid(c, a, b);
    }
    if (hasil) return hasil;
  }

  // Format nama bulan: "01 Jan 2027" / "01 Januari 2027".
  for (const cocok of teks.matchAll(
    /\b(\d{1,2})[\s\-/.]*([A-Za-z]{3,9})[\s\-/.]*(\d{2,4})\b/g
  )) {
    const bulan = NAMA_BULAN[cocok[2].toUpperCase()];
    if (!bulan) continue;
    const hasil = tanggalValid(Number(cocok[3]), bulan, Number(cocok[1]));
    if (hasil) return hasil;
  }

  // Format "Jan 01, 2027".
  for (const cocok of teks.matchAll(
    /\b([A-Za-z]{3,9})[\s\-/.]*(\d{1,2})[\s\-/.]*,?\s*(\d{2,4})\b/g
  )) {
    const bulan = NAMA_BULAN[cocok[1].toUpperCase()];
    if (!bulan) continue;
    const hasil = tanggalValid(Number(cocok[3]), bulan, Number(cocok[2]));
    if (hasil) return hasil;
  }

  return null;
}

const POLA_ABAIKAN: RegExp[] = [
  /^(grand\s*)?total\b/i,
  /^sub\s*tot\w*\b/i,
  /^(subtotal|total\s+(item|qty|barang|pcs|diskon|hemat|potongan|poin|produk))\b/i,
  /^tunai\b/i,
  /^non\s*tunai\b/i,
  /^cash\b/i,
  /^kembal(i|ian)\b/i,
  /^change\b/i,
  /^harga\s+jual\b/i,
  /^anda\s+hemat\b/i,
  /^ambil\s+tunai\b/i,
  /^diskon\b/i,
  /^discount\b/i,
  /^potongan\b/i,
  /^hemat\b/i,
  /^voucher\b/i,
  /^promo\b/i,
  /^cashback\b/i,
  /^ppn\b/i,
  /^pb\s*1\b/i,
  /^pajak\b/i,
  /^tax\b/i,
  /^service\b/i,
  /^servis\b/i,
  /^biaya\s+(admin|layanan|service|antar|kirim|ongkir)\b/i,
  /^dpp\b/i,
  /^rounding\b/i,
  /^pembulatan\b/i,
  /^donasi\b/i,
  /^bayar\b/i,
  /^payment\b/i,
  /^paid\b/i,
  /^dibayar\b/i,
  /^qris\b/i,
  /^debit\b/i,
  /^kredit\b/i,
  /^credit\b/i,
  /^card\b/i,
  /^kartu\b/i,
  /^transfer\b/i,
  /^bank\s*(?::|bca|mandiri|bri|bni|permata|cimb|danamon|btn|bsi|jago|mega|panin|maybank|uob|hsbc|ocbc|citibank|btpn|allobank|blu|raya|dki|jateng|jabar|kaltim|sumsel|papua|muamalat|syariah|sea\s*bank)\b/i,
  /^(bca|mandiri|bri|bni|permata|cimb|danamon|btn|bsi)\b/i,
  /^(gopay|ovo|dana|shopeepay|shopee\s*pay|linkaja|isaku|sakuku|flazz|brizzi|tapcash|e-?money)\b/i,
  /^ref\b/i,
  /^trx\b/i,
  /^no\.?\s/i,
  /^no\.?[\d/-]/i,
  /^nomor\b/i,
  /^tanggal\b/i,
  /^date\b/i,
  /^waktu\b/i,
  /^time\b/i,
  /^jam\b/i,
  /^kasir\b/i,
  /^cashier\b/i,
  /^operator\b/i,
  /^server\b/i,
  /^staff\b/i,
  /^meja\b/i,
  /^table\b/i,
  /^guest\b/i,
  /^tamu\b/i,
  /^pelanggan\b/i,
  /^customer\b/i,
  /^pesanan\b/i,
  /^order\b/i,
  /^invoice\b/i,
  /^nota\b/i,
  /^struk\b/i,
  /^receipt\b/i,
  /^kwitansi\b/i,
  /^terima\s*kasih\b/i,
  /^thank\b/i,
  /^selamat\s+datang\b/i,
  /^welcome\b/i,
  /^member\b/i,
  /^poin\b/i,
  /^point\b/i,
  /^loyalty\b/i,
  /^redeem\b/i,
  /^npwp\b/i,
  /^telp\b/i,
  /^tlp\b/i,
  /^phone\b/i,
  /^[pf][.,:]?\s*\+?\d/i,
  /^(?:telp?|tlp|phone|fax|ph)[.,:]?\s*\+?\d/i,
  /^whatsapp\b/i,
  /^wa\b/i,
  /^jl\.?\s/i,
  /^jln\.?\s/i,
  /^jalan\s/i,
  /(?:^|\s)rt[.:]?\s*\d{1,3}\s*[/\\-]\s*[a-z]{1,4}[.:,]?\s*\d{1,3}\b/i,
  /^[\d.\s]*,\s*\d{5}\b/,
  /^kode\s*pos\b/i,
  /^(?:kel|kec|kab|kota|prov|provinsi)\.?\s/i,
  /^alamat\b/i,
  /^address\b/i,
  /^cabang\b/i,
  /^outlet\b/i,
  /^store\b/i,
  /^info\b/i,
  /^layanan\b/i,
  /^via\b/i,
  /^sms\b/i,
  /^w[:.]/i,
  /^f[:.]/i,
  /^t[:.]/i,
  /^www\./i,
  /^https?:\/\//i,
  /^instagram\b/i,
  /^@/,
  /^[-=*_~.]{3,}$/,
];

const POLA_TANGGAL_WAKTU =
  /\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})\b|\b\d{1,2}:\d{2}(?::\d{2})?\b|\b\d{1,2}[\s\-/.]*(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|agt|ags|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)[\s\-/.]*\d{2,4}\b|\b(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|agt|ags|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)[\s\-/.]*\d{1,2},?[\s\-/.]*\d{2,4}\b/i;

function rapikanSpasi(teks: string): string {
  return teks.replace(/\s+/g, " ").trim();
}

/**
 * OCR kadang memberi spasi setelah pemisah ribuan, mis. "5, 400" atau
 * "15. 118". Rapatkan kembali agar nominal terbaca utuh.
 */
function rapatkanAngka(teks: string): string {
  let hasil = teks;
  for (let i = 0; i < 3; i++) {
    const baru = hasil.replace(/(\d)([.,])\s+(\d{3})\b/g, "$1$2$3");
    if (baru === hasil) break;
    hasil = baru;
  }
  // OCR sering membaca angka 8 sebagai huruf B pada nominal, mis. "B.400".
  hasil = hasil.replace(/\bB([.,]\d{3})\b/g, "8$1");
  return hasil;
}

function abaikanBaris(baris: string): boolean {
  const bersih = rapikanSpasi(baris);
  if (!bersih) return true;
  if (POLA_TANGGAL_WAKTU.test(bersih)) return true;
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

type BarisHarga = {
  namaMentah: string;
  harga: number;
  qty: number | null;
};

const POLA_HARGA_AKHIR =
  /(?:^|\s)(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?(?:\s*(?:[.,]?-|,-|[.,*]))?\s*$/i;

function uraiBarisHarga(baris: string): BarisHarga | null {
  const cocok = baris.match(POLA_HARGA_AKHIR);
  if (!cocok || cocok.index === undefined) return null;

  const hargaAkhir = parseNominal(cocok[1]);
  if (hargaAkhir === null) return null;

  const prefix = baris.slice(0, cocok.index).trim();

  // Pola "NAMA 2 x" + harga di ujung: angka terakhir adalah harga satuan,
  // sehingga total baris = qty x harga satuan.
  const qtySebelumHarga = prefix.match(/(?:^|\s)(\d{1,3})\s*[xX×*@]+\s*$/);
  if (qtySebelumHarga) {
    const qty = parseInt(qtySebelumHarga[1], 10);
    if (qty > 0) {
      const nama = prefix.slice(0, qtySebelumHarga.index).trim();
      return { namaMentah: nama, harga: hargaAkhir * qty, qty };
    }
  }

  // Pola "NAMA 2 x 3.500 7.000": ambil qty dari prefix, pakai total di ujung.
  const cocokQty = prefix.match(/(?:^|\s)(\d{1,3})\s*[xX×*@]+\s*(?:rp\.?\s*)?[\d.,]+/);
  let qty = cocokQty ? parseInt(cocokQty[1], 10) : null;
  if (qty !== null && qty <= 0) qty = null;
  if (qty === null && /^\d{1,3}$/.test(prefix)) {
    const angkaQty = parseInt(prefix, 10);
    if (angkaQty > 0 && angkaQty <= 999) qty = angkaQty;
  }

  // Pola "NAMA BARANG 1 37500 37,500" (qty, harga satuan, total baris):
  // buang qty & harga satuan dari nama item.
  const cocokQtySatuan = prefix.match(
    /(?:^|\s)(\d{1,3})\s+(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?\s*$/i
  );
  if (cocokQtySatuan) {
    const qtyBaris = parseInt(cocokQtySatuan[1], 10);
    const satuan = parseNominal(cocokQtySatuan[2]);
    if (
      qtyBaris > 0 &&
      satuan !== null &&
      Math.abs(satuan * qtyBaris - hargaAkhir) <=
        Math.max(50, Math.round(hargaAkhir * 0.01))
    ) {
      const nama = prefix.slice(0, cocokQtySatuan.index).trim();
      if (nama) {
        return { namaMentah: nama, harga: hargaAkhir, qty: qtyBaris };
      }
    }
  }

  return { namaMentah: prefix, harga: hargaAkhir, qty };
}

function uraiBarisQtyDiAwal(baris: string): BarisHarga | null {
  const cocok = baris.match(
    /^(\d{1,3})\s*[xX×*@]+\s*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?\s+([A-Za-z].*)$/
  );
  if (!cocok) return null;
  const qty = parseInt(cocok[1], 10);
  const hargaSatuan = parseNominal(cocok[2]);
  if (!qty || hargaSatuan === null) return null;
  return {
    namaMentah: cocok[3],
    harga: hargaSatuan * qty,
    qty,
  };
}

function bersihkanNamaItem(nama: string): string {
  let teks = rapikanSpasi(nama);

  // Hapus nomor urut daftar seperti "1. " atau "2) ".
  teks = teks.replace(/^\d{1,2}[.)]\s+/, "");
  // Hapus barcode / kode angka panjang di awal.
  teks = teks.replace(/^\d{6,}\s+/, "");
  // Hapus qty di awal nama item, mis. "1 Bread Butter Pudding".
  teks = teks.replace(/^\d{1,2}\s+(?=[A-Za-z])/, "");
  // Hapus pola qty x harga: "2 x 3.500", "2x3500", "1 x 12.500".
  teks = teks.replace(/\b\d{1,3}\s*[xX×*@]+\s*(?:rp\.?\s*)?[\d.,]+\b/gi, " ");
  // Hapus pola qty x saja yang tersisa.
  teks = teks.replace(/\b\d{1,3}\s*[xX×*@]+\s*$/i, " ");
  // Hapus qty berdiri sendiri di akhir (1-2 digit) mis. "AQUA 2".
  teks = teks.replace(/\s+\d{1,2}$/, " ");
  // Hapus kode pendek / simbol di awal.
  teks = teks.replace(/^[*#\-•|!~\s]+/, "");
  teks = rapikanSpasi(teks).replace(/[:\-–—|_~]+$/, "").trim();

  return teks;
}

type BarisTotal = { nilai: number | null; prioritas: number };

function parseBarisTotal(baris: string): BarisTotal | null {
  const cocok = baris.match(
    /^(?:\d{1,3}\s+)?(grand\s+total|total(?:\s+(?:bayar|belanja|tagihan|pembayaran|akhir|keseluruhan|harga|nett?o?))?|jumlah(?:\s+(?:bayar|belanja|tagihan|pembayaran))?|nett?o?\s+total)\b[\s:.]*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?(?:\s*(?:[.,]?-|,-|[.,*]))?\s*$/i
  );
  if (!cocok) return null;
  const label = cocok[1].toLowerCase();
  const nilai = parseNominal(cocok[2]);
  const prioritas = /grand|akhir|keseluruhan|bayar|pembayaran|nett?o?\s+total/.test(label) ? 2 : 1;
  return { nilai: nilai !== null && nilai > 0 ? nilai : null, prioritas };
}

function parseBarisSubtotal(baris: string): number | null {
  const cocok = baris.match(
    /^sub\s*tot\w*\b[\s:.]*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?(?:\s*(?:[.,]?-|,-|[.,*]))?\s*$/i
  );
  if (!cocok) return null;
  const nilai = parseNominal(cocok[1]);
  return nilai !== null && nilai > 0 ? nilai : null;
}

const POLA_NOMINAL_PENYESUAIAN =
  /(?:^|\s)(?:rp\.?\s*)?(\()?\s*(-)?\s*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{2,})(?:[.,]\d{2})?\s*(\))?(?:\s*(?:,-|[.,*]|-))?\s*$/i;

function labelPersen(baris: string): string {
  const cocok = baris.match(/\b(\d{1,2}(?:[.,]\d+)?)\s*%/);
  return cocok ? ` ${cocok[1].replace(".", ",")}%` : "";
}

function parseBarisPenyesuaian(baris: string): {
  jenis: JenisPenyesuaianStruk;
  nama: string;
  jumlah: number;
} | null {
  let teks = rapikanSpasi(baris).replace(/^[|¦:;!•·~_\-]+/, "").trim();
  // Buang awalan satu huruf nyasar dari OCR, mis. "J Serv 5%".
  teks = teks.replace(
    /^[A-Za-z]\s+(?=(?:biaya\s+)?(?:service|servis|serv|sc|pb|ppn|pajak|tax|vat|gst|diskon|disc|discount|potongan|hemat|voucher|promo|cashback|rebate|pembulatan|rounding|penyesuaian|adjustment|admin(?:istrasi)?|packing|kemasan|ongkir|delivery|fee|charge)\b)/i,
    ""
  );
  let jenis: JenisPenyesuaianStruk | null = null;
  let nama = "";

  if (/^(?:biaya\s+)?(?:service|servis|serv)(?:\s+charge)?\b|^sc\b/i.test(teks)) {
    jenis = "service";
    nama = `Service${labelPersen(teks)}`;
  } else if (/^(?:pb\s*\.?\s*[1il]|pbb|ppn|pajak|tax|vat|gst)\b/i.test(teks)) {
    jenis = "pajak";
    if (/^ppn\b/i.test(teks)) nama = `PPN${labelPersen(teks)}`;
    else if (/^(?:pb\s*\.?\s*[1il]|pbb)\b/i.test(teks)) nama = `PB1${labelPersen(teks)}`;
    else nama = `Pajak${labelPersen(teks)}`;
  } else if (
    /^(?:biaya\s+(?:admin(?:istrasi)?|layanan|antar|kirim|ongkir|packing|kemasan|platform)|admin(?:istrasi)?|packing|kemasan|ongkos\s+kirim|ongkir|delivery|fee|charge)\b/i.test(
      teks
    )
  ) {
    jenis = "biaya";
    if (/admin/i.test(teks)) nama = "Biaya Admin";
    else if (/layanan|service|charge|fee/i.test(teks)) nama = "Biaya Layanan";
    else if (/packing|kemasan/i.test(teks)) nama = "Biaya Kemasan";
    else if (/ongkir|antar|kirim|delivery/i.test(teks)) nama = "Ongkir";
    else nama = "Biaya Tambahan";
  } else if (/^(?:diskon|disc|discount|potongan|hemat|voucher|promo|cashback|rebate)\b/i.test(teks)) {
    jenis = "diskon";
    nama = `Diskon${labelPersen(teks)}`;
  } else if (/^(?:pembulatan|rounding|penyesuaian|adjustment)\b/i.test(teks)) {
    jenis = "pembulatan";
    nama = "Pembulatan";
  }
  if (!jenis) return null;

  const cocok = teks.match(POLA_NOMINAL_PENYESUAIAN);
  if (!cocok) return null;
  const nilai = parseNominal(cocok[3]);
  if (nilai === null || nilai <= 0) return null;

  // Nominal negatif bisa ditulis "-5.000", "5.000-", atau "(5.000)".
  const negatifEksplisit =
    Boolean(cocok[2]) ||
    Boolean(cocok[1] && cocok[4]) ||
    /\d\s*-$/.test(cocok[0]);
  const jumlah = jenis === "diskon" || negatifEksplisit ? -nilai : nilai;
  return { jenis, nama, jumlah };
}

export function parseStruk(teksOcr: string): HasilParseStruk {
  const barisMentah = teksOcr.replace(/\r\n?/g, "\n").split("\n");
  const items: ItemStruk[] = [];
  const rincian: RincianStruk = {
    subtotal: null,
    service: 0,
    pajak: 0,
    biaya: 0,
    diskon: 0,
    pembulatan: 0,
  };
  let merchant = "";
  let total: number | null = null;
  let kandidatTotal: BarisTotal | null = null;
  let urutanBaris = 0;
  let posisiTotal = -1;
  let posisiPenyesuaianTerakhir = -1;
  let pajakSudahTermasuk = false;

  // Merchant ditebak dari baris awal yang mengandung huruf dan bukan header nomor.
  for (const mentah of barisMentah.slice(0, 8)) {
    const baris = rapikanSpasi(mentah.replace(/\u00a0/g, " ")).replace(
      /^[.*#\-•\s:|]+/,
      ""
    );
    if (!baris) continue;
    if (abaikanBaris(baris)) continue;
    if (parseBarisTotal(baris)) continue;
    if (parseBarisPenyesuaian(baris)) continue;
    if (!/[A-Za-z]{3,}/.test(baris)) continue;
    if (!namaItemLayak(baris)) continue;
    if (uraiBarisHarga(baris) !== null) continue;
    merchant = baris
      .replace(/^[*#\-•\s]+/, "")
      .replace(/[^\w\s.&'/-]/g, "")
      .trim()
      .slice(0, 80);
    if (merchant) break;
  }

  let pendingName = "";
  const merchantBersih = rapikanSpasi(merchant);

  for (const mentah of barisMentah) {
    urutanBaris += 1;
    const baris = rapikanSpasi(
      rapatkanAngka(mentah.replace(/\u00a0/g, " "))
    ).replace(/^[.*#\-•\s:]+/, "");
    if (!baris) continue;
    // Baris nama toko jangan dianggap nama item.
    if (merchantBersih && baris === merchantBersih) continue;
    // Kode toko / nomor telepon panjang (mis. "MANGGA BESAR RAYA/001 0888...")
    // bukan barang.
    if (/\b\d{10,}\b/.test(baris)) {
      pendingName = "";
      continue;
    }

    const totalLine = parseBarisTotal(baris);
    if (totalLine) {
      if (
        totalLine.nilai !== null &&
        (!kandidatTotal || totalLine.prioritas >= kandidatTotal.prioritas)
      ) {
        kandidatTotal = totalLine;
        posisiTotal = urutanBaris;
      }
      pendingName = "";
      continue;
    }

    const subtotalLine = parseBarisSubtotal(baris);
    if (subtotalLine !== null) {
      rincian.subtotal = subtotalLine;
      pendingName = "";
      continue;
    }

    // Baris rincian PPN "DPP= ... PPN= ..." hanya info pajak yang sudah
    // termasuk dalam harga barang, jangan ditambahkan lagi ke total.
    if (
      /^(?:ppn|pajak|tax|vat|gst)\b/i.test(baris) &&
      /\bdpp\b/i.test(baris)
    ) {
      pajakSudahTermasuk = true;
      pendingName = "";
      continue;
    }

    const penyesuaian = parseBarisPenyesuaian(baris);
    if (penyesuaian) {
      posisiPenyesuaianTerakhir = urutanBaris;
      items.push({
        nama: penyesuaian.nama,
        jumlah: penyesuaian.jumlah,
        qty: null,
        penyesuaian: penyesuaian.jenis,
      });
      if (penyesuaian.jenis === "service") rincian.service += penyesuaian.jumlah;
      else if (penyesuaian.jenis === "pajak") rincian.pajak += penyesuaian.jumlah;
      else if (penyesuaian.jenis === "biaya") rincian.biaya += penyesuaian.jumlah;
      else if (penyesuaian.jenis === "diskon") rincian.diskon += Math.abs(penyesuaian.jumlah);
      else rincian.pembulatan += penyesuaian.jumlah;
      pendingName = "";
      continue;
    }

    if (abaikanBaris(baris)) {
      pendingName = "";
      continue;
    }

    const harga = uraiBarisHarga(baris) ?? uraiBarisQtyDiAwal(baris);
    if (!harga) {
      // Kemungkinan nama item yang harganya ada di baris berikutnya.
      if (/[A-Za-z]{2,}/.test(baris) && !/^[\d\s.,:/\-]+$/.test(baris)) {
        const namaBaris = bersihkanNamaItem(baris);
        if (namaBaris.length >= 2) {
          const barisBernomor = /^\d{1,2}[.)]\s+/.test(baris);
          const gabung =
            pendingName && !barisBernomor ? `${pendingName} ${namaBaris}` : namaBaris;
          pendingName = rapikanSpasi(gabung).slice(0, 100);
        }
      }
      continue;
    }
    if (harga.harga <= 0 || harga.harga > 999_999_999) continue;

    const namaBersih = bersihkanNamaItem(harga.namaMentah);
    const tampakQty =
      /^\d[\w\s.,/]*?\s*[xX×*@]\s*(?:rp\.?\s*)?[\d.,]+/i.test(harga.namaMentah) ||
      /^\d+\s+(?:lusin|pcs|buah|kg|gram|gr|ml|l|liter|pack|bungkus|botol|gelas|porsi|cup|box|dus|sachet)\b/i.test(
        harga.namaMentah
      );
    let nama = "";
    if (pendingName && tampakQty) {
      // Baris "1 lusin x 36.000 Rp 36.000" memakai nama item dari baris sebelumnya.
      nama = pendingName;
    } else if (
      /[A-Za-z]{2,}/.test(namaBersih) &&
      !/^[\d\s.,:/\-]+$/.test(namaBersih)
    ) {
      nama = namaBersih;
    } else if (pendingName) {
      nama = pendingName;
    } else {
      continue;
    }

    nama = rapikanSpasi(nama).slice(0, 160);
    if (!nama || nama.length < 2) continue;
    if (abaikanBaris(nama)) continue;
    if (!namaItemLayak(nama)) continue;

    items.push({ nama, jumlah: harga.harga, qty: harga.qty });
    pendingName = "";
  }

  total = kandidatTotal?.nilai ?? null;

  // Kalau baris service/pajak/diskon tercetak SETELAH baris total (mis. struk
  // hanya menulis "TOTAL" sebelum pajak, tanpa "GRAND TOTAL"), total itu masih
  // subtotal — pakai jumlah seluruh baris sebagai total akhir.
  if (total !== null && posisiPenyesuaianTerakhir > posisiTotal) {
    total = items.reduce((s, i) => s + i.jumlah, 0);
  }

  // Kalau struk menyebut pajak/service tapi nominalnya tidak terbaca OCR,
  // jadikan selisih total sebagai baris penyesuaian supaya total tetap cocok.
  if (total !== null) {
    const jumlahBaris = items.reduce((s, i) => s + i.jumlah, 0);
    const selisih = total - jumlahBaris;
    if (
      selisih > 0 &&
      selisih <= total * 0.5 &&
      !pajakSudahTermasuk &&
      /\b(ppn|pb\s*\.?\s*[1il]|pajak|tax|service|servis|biaya\s+(?:admin|layanan))\b/i.test(
        teksOcr
      )
    ) {
      items.push({
        nama: "Pajak & biaya",
        jumlah: selisih,
        qty: null,
        penyesuaian: "pajak",
      });
      rincian.pajak += selisih;
    } else if (
      Math.abs(selisih) > 0 &&
      Math.abs(selisih) <= 1000 &&
      /\b(pembulatan|rounding)\b/i.test(teksOcr)
    ) {
      items.push({
        nama: "Pembulatan",
        jumlah: selisih,
        qty: null,
        penyesuaian: "pembulatan",
      });
      rincian.pembulatan += selisih;
    }
  }

  // Kalau baris "Total" gagal terbaca tapi "Subtotal" terbaca dan tidak ada
  // pajak/service yang terlihat, anggap subtotal sebagai total struk supaya
  // pengguna tetap dapat peringatan bila ada item yang terlewat.
  if (
    total === null &&
    rincian.subtotal !== null &&
    !items.some((i) => i.penyesuaian) &&
    !/\b(ppn|pb\s*\.?\s*[1il]|pajak|tax|service|servis|biaya\s+(?:admin|layanan))\b/i.test(
      teksOcr
    )
  ) {
    total = rincian.subtotal;
  }

  return { merchant, items, total, rincian };
}

// ============================================================
// Penggabungan hasil beberapa pass OCR (preprocessing berbeda)
// ============================================================

function normalNamaStruk(nama: string): string {
  return nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function jarakLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let sebelum = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const baris = [i];
    for (let j = 1; j <= b.length; j++) {
      const biaya = a[i - 1] === b[j - 1] ? 0 : 1;
      baris[j] = Math.min(baris[j - 1] + 1, sebelum[j] + 1, sebelum[j - 1] + biaya);
    }
    sebelum = baris;
  }
  return sebelum[b.length];
}

function kemiripanNamaStruk(a: string, b: string): number {
  const na = normalNamaStruk(a);
  const nb = normalNamaStruk(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = na.split(" ").filter((t) => t.length >= 2);
  const tb = nb.split(" ").filter((t) => t.length >= 2);
  const terpakai = new Set<number>();
  let sama = 0;
  for (const t of ta) {
    const idx = tb.findIndex((u, i) => !terpakai.has(i) && u === t);
    if (idx >= 0) {
      terpakai.add(idx);
      sama++;
    }
  }
  const irisan = sama / (ta.length + tb.length - sama || 1);
  const lev = 1 - jarakLevenshtein(na, nb) / Math.max(na.length, nb.length);
  return Math.max(irisan, lev);
}

function skorPilihanHasilStruk(h: HasilParseStruk): number {
  const itemReguler = h.items.filter((i) => !i.penyesuaian);
  let skor =
    itemReguler.length * 100 +
    (h.total !== null ? 20 : 0) +
    (h.rincian.subtotal !== null ? 10 : 0) +
    h.items.length;
  if (h.total !== null) {
    const jumlahNilai = h.items.reduce((s, i) => s + i.jumlah, 0);
    // Hasil yang jumlah itemnya cocok dengan total struk lebih bisa dipercaya.
    skor += jumlahNilai === h.total ? 150 : -100;
  }
  return skor;
}

/**
 * Saring nama item hasil OCR dari teks sampah (simbol acak, potongan kata
 * satu-dua huruf, dsb). Nama barang sah minimal punya satu kata bermakna.
 */
function namaItemLayak(nama: string): boolean {
  const teks = rapikanSpasi(nama);
  if (teks.length < 3) return false;
  if (/^[^A-Za-z0-9]/.test(teks)) return false;
  if (/[=|<>^~{}[\]\\"`;:]/.test(teks)) return false;
  if (/\.\./.test(teks)) return false;
  const token = teks.split(" ").filter(Boolean);
  const tokenLayak = token.filter(
    (t) => /^[A-Za-z][A-Za-z'&./-]{2,}$/.test(t) && /[aAiIuUeEoO]/.test(t)
  );
  if (tokenLayak.length === 0) return false;
  const tokenSatuHuruf = token.filter(
    (t) => t.length === 1 && /[A-Za-z]/.test(t)
  ).length;
  if (tokenSatuHuruf > 1) return false;
  const huruf = (teks.match(/[A-Za-z]/g) || []).length;
  return huruf / teks.replace(/\s/g, "").length >= 0.55;
}

/**
 * Gabungkan hasil parse dari dua pass OCR (mis. foto "lembut" dan "lokal").
 * Item dari pass yang lebih lengkap jadi acuan; item yang hanya terbaca di
 * pass lain ditambahkan bila belum ada padanannya (nama mirip + nominal sama
 * dianggap barang yang sama). Total/subtotal yang kosong saling dilengkapi.
 */
export function gabungkanHasilStruk(
  a: HasilParseStruk,
  b: HasilParseStruk
): HasilParseStruk {
  const [utama, lain] =
    skorPilihanHasilStruk(b) > skorPilihanHasilStruk(a) ? [b, a] : [a, b];

  const reguler: ItemStruk[] = utama.items
    .filter((i) => !i.penyesuaian)
    .map((i) => ({ ...i }));
  const penyesuaian: ItemStruk[] = utama.items
    .filter((i) => i.penyesuaian)
    .map((i) => ({ ...i }));

  const dasarReguler = reguler.length;

  const sudahMiripDenganReguler = (item: ItemStruk): boolean => {
    for (let i = 0; i < reguler.length; i++) {
      if (kemiripanNamaStruk(reguler[i].nama, item.nama) >= 0.6) return true;
    }
    return false;
  };

  // Kalau pass lain jauh lebih buruk (mis. banyak item sampah), jangan
  // tambahkan item darinya; cukup pakai total/subtotalnya bila perlu.
  const lainLayakMenambah =
    skorPilihanHasilStruk(lain) >= skorPilihanHasilStruk(utama) * 0.5;

  const terpakai = new Set<number>();
  for (const item of lain.items) {
    if (item.penyesuaian) continue;
    if (!lainLayakMenambah) break;
    if (!item.nama || item.jumlah <= 0) continue;

    // Cocokkan dengan item acuan yang nominalnya sama dan namanya mirip.
    let indeksCocok = -1;
    let kemiripanTerbaik = 0;
    for (let i = 0; i < dasarReguler; i++) {
      if (terpakai.has(i)) continue;
      if (reguler[i].jumlah !== item.jumlah) continue;
      const kemiripan = kemiripanNamaStruk(reguler[i].nama, item.nama);
      if (kemiripan >= 0.6 && kemiripan > kemiripanTerbaik) {
        kemiripanTerbaik = kemiripan;
        indeksCocok = i;
      }
    }
    if (indeksCocok >= 0) {
      terpakai.add(indeksCocok);
      continue;
    }
    // Nama sama tapi nominal beda (salah baca OCR) atau sudah ditambahkan:
    // pertahankan versi acuan.
    if (sudahMiripDenganReguler(item)) continue;
    if (!namaItemLayak(item.nama)) continue;
    reguler.push({ ...item });
  }

  // Penyesuaian (pajak/service/diskon): pakai milik acuan; ambil dari pass
  // lain hanya untuk jenis yang belum ada.
  for (const item of lain.items) {
    if (!item.penyesuaian) continue;
    if (!lainLayakMenambah) break;
    if (item.jumlah === 0) continue;
    if (penyesuaian.some((p) => p.penyesuaian === item.penyesuaian)) continue;
    penyesuaian.push({ ...item });
  }

  const rincian: RincianStruk = {
    subtotal: utama.rincian.subtotal ?? lain.rincian.subtotal ?? null,
    service: 0,
    pajak: 0,
    biaya: 0,
    diskon: 0,
    pembulatan: 0,
  };
  for (const item of penyesuaian) {
    if (item.penyesuaian === "service") rincian.service += item.jumlah;
    else if (item.penyesuaian === "pajak") rincian.pajak += item.jumlah;
    else if (item.penyesuaian === "biaya") rincian.biaya += item.jumlah;
    else if (item.penyesuaian === "diskon") rincian.diskon += Math.abs(item.jumlah);
    else if (item.penyesuaian === "pembulatan") rincian.pembulatan += item.jumlah;
  }

  const semuaItems = [...reguler, ...penyesuaian];
  const jumlahSemua = semuaItems.reduce((s, i) => s + i.jumlah, 0);
  let total = utama.total ?? lain.total ?? null;
  // Kalau total dari pass acuan beda dengan total pass lain, pilih yang cocok
  // dengan jumlah seluruh item hasil gabungan (mis. OCR salah baca 92.400
  // menjadi 52.400 di satu pass, sedangkan pass lain membaca 92.400).
  const kandidatTotal = [utama.total, lain.total].filter(
    (t): t is number => t !== null && t > 0
  );
  if (
    (total === null || total !== jumlahSemua) &&
    jumlahSemua > 0 &&
    kandidatTotal.includes(jumlahSemua)
  ) {
    total = jumlahSemua;
  }
  if (total === null && rincian.subtotal !== null && penyesuaian.length === 0) {
    total = rincian.subtotal;
  }

  return {
    merchant: utama.merchant || lain.merchant,
    items: semuaItems,
    total,
    rincian,
  };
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
      "indomi",
      "pop mie",
      "sarimi",
      "supermi",
      "mie sedap",
      "le mineral",
      "cleo",
      "ade",
      "teh botol",
      "teh pucuk",
      "mizone",
      "you c",
      "yakult",
      "ultramilk",
      "bear brand",
      "chitato",
      "qtela",
      "taro",
      "nissin",
      "tango",
      "wafer",
      "lemonia",
      "lemon",
      "cola",
      "warung",
      "resto",
      "restoran",
      "kafe",
      "cafe",
      "kedai",
      "rumah makan",
      "pasta",
      "cappuccino",
      "cappucinne",
      "cheezy",
      "freezy",
      "roma",
      "sari roti",
      "sariwangi",
      "fresh tea",
      "golda",
      "abc",
      "indocafe",
      "white koffie",
      "nutrisari",
      "ovaltine",
      "quaker",
      "cereal",
      "sosis",
      "nugget",
      "siomay",
      "bubur",
      "pecel",
      "gado",
      "rendang",
      "sambal",
      "saos",
      "royco",
      "masako",
      "sasa",
      "ladaku",
      "blue band",
      "bimoli",
      "sania",
      "fortune",
      "keripik",
      "kerupuk",
      "kue",
      "donat",
      "croissant",
      "pudding",
      "cream",
      "creme",
      "chocolat",
      "chocolate",
      "choco",
      "bread",
      "pastry",
      "bakery",
      "cake",
      "muffin",
      "brownies",
      "waffle",
      "pancake",
      "toast",
      "butter",
      "boba",
      "sirup",
      "marjan",
      "energen",
      "makanan",
      "minuman",
      "air mineral",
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
      "dexlite",
      "goride",
      "gocar",
      "grabcar",
      "grabbike",
      "maxim",
      "indrive",
      "bluebird",
      "taxi",
      "krl",
      "mrt",
      "lrt",
      "transjakarta",
      "trans jakarta",
      "angkot",
      "tiket.com",
      "traveloka",
      "park",
      "valet",
      "ojol",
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
      "pam",
      "orbit",
      "telkomsel",
      "indosat",
      "smartfren",
      "by.u",
      "elpiji",
      "disney",
      "vidio",
      "canva",
      "adobe",
      "icloud",
      "google one",
      "microsoft",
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
      "visine",
      "tetes mata",
      "medical",
      "masker medis",
      "kimia farma",
      "k24",
      "guardian",
      "watsons",
      "panadol",
      "bodrex",
      "promag",
      "antasida",
      "mylanta",
      "enervon",
      "becom",
      "imboost",
      "puskesmas",
      "laboratorium",
      "dental",
      "kacamata",
      "optik",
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
      "atk",
      "ukt",
      "bimbel",
      "udemy",
      "coursera",
      "jilid",
      "penghapus",
      "penggaris",
      "kalkulator",
      "binder",
      "klip",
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
      "xxi",
      "cgv",
      "cinepolis",
      "nonton",
      "film",
      "psn",
      "nintendo",
      "diamonds",
      "voucher game",
      "rekreasi",
      "tiket masuk",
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
      "baf",
      "mega finance",
      "fif",
      "indodana",
      "julo",
      "spaylater",
      "shopee paylater",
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
      "ipos",
      "stockbit",
      "gotrade",
      "pintu",
      "indodax",
      "tokocrypto",
      "bitcoin",
      "pegadaian",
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
      "pintu",
      "jendela",
      "kunci",
      "gembok",
      "bor",
      "paku",
      "semen",
      "pasir",
      "bata",
      "kuas",
      "selang",
      "stop kontak",
      "saklar",
      "genteng",
      "plafon",
      "keramik",
      "closet",
      "shower",
      "mesin cuci",
      "kulkas",
      "televisi",
      "gorden",
      "tirai",
      "karpet",
      "keset",
      "ac",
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
      "kondisioner",
      "mouthwash",
      "lotion",
      "facial wash",
      "face wash",
      "toner",
      "serum",
      "sunscreen",
      "bedak",
      "lipstik",
      "lipstick",
      "maskara",
      "downy",
      "attack",
      "daia",
      "so klin",
      "mama lemon",
      "pembersih",
      "pengkilap",
      "wipol",
      "merries",
      "obat nyamuk",
      "sedot wc",
      "plunger",
      "tempat sampah",
      "plastik",
      "kresek",
      "wadah",
      "kotak makan",
      "tumbler",
      "lap",
      "guling",
      "selimut",
      "kemeja",
      "jaket",
      "rok",
      "dress",
      "gamis",
      "hijab",
      "jilbab",
      "mukena",
      "kaus kaki",
      "slipper",
      "dompet",
      "koper",
      "jam tangan",
      "aksesoris",
      "kabel data",
      "powerbank",
      "korek",
      "sunsilk",
      "head & shoulders",
      "head and shoulders",
      "vaseline",
      "emina",
      "somethinc",
      "implora",
      "pisau",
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

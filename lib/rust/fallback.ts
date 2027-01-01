// Fallback TypeScript murni — logikanya harus identik dengan
// rust/manymoney-core/src/lib.rs (fungsi hitung_tahun, hitung_ringkasan,
// hitung_laporan_tahunan).

import type {
  AnggaranHasil,
  BulanTotal,
  KategoriTotal,
  LaporanTahunanInput,
  LaporanTahunanOutput,
  RingkasanInput,
  RingkasanOutput,
  TransaksiHitung,
} from "./tipe";

function bulat2(x: number): number {
  // Math.round di JS membulatkan -0.5 ke arah +∞, Rust rounds half away from zero.
  return (Math.sign(x) * Math.round(Math.abs(x) * 100)) / 100;
}

function pecahTanggal(s: string): { tahun: number; bulan: number } | null {
  const bagian = s.split("-");
  if (bagian.length !== 3) return null;
  if (!bagian.every((b) => /^\d+$/.test(b))) return null;
  const tahun = Number(bagian[0]);
  const bulan = Number(bagian[1]);
  const hari = Number(bagian[2]);
  if (!Number.isInteger(tahun) || !Number.isInteger(bulan) || !Number.isInteger(hari)) return null;
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null;
  return { tahun, bulan };
}

function jumlahValid(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function urutkanKategori(daftar: KategoriTotal[]): KategoriTotal[] {
  return daftar.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.kategori_id !== b.kategori_id) return a.kategori_id < b.kategori_id ? -1 : 1;
    if (a.jenis !== b.jenis) return a.jenis < b.jenis ? -1 : 1;
    return 0;
  });
}

function kunciKategori(kategori_id: string, jenis: string): string {
  return `${jenis}\u0000${kategori_id}`;
}

function pecahKunci(kunci: string): { jenis: "pemasukan" | "pengeluaran"; kategori_id: string } {
  const [jenis, ...sisa] = kunci.split("\u0000");
  return {
    jenis: jenis === "pemasukan" ? "pemasukan" : "pengeluaran",
    kategori_id: sisa.join("\u0000"),
  };
}

type HasilTahun = {
  total_pemasukan: number;
  total_pengeluaran: number;
  per_bulan: BulanTotal[];
  per_kategori: KategoriTotal[];
};

function hitungTahunJs(transaksi: TransaksiHitung[], tahun: number): HasilTahun {
  const per_bulan: BulanTotal[] = Array.from({ length: 12 }, (_, i) => ({
    bulan: i + 1,
    pemasukan: 0,
    pengeluaran: 0,
    selisih: 0,
  }));
  const petaKategori = new Map<string, number>();

  for (const t of transaksi) {
    if (!jumlahValid(Number(t.jumlah))) continue;
    const tgl = pecahTanggal(t.tanggal);
    if (!tgl) continue;
    if (tgl.tahun !== tahun) continue;
    const slot = per_bulan[tgl.bulan - 1];
    if (t.jenis === "pemasukan") slot.pemasukan += t.jumlah;
    else if (t.jenis === "pengeluaran") slot.pengeluaran += t.jumlah;
    else continue;
    const kunci = kunciKategori(t.kategori_id, t.jenis);
    petaKategori.set(kunci, (petaKategori.get(kunci) ?? 0) + t.jumlah);
  }

  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  for (const b of per_bulan) {
    b.pemasukan = bulat2(b.pemasukan);
    b.pengeluaran = bulat2(b.pengeluaran);
    b.selisih = bulat2(b.pemasukan - b.pengeluaran);
    totalPemasukan += b.pemasukan;
    totalPengeluaran += b.pengeluaran;
  }

  const per_kategori: KategoriTotal[] = [];
  petaKategori.forEach((total, kunci) => {
    const { jenis, kategori_id } = pecahKunci(kunci);
    per_kategori.push({ kategori_id, jenis, total: bulat2(total) });
  });
  urutkanKategori(per_kategori);

  return {
    total_pemasukan: bulat2(totalPemasukan),
    total_pengeluaran: bulat2(totalPengeluaran),
    per_bulan,
    per_kategori,
  };
}

export function hitungRingkasanJs(input: RingkasanInput): RingkasanOutput {
  const hasilTahun = hitungTahunJs(input.transaksi, input.tahun);
  const bulan = Math.min(12, Math.max(1, Math.trunc(input.bulan)));

  let pemasukanBulan = 0;
  let pengeluaranBulan = 0;
  const petaKategori = new Map<string, number>();
  const terpakai = new Map<string, number>();

  for (const t of input.transaksi) {
    if (!jumlahValid(Number(t.jumlah))) continue;
    const tgl = pecahTanggal(t.tanggal);
    if (!tgl) continue;
    if (tgl.tahun !== input.tahun || tgl.bulan !== bulan) continue;
    if (t.jenis === "pemasukan") pemasukanBulan += t.jumlah;
    else if (t.jenis === "pengeluaran") {
      pengeluaranBulan += t.jumlah;
      terpakai.set(t.kategori_id, (terpakai.get(t.kategori_id) ?? 0) + t.jumlah);
    } else continue;
    const kunci = kunciKategori(t.kategori_id, t.jenis);
    petaKategori.set(kunci, (petaKategori.get(kunci) ?? 0) + t.jumlah);
  }

  const per_kategori: KategoriTotal[] = [];
  petaKategori.forEach((total, kunci) => {
    const { jenis, kategori_id } = pecahKunci(kunci);
    per_kategori.push({ kategori_id, jenis, total: bulat2(total) });
  });
  urutkanKategori(per_kategori);

  const targetMulai = `${String(input.tahun).padStart(4, "0")}-${String(bulan).padStart(2, "0")}-01`;

  const anggaran: AnggaranHasil[] = input.anggaran
    .filter((a) => a.periode === "bulanan" && a.tanggal_mulai === targetMulai)
    .map((a) => {
      const nilai = bulat2(a.jumlah);
      const pakai = bulat2(terpakai.get(a.kategori_id) ?? 0);
      const persen = nilai > 0 ? bulat2((pakai / nilai) * 100) : 0;
      return {
        kategori_id: a.kategori_id,
        periode: a.periode,
        tanggal_mulai: a.tanggal_mulai,
        anggaran: nilai,
        terpakai: pakai,
        sisa: bulat2(nilai - pakai),
        persen,
      };
    })
    .sort((a, b) => (a.kategori_id < b.kategori_id ? -1 : a.kategori_id > b.kategori_id ? 1 : 0));

  const pemasukan = bulat2(pemasukanBulan);
  const pengeluaran = bulat2(pengeluaranBulan);

  return {
    total_pemasukan: pemasukan,
    total_pengeluaran: pengeluaran,
    selisih: bulat2(pemasukan - pengeluaran),
    per_bulan: hasilTahun.per_bulan,
    per_kategori,
    anggaran,
  };
}

export function hitungLaporanTahunanJs(input: LaporanTahunanInput): LaporanTahunanOutput {
  const hasil = hitungTahunJs(input.transaksi, input.tahun);
  return {
    tahun: input.tahun,
    total_pemasukan: hasil.total_pemasukan,
    total_pengeluaran: hasil.total_pengeluaran,
    selisih: bulat2(hasil.total_pemasukan - hasil.total_pengeluaran),
    rata_pengeluaran_bulanan: bulat2(hasil.total_pengeluaran / 12),
    per_bulan: hasil.per_bulan,
    per_kategori: hasil.per_kategori,
  };
}

// ============================================================
// Helper format angka, rupiah, dan tanggal (locale Indonesia)
// ============================================================

const FORMATTER_RUPIAH = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const FORMATTER_RINGKAS = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const NAMA_BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function angkaAman(nilai: number): number {
  return Number.isFinite(nilai) ? nilai : 0;
}

/** Rp1.250.000 */
export function formatRupiah(nilai: number): string {
  return FORMATTER_RUPIAH.format(Math.round(angkaAman(nilai))).replace(/\u00a0/g, " ");
}

/** Rp1,3 jt — untuk sumbu grafik / ruang sempit */
export function formatRupiahRingkas(nilai: number): string {
  const aman = angkaAman(nilai);
  if (Math.abs(aman) < 1000) return formatRupiah(aman);
  const tanda = aman < 0 ? "-" : "";
  return `${tanda}Rp${FORMATTER_RINGKAS.format(Math.abs(aman))}`;
}

/** Angka dengan pemisah ribuan titik: 1250000 -> "1.250.000" */
export function formatAngka(nilai: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Math.round(angkaAman(nilai))
  );
}

function keDateUTC(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** "5 Jan 2027" */
export function formatTanggal(iso: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(keDateUTC(iso));
}

/** "5 Januari 2027" */
export function formatTanggalPanjang(iso: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(keDateUTC(iso));
}

/** "Senin, 5 Januari 2027" */
export function formatTanggalLengkap(iso: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(keDateUTC(iso));
}

export function formatBulanTahun(tahun: number, bulan: number): string {
  return `${NAMA_BULAN[bulan - 1] ?? "-"} ${tahun}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Tanggal hari ini menurut zona WIB (Asia/Jakarta), format YYYY-MM-DD */
export function tanggalHariIniWIB(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function bagianTanggal(iso: string): { tahun: number; bulan: number; hari: number } {
  const [t, b, h] = iso.split("-").map((n) => parseInt(n, 10));
  return { tahun: t || 1970, bulan: b || 1, hari: h || 1 };
}

export function tanggalMulaiPeriode(periode: "bulanan" | "tahunan", tahun: number, bulan: number): string {
  if (periode === "tahunan") return `${tahun}-01-01`;
  return `${tahun}-${pad2(bulan)}-01`;
}

export function hariDalamBulan(tahun: number, bulan: number): number {
  return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
}

/** Input uang: "50000" -> "50.000" (hanya digit, maks 15 digit) */
export function formatAngkaInput(raw: string): string {
  const digit = raw.replace(/\D/g, "").slice(0, 15);
  if (!digit) return "";
  const tanpaNol = digit.replace(/^0+(?=\d)/, "");
  return tanpaNol.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "50.000" -> 50000 */
export function parseAngkaInput(formatted: string): number {
  const digit = formatted.replace(/\D/g, "");
  return digit ? parseInt(digit, 10) : 0;
}

export function persenFormat(persen: number): string {
  if (!Number.isFinite(persen)) return "0%";
  const dibulatkan = Math.round(persen * 10) / 10;
  return `${dibulatkan.toLocaleString("id-ID")}%`;
}

/** Escape sel CSV */
export function selCsv(nilai: string | number): string {
  const teks = String(nilai);
  if (/[";\n\r]/.test(teks)) return `"${teks.replace(/"/g, '""')}"`;
  return teks;
}

/** Unduh teks sebagai file (dipakai ekspor CSV) */
export function unduhFile(nama: string, isi: string, mime = "text/csv;charset=utf-8"): void {
  const blob = new Blob(["\uFEFF", isi], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ============================================================
// Manymoney Core (Rust -> WebAssembly)
// Mesin hitung ringkasan keuangan bulanan & laporan tahunan.
// Hasilnya identik dengan fallback TypeScript di
// lib/rust/fallback.ts — kalau WASM gagal dimuat, UI memakai
// fallback JS tanpa mengubah angka.
// ============================================================
#![allow(dead_code)]

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::alloc::{alloc, dealloc, Layout};
use std::cmp::Ordering;
use std::collections::HashMap;

// ===================== ABI WASM =====================

#[no_mangle]
pub extern "C" fn mm_alloc(size: usize) -> *mut u8 {
    let real = if size == 0 { 1 } else { size };
    unsafe {
        let layout = Layout::from_size_align_unchecked(real, 1);
        alloc(layout)
    }
}

#[no_mangle]
pub extern "C" fn mm_dealloc(ptr: *mut u8, size: usize) {
    if ptr.is_null() {
        return;
    }
    let real = if size == 0 { 1 } else { size };
    unsafe {
        let layout = Layout::from_size_align_unchecked(real, 1);
        dealloc(ptr, layout);
    }
}

fn finish_json(value: Value) -> u64 {
    let text = match serde_json::to_string(&value) {
        Ok(s) => s,
        Err(_) => String::from("{\"__rust_error\":\"serialize gagal\"}"),
    };
    let bytes = text.into_bytes();
    let boxed = bytes.into_boxed_slice();
    let len = boxed.len();
    let ptr = Box::into_raw(boxed) as *mut u8;
    ((ptr as u64) << 32) | (len as u64)
}

fn err_json(message: impl std::fmt::Display) -> u64 {
    finish_json(json!({ "__rust_error": message.to_string() }))
}

/// Titik masuk tunggal dari JavaScript.
/// op 1 = RINGKASAN (bulan terpilih + 12 bulan dalam setahun + anggaran bulanan)
/// op 2 = LAPORAN_TAHUNAN (12 bulan + kategori setahun)
/// op 99 = PING
#[no_mangle]
pub extern "C" fn mm_call(op: u32, ptr: *const u8, len: usize) -> u64 {
    if ptr.is_null() {
        return err_json("pointer input kosong");
    }
    let slice = unsafe { std::slice::from_raw_parts(ptr, len) };
    let input: Value = match serde_json::from_slice(slice) {
        Ok(v) => v,
        Err(e) => return err_json(format!("JSON input tidak valid: {}", e)),
    };

    let result: Result<Value, String> = match op {
        1 => op_ringkasan(input),
        2 => op_laporan_tahunan(input),
        99 => Ok(json!({ "ok": true, "engine": "rust-wasm", "core": "manymoney-core" })),
        _ => Err(format!("op tidak dikenal: {}", op)),
    };

    match result {
        Ok(v) => finish_json(v),
        Err(e) => err_json(e),
    }
}

// ===================== TIPE INPUT =====================

#[derive(Debug, Clone, Deserialize)]
struct TransaksiInput {
    tanggal: String,
    jenis: String,
    jumlah: f64,
    #[serde(default)]
    kategori_id: String,
}

#[derive(Debug, Clone, Deserialize)]
struct AnggaranInput {
    kategori_id: String,
    #[serde(default)]
    periode: String,
    tanggal_mulai: String,
    jumlah: f64,
}

#[derive(Debug, Clone, Deserialize)]
struct RingkasanInput {
    #[serde(default)]
    transaksi: Vec<TransaksiInput>,
    #[serde(default)]
    anggaran: Vec<AnggaranInput>,
    tahun: i32,
    bulan: u8,
}

#[derive(Debug, Clone, Deserialize)]
struct LaporanTahunanInput {
    #[serde(default)]
    transaksi: Vec<TransaksiInput>,
    tahun: i32,
}

// ===================== TIPE OUTPUT =====================

#[derive(Debug, Clone, Serialize, PartialEq)]
struct BulanTotal {
    bulan: u8,
    pemasukan: f64,
    pengeluaran: f64,
    selisih: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
struct KategoriTotal {
    kategori_id: String,
    jenis: String,
    total: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
struct AnggaranHasil {
    kategori_id: String,
    periode: String,
    tanggal_mulai: String,
    anggaran: f64,
    terpakai: f64,
    sisa: f64,
    persen: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
struct RingkasanOutput {
    total_pemasukan: f64,
    total_pengeluaran: f64,
    selisih: f64,
    per_bulan: Vec<BulanTotal>,
    per_kategori: Vec<KategoriTotal>,
    anggaran: Vec<AnggaranHasil>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
struct LaporanTahunanOutput {
    tahun: i32,
    total_pemasukan: f64,
    total_pengeluaran: f64,
    selisih: f64,
    rata_pengeluaran_bulanan: f64,
    per_bulan: Vec<BulanTotal>,
    per_kategori: Vec<KategoriTotal>,
}

// ===================== HELPER =====================

fn bulat2(x: f64) -> f64 {
    (x * 100.0).round() / 100.0
}

fn pecah_tanggal(s: &str) -> Option<(i32, u8, u8)> {
    let mut bagian = s.split('-');
    let tahun = bagian.next()?.parse::<i32>().ok()?;
    let bulan = bagian.next()?.parse::<u8>().ok()?;
    let hari = bagian.next()?.parse::<u8>().ok()?;
    if bagian.next().is_some() {
        return None;
    }
    if !(1..=12).contains(&bulan) || !(1..=31).contains(&hari) {
        return None;
    }
    Some((tahun, bulan, hari))
}

fn jumlah_valid(n: f64) -> bool {
    n.is_finite() && n > 0.0
}

fn urutkan_kategori(daftar: &mut [KategoriTotal]) {
    daftar.sort_by(|a, b| {
        b.total
            .partial_cmp(&a.total)
            .unwrap_or(Ordering::Equal)
            .then_with(|| a.kategori_id.cmp(&b.kategori_id))
            .then_with(|| a.jenis.cmp(&b.jenis))
    });
}

struct HasilTahun {
    total_pemasukan: f64,
    total_pengeluaran: f64,
    per_bulan: Vec<BulanTotal>,
    per_kategori: Vec<KategoriTotal>,
}

fn hitung_tahun(transaksi: &[TransaksiInput], tahun: i32) -> HasilTahun {
    let mut per_bulan: Vec<BulanTotal> = (1..=12u8)
        .map(|b| BulanTotal {
            bulan: b,
            pemasukan: 0.0,
            pengeluaran: 0.0,
            selisih: 0.0,
        })
        .collect();

    let mut peta_kategori: HashMap<(String, String), f64> = HashMap::new();

    for t in transaksi {
        if !jumlah_valid(t.jumlah) {
            continue;
        }
        let Some((y, m, _h)) = pecah_tanggal(&t.tanggal) else {
            continue;
        };
        if y != tahun {
            continue;
        }
        let idx = (m - 1) as usize;
        match t.jenis.as_str() {
            "pemasukan" => per_bulan[idx].pemasukan += t.jumlah,
            "pengeluaran" => per_bulan[idx].pengeluaran += t.jumlah,
            _ => continue,
        }
        let kunci = (t.kategori_id.clone(), t.jenis.clone());
        *peta_kategori.entry(kunci).or_insert(0.0) += t.jumlah;
    }

    let mut total_pemasukan = 0.0;
    let mut total_pengeluaran = 0.0;
    for b in per_bulan.iter_mut() {
        b.pemasukan = bulat2(b.pemasukan);
        b.pengeluaran = bulat2(b.pengeluaran);
        b.selisih = bulat2(b.pemasukan - b.pengeluaran);
        total_pemasukan += b.pemasukan;
        total_pengeluaran += b.pengeluaran;
    }

    let mut per_kategori: Vec<KategoriTotal> = peta_kategori
        .into_iter()
        .map(|((kategori_id, jenis), total)| KategoriTotal {
            kategori_id,
            jenis,
            total: bulat2(total),
        })
        .collect();
    urutkan_kategori(&mut per_kategori);

    HasilTahun {
        total_pemasukan: bulat2(total_pemasukan),
        total_pengeluaran: bulat2(total_pengeluaran),
        per_bulan,
        per_kategori,
    }
}

fn hitung_ringkasan(data: &RingkasanInput) -> RingkasanOutput {
    let hasil_tahun = hitung_tahun(&data.transaksi, data.tahun);
    let bulan = data.bulan.clamp(1, 12);

    // Total bulan terpilih + rincian pengeluaran per kategori bulan terpilih
    let mut pemasukan_bulan = 0.0;
    let mut pengeluaran_bulan = 0.0;
    let mut peta_kategori: HashMap<(String, String), f64> = HashMap::new();
    let mut terpakai: HashMap<String, f64> = HashMap::new();

    for t in &data.transaksi {
        if !jumlah_valid(t.jumlah) {
            continue;
        }
        let Some((y, m, _h)) = pecah_tanggal(&t.tanggal) else {
            continue;
        };
        if y != data.tahun || m != bulan {
            continue;
        }
        match t.jenis.as_str() {
            "pemasukan" => pemasukan_bulan += t.jumlah,
            "pengeluaran" => {
                pengeluaran_bulan += t.jumlah;
                *terpakai.entry(t.kategori_id.clone()).or_insert(0.0) += t.jumlah;
            }
            _ => continue,
        }
        let kunci = (t.kategori_id.clone(), t.jenis.clone());
        *peta_kategori.entry(kunci).or_insert(0.0) += t.jumlah;
    }

    let mut per_kategori: Vec<KategoriTotal> = peta_kategori
        .into_iter()
        .map(|((kategori_id, jenis), total)| KategoriTotal {
            kategori_id,
            jenis,
            total: bulat2(total),
        })
        .collect();
    urutkan_kategori(&mut per_kategori);

    let target_mulai = format!("{:04}-{:02}-01", data.tahun, bulan);

    let mut anggaran: Vec<AnggaranHasil> = data
        .anggaran
        .iter()
        .filter(|a| a.periode == "bulanan" && a.tanggal_mulai == target_mulai)
        .map(|a| {
            let nilai = bulat2(a.jumlah);
            let pakai = bulat2(*terpakai.get(&a.kategori_id).unwrap_or(&0.0));
            let persen = if nilai > 0.0 {
                bulat2(pakai / nilai * 100.0)
            } else {
                0.0
            };
            AnggaranHasil {
                kategori_id: a.kategori_id.clone(),
                periode: a.periode.clone(),
                tanggal_mulai: a.tanggal_mulai.clone(),
                anggaran: nilai,
                terpakai: pakai,
                sisa: bulat2(nilai - pakai),
                persen,
            }
        })
        .collect();
    anggaran.sort_by(|a, b| a.kategori_id.cmp(&b.kategori_id));

    let pemasukan_bulan = bulat2(pemasukan_bulan);
    let pengeluaran_bulan = bulat2(pengeluaran_bulan);

    RingkasanOutput {
        total_pemasukan: pemasukan_bulan,
        total_pengeluaran: pengeluaran_bulan,
        selisih: bulat2(pemasukan_bulan - pengeluaran_bulan),
        per_bulan: hasil_tahun.per_bulan,
        per_kategori,
        anggaran,
    }
}

fn hitung_laporan_tahunan(data: &LaporanTahunanInput) -> LaporanTahunanOutput {
    let hasil = hitung_tahun(&data.transaksi, data.tahun);
    let selisih = bulat2(hasil.total_pemasukan - hasil.total_pengeluaran);
    LaporanTahunanOutput {
        tahun: data.tahun,
        total_pemasukan: hasil.total_pemasukan,
        total_pengeluaran: hasil.total_pengeluaran,
        selisih,
        rata_pengeluaran_bulanan: bulat2(hasil.total_pengeluaran / 12.0),
        per_bulan: hasil.per_bulan,
        per_kategori: hasil.per_kategori,
    }
}

fn op_ringkasan(input: Value) -> Result<Value, String> {
    let data: RingkasanInput = serde_json::from_value(input)
        .map_err(|e| format!("input ringkasan tidak valid: {}", e))?;
    if !(1..=12).contains(&data.bulan) {
        return Err(String::from("bulan harus di antara 1 dan 12"));
    }
    let hasil = hitung_ringkasan(&data);
    serde_json::to_value(hasil).map_err(|e| e.to_string())
}

fn op_laporan_tahunan(input: Value) -> Result<Value, String> {
    let data: LaporanTahunanInput = serde_json::from_value(input)
        .map_err(|e| format!("input laporan tidak valid: {}", e))?;
    let hasil = hitung_laporan_tahunan(&data);
    serde_json::to_value(hasil).map_err(|e| e.to_string())
}

// ===================== TES =====================

#[cfg(test)]
mod tests {
    use super::*;

    fn tx(tanggal: &str, jenis: &str, jumlah: f64, kategori_id: &str) -> TransaksiInput {
        TransaksiInput {
            tanggal: tanggal.to_string(),
            jenis: jenis.to_string(),
            jumlah,
            kategori_id: kategori_id.to_string(),
        }
    }

    fn anggaran(kategori_id: &str, periode: &str, tanggal_mulai: &str, jumlah: f64) -> AnggaranInput {
        AnggaranInput {
            kategori_id: kategori_id.to_string(),
            periode: periode.to_string(),
            tanggal_mulai: tanggal_mulai.to_string(),
            jumlah,
        }
    }

    #[test]
    fn ringkasan_bulan_dan_anggaran() {
        let data = RingkasanInput {
            tahun: 2027,
            bulan: 1,
            transaksi: vec![
                tx("2027-01-05", "pemasukan", 10_000_000.0, "gaji"),
                tx("2027-01-06", "pengeluaran", 1_500_000.0, "makan"),
                tx("2027-01-20", "pengeluaran", 500_000.0, "makan"),
                tx("2027-01-10", "pengeluaran", 2_000_000.0, "tempat"),
                // bulan lain——hanya masuk per_bulan, bukan total bulan terpilih
                tx("2027-02-02", "pengeluaran", 750_000.0, "makan"),
                // tahun lain——diabaikan
                tx("2026-12-31", "pengeluaran", 999_000.0, "makan"),
            ],
            anggaran: vec![
                anggaran("makan", "bulanan", "2027-01-01", 2_000_000.0),
                anggaran("tempat", "bulanan", "2027-01-01", 3_000_000.0),
                anggaran("makan", "bulanan", "2027-02-01", 1_000_000.0),
                anggaran("makan", "tahunan", "2027-01-01", 24_000_000.0),
            ],
        };

        let hasil = hitung_ringkasan(&data);

        assert_eq!(hasil.total_pemasukan, 10_000_000.0);
        assert_eq!(hasil.total_pengeluaran, 4_000_000.0);
        assert_eq!(hasil.selisih, 6_000_000.0);

        assert_eq!(hasil.per_bulan.len(), 12);
        assert_eq!(hasil.per_bulan[0].pengeluaran, 4_000_000.0);
        assert_eq!(hasil.per_bulan[1].pengeluaran, 750_000.0);
        assert_eq!(hasil.per_bulan[11].pengeluaran, 0.0);

        // anggaran: hanya 2 anggaran bulanan Januari (tahunan & Februari tidak ikut)
        assert_eq!(hasil.anggaran.len(), 2);
        let makan = hasil.anggaran.iter().find(|a| a.kategori_id == "makan").unwrap();
        assert_eq!(makan.anggaran, 2_000_000.0);
        assert_eq!(makan.terpakai, 2_000_000.0);
        assert_eq!(makan.sisa, 0.0);
        assert_eq!(makan.persen, 100.0);
        let tempat = hasil.anggaran.iter().find(|a| a.kategori_id == "tempat").unwrap();
        assert_eq!(tempat.terpakai, 2_000_000.0);
        assert_eq!(tempat.sisa, 1_000_000.0);
        assert_eq!(tempat.persen, 66.67);

        // per_kategori hanya bulan terpilih
        let makan_kat = hasil
            .per_kategori
            .iter()
            .find(|k| k.kategori_id == "makan" && k.jenis == "pengeluaran")
            .unwrap();
        assert_eq!(makan_kat.total, 2_000_000.0);
        assert_eq!(hasil.per_kategori.len(), 3);
        assert_eq!(hasil.per_kategori[0].total, 10_000_000.0);
    }

    #[test]
    fn anggaran_lebih_dari_100_persen() {
        let data = RingkasanInput {
            tahun: 2027,
            bulan: 3,
            transaksi: vec![tx("2027-03-03", "pengeluaran", 1_250.0, "kopi")],
            anggaran: vec![anggaran("kopi", "bulanan", "2027-03-01", 1_000.0)],
        };
        let hasil = hitung_ringkasan(&data);
        let a = &hasil.anggaran[0];
        assert_eq!(a.terpakai, 1_250.0);
        assert_eq!(a.sisa, -250.0);
        assert_eq!(a.persen, 125.0);
    }

    #[test]
    fn laporan_tahunan_menggabungkan_semua_bulan() {
        let data = LaporanTahunanInput {
            tahun: 2027,
            transaksi: vec![
                tx("2027-01-05", "pemasukan", 5_000_000.0, "gaji"),
                tx("2027-01-06", "pengeluaran", 1_000_000.0, "makan"),
                tx("2027-06-06", "pengeluaran", 2_000_000.0, "makan"),
                tx("2027-06-07", "pengeluaran", 500_000.0, "jalan"),
                tx("2028-01-01", "pemasukan", 9_999_999.0, "gaji"),
            ],
        };
        let hasil = hitung_laporan_tahunan(&data);
        assert_eq!(hasil.total_pemasukan, 5_000_000.0);
        assert_eq!(hasil.total_pengeluaran, 3_500_000.0);
        assert_eq!(hasil.selisih, 1_500_000.0);
        assert_eq!(hasil.rata_pengeluaran_bulanan, 291_666.67);
        assert_eq!(hasil.per_bulan[0].pengeluaran, 1_000_000.0);
        assert_eq!(hasil.per_bulan[5].pengeluaran, 2_500_000.0);
        let makan = hasil
            .per_kategori
            .iter()
            .find(|k| k.kategori_id == "makan")
            .unwrap();
        assert_eq!(makan.total, 3_000_000.0);
        assert_eq!(hasil.per_kategori[0].kategori_id, "gaji");
    }

    #[test]
    fn data_aneh_diabaikan() {
        let data = RingkasanInput {
            tahun: 2027,
            bulan: 1,
            transaksi: vec![
                tx("bukan-tanggal", "pengeluaran", 10_000.0, "x"),
                tx("2027-01-05", "transfer", 10_000.0, "x"),
                tx("2027-01-05", "pengeluaran", -50_000.0, "x"),
                tx("2027-01-05", "pengeluaran", 0.0, "x"),
                tx("2027-01-31", "pengeluaran", 0.1, "x"),
                tx("2027-01-31", "pengeluaran", 0.2, "x"),
            ],
            anggaran: vec![],
        };
        let hasil = hitung_ringkasan(&data);
        assert_eq!(hasil.total_pengeluaran, 0.3);
        assert_eq!(hasil.selisih, -0.3);
    }

    #[test]
    fn pecah_tanggal_validasi() {
        assert_eq!(pecah_tanggal("2027-01-05"), Some((2027, 1, 5)));
        assert_eq!(pecah_tanggal("2027-13-05"), None);
        assert_eq!(pecah_tanggal("2027-01"), None);
        assert_eq!(pecah_tanggal("2027-01-05-1"), None);
        assert_eq!(pecah_tanggal("abcd-01-05"), None);
    }
}

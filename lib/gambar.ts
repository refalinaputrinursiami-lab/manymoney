// Helper kompres gambar di browser (dipakai upload foto wishlist & scan struk).

function muatGambar(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak bisa dibaca."));
    img.src = url;
  });
}

async function gambarKeKanvas(file: File, maxSisi: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await muatGambar(url);
    const rasio = Math.min(1, maxSisi / Math.max(img.naturalWidth, img.naturalHeight));
    const lebar = Math.max(1, Math.round(img.naturalWidth * rasio));
    const tinggi = Math.max(1, Math.round(img.naturalHeight * rasio));
    const kanvas = document.createElement("canvas");
    kanvas.width = lebar;
    kanvas.height = tinggi;
    const ctx = kanvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, lebar, tinggi);
    ctx.drawImage(img, 0, 0, lebar, tinggi);
    return kanvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function kompresGambarKeBlob(
  file: File,
  maxSisi = 900,
  kualitas = 0.82
): Promise<Blob> {
  const kanvas = await gambarKeKanvas(file, maxSisi);
  return new Promise((resolve, reject) => {
    kanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gagal mengompres gambar."))),
      "image/jpeg",
      kualitas
    );
  });
}

export async function kompresGambarKeDataUrl(
  file: File,
  maxSisi = 1600,
  kualitas = 0.88
): Promise<string> {
  const kanvas = await gambarKeKanvas(file, maxSisi);
  return kanvas.toDataURL("image/jpeg", kualitas);
}

async function kanvasStruk(
  file: File,
  maxSisi: number,
  rotasi: 0 | 90 | 180 | 270
): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await muatGambar(url);
    const w0 = img.naturalWidth || img.width;
    const h0 = img.naturalHeight || img.height;
    if (!w0 || !h0) throw new Error("Ukuran gambar tidak terbaca.");

    const maxDim = Math.max(w0, h0);
    let skala = 1;
    if (maxDim > maxSisi) skala = maxSisi / maxDim;
    // Struk kecil / screenshot perlu diperbesar supaya huruf cukup tinggi untuk OCR.
    else if (maxDim < 1600) skala = Math.min(2.5, maxSisi / maxDim);

    const lebar = Math.max(1, Math.round(w0 * skala));
    const tinggi = Math.max(1, Math.round(h0 * skala));
    const putar = rotasi === 90 || rotasi === 270;

    const kanvas = document.createElement("canvas");
    kanvas.width = putar ? tinggi : lebar;
    kanvas.height = putar ? lebar : tinggi;
    const ctx = kanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas tidak tersedia.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, kanvas.width, kanvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.save();
    ctx.translate(kanvas.width / 2, kanvas.height / 2);
    if (rotasi) ctx.rotate((rotasi * Math.PI) / 180);
    ctx.drawImage(img, -lebar / 2, -tinggi / 2, lebar, tinggi);
    ctx.restore();

    return kanvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Siapkan foto struk untuk OCR:
 * - perbesar struk kecil agar tinggi huruf cukup,
 * - ubah ke grayscale + regangkan kontras,
 * - mode "lokal": hilangkan bayangan dengan normalisasi kontras lokal + penajaman
 *   (bagus untuk foto dengan bayangan/kontras tidak rata),
 * - mode "lembut": tanpa normalisasi lokal (lebih akurat untuk struk bersih
 *   yang hurufnya tipis, karena tidak ada detail yang hilang).
 */
export async function siapkanGambarStruk(
  file: File,
  opsi: {
    maxSisi?: number;
    rotasi?: 0 | 90 | 180 | 270;
    gaya?: "lokal" | "lembut";
  } = {}
): Promise<string> {
  const maxSisi = opsi.maxSisi ?? 2000;
  const gaya = opsi.gaya ?? "lokal";
  const kanvas = await kanvasStruk(file, maxSisi, opsi.rotasi ?? 0);
  const ctx = kanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas tidak tersedia.");

  const W = kanvas.width;
  const H = kanvas.height;
  const imageData = ctx.getImageData(0, 0, W, H);
  const data = imageData.data;
  const total = W * H;

  const gray = new Uint8ClampedArray(total);
  for (let i = 0, j = 0; j < total; i += 4, j++) {
    gray[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  const ternormalisasi = new Float32Array(total);
  if (gaya === "lembut") {
    // Tanpa normalisasi lokal: cukup pertahankan grayscale asli.
    for (let i = 0; i < total; i++) ternormalisasi[i] = gray[i];
  } else {
    // Integral image untuk menghitung rata-rata lokal O(1) per piksel.
    const sw = W + 1;
    const integral = new Uint32Array(sw * (H + 1));
    for (let y = 0; y < H; y++) {
      let rowSum = 0;
      const base = y * W;
      const barisIni = (y + 1) * sw;
      const barisLalu = y * sw;
      for (let x = 0; x < W; x++) {
        rowSum += gray[base + x];
        integral[barisIni + x + 1] = integral[barisLalu + x + 1] + rowSum;
      }
    }

    const radius = Math.max(8, Math.round(Math.min(W, H) / 22));
    const gain = 2.6;
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(H, y + radius + 1);
      const barisAtas = y0 * sw;
      const barisBawah = y1 * sw;
      const base = y * W;
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(W, x + radius + 1);
        const jumlah =
          integral[barisBawah + x1] -
          integral[barisAtas + x1] -
          integral[barisBawah + x0] +
          integral[barisAtas + x0];
        const rata = jumlah / ((x1 - x0) * (y1 - y0));
        ternormalisasi[base + x] = 128 + (gray[base + x] - rata) * gain;
      }
    }
  }

  // Regangkan kontras berdasarkan persentil 1% - 99%.
  const hist = new Uint32Array(256);
  for (let i = 0; i < total; i++) {
    const v = ternormalisasi[i];
    hist[v <= 0 ? 0 : v >= 255 ? 255 : v | 0]++;
  }
  let lo = 0;
  let hi = 255;
  const cutLo = total * 0.01;
  const cutHi = total * 0.99;
  let akum = 0;
  for (let v = 0; v < 256; v++) {
    akum += hist[v];
    if (akum >= cutLo) {
      lo = v;
      break;
    }
  }
  akum = 0;
  for (let v = 0; v < 256; v++) {
    akum += hist[v];
    if (akum >= cutHi) {
      hi = v;
      break;
    }
  }
  if (hi - lo < 24) {
    lo = 0;
    hi = 255;
  }
  const span = hi - lo;
  const tmp = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    tmp[i] = ((ternormalisasi[i] - lo) * 255) / span;
  }

  // Unsharp tipis supaya tepi huruf lebih tegas (khusus mode lokal).
  for (let y = 0; y < H; y++) {
    const base = y * W;
    for (let x = 0; x < W; x++) {
      const idx = base + x;
      let v = tmp[idx];
      if (
        gaya === "lokal" &&
        x > 0 &&
        x < W - 1 &&
        y > 0 &&
        y < H - 1
      ) {
        const sharp =
          tmp[idx] * 3 - (tmp[idx - 1] + tmp[idx + 1] + tmp[idx - W] + tmp[idx + W]) * 0.5;
        v = sharp <= 0 ? 0 : sharp >= 255 ? 255 : sharp;
      }
      const j = idx * 4;
      data[j] = v;
      data[j + 1] = v;
      data[j + 2] = v;
      data[j + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return kanvas.toDataURL("image/jpeg", 0.93);
}

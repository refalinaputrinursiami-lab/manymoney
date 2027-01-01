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

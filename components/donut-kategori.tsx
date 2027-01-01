import { formatRupiah, formatRupiahRingkas, persenFormat } from "@/lib/format";

export type ItemDonut = {
  label: string;
  nilai: number;
  warna: string;
  ikon?: string;
};

export function DonutKategori({
  items,
  judulTotal = "Total",
}: {
  items: ItemDonut[];
  judulTotal?: string;
}) {
  const bersih = items.filter((i) => i.nilai > 0).sort((a, b) => b.nilai - a.nilai);
  const total = bersih.reduce((s, i) => s + i.nilai, 0);

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl">
          📊
        </span>
        <p className="mt-3 text-sm font-semibold text-slate-600">Belum ada data</p>
        <p className="mt-1 max-w-xs text-xs text-slate-400">
          Grafik akan muncul otomatis setelah ada transaksi di periode ini.
        </p>
      </div>
    );
  }

  let tampil: ItemDonut[] = bersih;
  if (bersih.length > 6) {
    const atas = bersih.slice(0, 5);
    const sisa = bersih.slice(5).reduce((s, i) => s + i.nilai, 0);
    tampil = [...atas, { label: "Lainnya", nilai: sisa, warna: "#cbd5e1", ikon: "•" }];
  }

  const R = 52;
  const KELILING = 2 * Math.PI * R;
  const TEBAL = 15;

  const segmen: { item: ItemDonut; gambar: number; offset: number }[] = [];
  let kumulatif = 0;
  for (const d of tampil) {
    const panjang = (d.nilai / total) * KELILING;
    segmen.push({ item: d, gambar: Math.max(panjang - 2.5, 0.8), offset: kumulatif });
    kumulatif += panjang;
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f5f9" strokeWidth={TEBAL} />
          {segmen.map(({ item: d, gambar, offset }) => (
            <circle
              key={d.label}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={d.warna}
              strokeWidth={TEBAL}
              strokeDasharray={`${gambar} ${KELILING - gambar}`}
              strokeDashoffset={-offset}
            >
              <title>{`${d.label}: ${formatRupiah(d.nilai)}`}</title>
            </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {judulTotal}
          </span>
          <span className="mt-0.5 max-w-[104px] text-sm font-extrabold leading-tight text-slate-900">
            {formatRupiahRingkas(total)}
          </span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {tampil.map((d) => (
          <li key={d.label} className="flex items-center gap-2.5 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: d.warna }}
            />
            <span className="min-w-0 flex-1 truncate text-slate-600">
              {d.ikon ? `${d.ikon} ` : ""}
              {d.label}
            </span>
            <span className="shrink-0 text-xs font-medium text-slate-400">
              {persenFormat((d.nilai / total) * 100)}
            </span>
            <span className="w-24 shrink-0 text-right text-xs font-bold tabular-nums text-slate-800">
              {formatRupiah(d.nilai)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

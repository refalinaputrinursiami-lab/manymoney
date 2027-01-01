import {
  NAMA_BULAN,
  NAMA_BULAN_SINGKAT,
  formatRupiah,
  formatRupiahRingkas,
} from "@/lib/format";
import type { BulanTotal } from "@/lib/rust/tipe";

export function GrafikBulanan({
  data,
  bulanAktif,
}: {
  data: BulanTotal[];
  bulanAktif?: number;
}) {
  const W = 760;
  const H = 264;
  const padKiri = 8;
  const padKanan = 8;
  const padAtas = 22;
  const padBawah = 26;
  const areaW = W - padKiri - padKanan;
  const areaH = H - padAtas - padBawah;

  const maks = Math.max(
    1,
    ...data.flatMap((d) => [d.pemasukan, d.pengeluaran])
  );
  const slot = areaW / 12;
  const barW = Math.min(15, slot * 0.27);

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Grafik batang pemasukan dan pengeluaran per bulan"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((rasio) => {
          const y = padAtas + areaH * (1 - rasio);
          return (
            <g key={rasio}>
              <line
                x1={padKiri}
                x2={W - padKanan}
                y1={y}
                y2={y}
                stroke={rasio === 0 ? "#cbd5e1" : "#e2e8f0"}
                strokeDasharray={rasio === 0 ? undefined : "4 5"}
              />
              {rasio > 0 && (
                <text
                  x={W - padKanan}
                  y={y - 5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#94a3b8"
                >
                  {formatRupiahRingkas(maks * rasio)}
                </text>
              )}
            </g>
          );
        })}

        {data.map((d, i) => {
          const tengah = padKiri + i * slot + slot / 2;
          const tinggiP = (d.pemasukan / maks) * areaH;
          const tinggiK = (d.pengeluaran / maks) * areaH;
          const yP = padAtas + areaH - (d.pemasukan > 0 ? Math.max(tinggiP, 2) : 0);
          const yK = padAtas + areaH - (d.pengeluaran > 0 ? Math.max(tinggiK, 2) : 0);
          const aktif = bulanAktif === d.bulan;

          return (
            <g key={d.bulan}>
              {aktif && (
                <rect
                  x={padKiri + i * slot + 3}
                  y={padAtas - 4}
                  width={slot - 6}
                  height={areaH + 4}
                  rx={8}
                  fill="#f0fdfa"
                />
              )}
              <rect
                x={tengah - barW - 2}
                y={yP}
                width={barW}
                height={padAtas + areaH - yP}
                rx={3.5}
                fill="#10b981"
              >
                <title>{`${NAMA_BULAN[i]} · Pemasukan ${formatRupiah(d.pemasukan)}`}</title>
              </rect>
              <rect
                x={tengah + 2}
                y={yK}
                width={barW}
                height={padAtas + areaH - yK}
                rx={3.5}
                fill="#fb7185"
              >
                <title>{`${NAMA_BULAN[i]} · Pengeluaran ${formatRupiah(d.pengeluaran)}`}</title>
              </rect>
              {aktif && d.selisih !== 0 && (
                <text
                  x={tengah}
                  y={Math.min(yP, yK) - 7}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={700}
                  fill={d.selisih >= 0 ? "#047857" : "#e11d48"}
                >
                  {d.selisih > 0 ? "+" : ""}
                  {formatRupiahRingkas(d.selisih)}
                </text>
              )}
              <text
                x={tengah}
                y={H - 8}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={aktif ? 700 : 500}
                fill={aktif ? "#0f766e" : "#94a3b8"}
              >
                {NAMA_BULAN_SINGKAT[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

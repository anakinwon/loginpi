// 3D 파이(기울인 타원 윗면 + 앞쪽 옆면) — 새 의존성 없이 SVG 로 그린다. 기울기 왜곡은 조각별 숫자·비율 목록으로 보완(마스터 지시 2026-11-29)
//  각도 : 위(-π/2)에서 시계 방향, 화면 y 아래가 + → 앞쪽 옆면 = sinθ > 0 구간(0 ~ π)
'use client'

export interface PieSlice {
  key: string
  label: string
  value: number
  color: string
}

const TAU = Math.PI * 2

// 색을 어둡게(옆면 음영) — #rrggbb 만 받음
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.round(((n >> s) & 255) * f)
  return `rgb(${c(16)},${c(8)},${c(0)})`
}

export function Pie3D({
  slices,
  size,
  title,
  faint,
  unit,
}: {
  slices: PieSlice[]
  size: number
  title: string
  faint?: boolean
  unit?: (v: number) => string
}) {
  const fmt = unit ?? ((v: number) => v.toLocaleString())
  const live = slices.filter((s) => s.value > 0)
  const total = live.reduce((s, x) => s + x.value, 0)
  const rx = size / 2 - 4
  const ry = rx * 0.55
  const depth = Math.round(size * 0.1)
  const cx = size / 2
  const cy = ry + 4
  const h = cy + ry + depth + 4
  const pt = (a: number, dy = 0) => `${(cx + rx * Math.cos(a)).toFixed(2)} ${(cy + dy + ry * Math.sin(a)).toFixed(2)}`

  let start = -Math.PI / 2
  const arcs = live.map((s) => {
    const a = start
    const b = start + (s.value / total) * TAU
    start = b
    return { ...s, a, b }
  })

  // 옆면 — 각 조각의 앞쪽(0~π, 다음 바퀴 2π~3π 포함) 구간만
  const sides = arcs.flatMap((s) =>
    [0, TAU].flatMap((off) => {
      const a = Math.max(s.a, off)
      const b = Math.min(s.b, off + Math.PI)
      return b > a ? [{ key: `${s.key}-${off}`, color: s.color, a, b }] : []
    }),
  )

  return (
    <figure className={faint ? 'flex flex-col items-center gap-3 opacity-50' : 'flex flex-col items-center gap-3'}>
      <svg viewBox={`0 0 ${size} ${h}`} width={size} height={h} role="img" aria-label={`${title} : ${live.map((s) => `${s.label} ${fmt(s.value)}`).join(', ')}`}>
        {total === 0 ? (
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#1f1f1f" />
        ) : (
          <>
            {sides.map((s) => (
              <path
                key={s.key}
                d={`M ${pt(s.a)} A ${rx} ${ry} 0 0 1 ${pt(s.b)} L ${pt(s.b, depth)} A ${rx} ${ry} 0 0 0 ${pt(s.a, depth)} Z`}
                fill={shade(s.color, 0.55)}
              />
            ))}
            {arcs.length === 1 ? (
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={arcs[0].color} />
            ) : (
              arcs.map((s) => (
                <path
                  key={s.key}
                  d={`M ${cx} ${cy} L ${pt(s.a)} A ${rx} ${ry} 0 ${s.b - s.a > Math.PI ? 1 : 0} 1 ${pt(s.b)} Z`}
                  fill={s.color}
                  stroke="#0a0a0a"
                  strokeWidth={1}
                />
              ))
            )}
          </>
        )}
      </svg>
      <figcaption className="w-full">
        <p className="tool-panel-title mb-2 text-center">{title}</p>
        <ul className="flex flex-col gap-1">
          {slices.map((s) => (
            <li key={s.key} className={s.value > 0 ? 'tool-pie-row' : 'tool-pie-row text-neutral-600'}>
              <span className="flex items-center gap-2">
                <span aria-hidden className="tool-dot mr-0" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="tool-bar-val">
                {fmt(s.value)}
                {total > 0 && ` · ${Math.round((s.value / total) * 100)}%`}
              </span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  )
}

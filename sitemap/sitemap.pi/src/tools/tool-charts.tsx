'use client'

// PC 도구 현황 그래프 — 주 차트 일별 사용 추이(echarts 선) + 설치 대비 사용·사용 상위·훅 이벤트별 실행(막대 목록, unslop 2026-11-29) — echarts/core 트리셰이킹·SVG 렌더러(dbms.pi echart.tsx 와 같은 방식)
//  대시보드가 next/dynamic(ssr:false)로만 불러온다. 좁은 화면(480px 미만)은 라벨·범례 글자를 줄인다
import { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import {
  KIND_COLOR,
  TOOL_KINDS,
  TOP_N,
  type Daily,
  type HookUse,
  type ToolKind,
  type UseItem,
} from './types'

echarts.use([
  BarChart,
  LineChart,
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  SVGRenderer,
])

const NARROW_PX = 480
export const C = {
  grid: '#262626',
  text: '#a1a1a1',
  ink: '#e5e5e5',
}
type Opt = echarts.EChartsCoreOption

export const base = (narrow: boolean) => ({
  backgroundColor: 'transparent',
  textStyle: { color: C.text, fontSize: narrow ? 10 : 12 },
  aria: { enabled: true, decal: { show: false } },
  tooltip: {
    backgroundColor: C.grid,
    borderColor: 'rgba(255,255,255,0.1)',
    textStyle: { color: C.ink, fontSize: 12 },
    confine: true,
  },
})
export const legend = (narrow: boolean) => ({
  type: 'scroll' as const,
  top: 0,
  icon: 'roundRect',
  itemWidth: 10,
  itemHeight: 8,
  textStyle: { color: C.text, fontSize: narrow ? 10 : 12 },
})
export const axisLine = { lineStyle: { color: C.grid } }
export const splitLine = { lineStyle: { color: C.grid, type: 'dashed' as const } }

// 토큰 사용량 그래프(src/usage/usage-chart.tsx)도 같은 래퍼·축 스타일을 쓴다
export function EChart({
  option,
  label,
  height,
}: {
  option: (narrow: boolean) => Opt
  label: string
  height: number
}) {
  const el = useRef<HTMLDivElement>(null)
  const inst = useRef<echarts.ECharts | null>(null)
  const [narrow, setNarrow] = useState(false)

  useEffect(() => {
    const node = el.current
    if (!node) return
    const chart = echarts.init(node, null, { renderer: 'svg' })
    inst.current = chart
    const ro = new ResizeObserver(([e]) => {
      setNarrow(e.contentRect.width < NARROW_PX)
      chart.resize()
    })
    ro.observe(node)
    return () => {
      ro.disconnect()
      chart.dispose()
      inst.current = null
    }
  }, [])

  useEffect(() => {
    inst.current?.setOption(option(narrow), { notMerge: true })
  }, [option, narrow])

  return (
    <div role="img" aria-label={label}>
      <div ref={el} className="w-full" style={{ height }} />
    </div>
  )
}

export interface ToolChartsProps {
  installed: Record<ToolKind, number>
  used: Record<ToolKind, number>
  top: UseItem[]
  daily: Daily[]
  hooks: HookUse[]
  kindLabel: (k: ToolKind) => string
  titles: { daily: string; ratio: string; installedLbl: string; usedLbl: string; top: string; hooks: string; noUse: string; usedOf: string; events: string }
  emptyText: string
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="tool-panel">
      <h2 className="tool-panel-title">{title}</h2>
      {children}
    </section>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="text-muted-foreground flex h-32 items-center justify-center text-sm">{text}</p>
}

// 막대 목록 1행 — 순위(mono) · 이름 · 얇은 막대(목록 최댓값 대비) · 값(mono). 색 점은 종류 표시용, 막대는 중성이고 1위만 강조
function BarRow({
  rank,
  name,
  value,
  max,
  color,
  lead,
  desc,
  n,
}: {
  rank?: number
  name: string
  value: number
  max: number
  color?: string
  lead?: boolean
  desc?: string
  n: (v: number) => string
}) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0
  return (
    <li className="tool-bar-row">
      <span className="tool-bar-rank">{rank ?? ''}</span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          {color && <span aria-hidden className="tool-dot mr-0" style={{ background: color }} />}
          <span className="truncate">{name}</span>
        </span>
        <span className="tool-bar-track" aria-hidden>
          <span className={lead ? 'tool-bar-fill tool-bar-lead' : 'tool-bar-fill'} style={{ width: `${pct}%` }} />
        </span>
      </span>
      <span className="tool-bar-val">{n(value)}</span>
      <span className="tool-bar-desc" title={desc}>
        {desc ?? '–'}
      </span>
    </li>
  )
}

const NEUTRAL = ['#a3a3a3', '#737373', '#525252']

export function ToolCharts({ installed, used, top, daily, hooks, kindLabel, titles, emptyText }: ToolChartsProps) {
  const n = (v: number) => v.toLocaleString()
  // 주 차트 — 일별 사용 추이(훅 제외 : 실행 수가 수천 단위라 다른 계열을 눌러 버림). 30일 호출 합이 가장 큰 종류 하나만 강조색, 나머지는 중성 단계
  const lineKinds = TOOL_KINDS.filter((k) => k !== 'hook')
  const sums = Object.fromEntries(lineKinds.map((k) => [k, daily.reduce((s, d) => s + d[k], 0)])) as Record<ToolKind, number>
  const leadKind = lineKinds.reduce((a, b) => (sums[b] > sums[a] ? b : a), lineKinds[0])
  const hasDaily = lineKinds.some((k) => sums[k] > 0)
  const others = lineKinds.filter((k) => k !== leadKind)

  // 사용 상위 — 체크한 종류만 모아 호출 수 상위 TOP_N(서버는 종류별 상위 TOP_N 씩 보냄)
  const [picked, setPicked] = useState<ToolKind[]>([...TOOL_KINDS])
  const togglePick = (k: ToolKind) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const shown = top
    .filter((u) => picked.includes(u.type))
    .sort((a, b) => b.calls - a.calls)
    .slice(0, TOP_N)
  // 체크했지만 사용 기록이 0건인 종류(예 : 플러그인 — work-history 에 플러그인 단위 사용 기록 없음)
  const noUse = picked.filter((k) => !top.some((u) => u.type === k))
  const hookMax = Math.max(0, ...hooks.map((h) => h.runs))

  const line = (narrow: boolean): Opt => ({
    ...base(narrow),
    tooltip: { ...base(narrow).tooltip, trigger: 'axis' },
    legend: legend(narrow),
    grid: { left: 8, right: 16, top: 32, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: daily.map((d) => d.date.slice(5)),
      axisLine,
      axisLabel: { color: C.text, hideOverlap: true, fontSize: narrow ? 10 : 11, fontFamily: 'monospace' },
    },
    yAxis: {
      type: 'value',
      axisLine,
      splitLine,
      axisLabel: { color: C.text, fontSize: narrow ? 10 : 11, fontFamily: 'monospace' },
    },
    series: lineKinds.map((k) => {
      const color = k === leadKind ? KIND_COLOR[k] : NEUTRAL[others.indexOf(k) % NEUTRAL.length]
      return {
        name: kindLabel(k),
        type: 'line',
        smooth: 0.3,
        symbol: 'circle',
        symbolSize: 4,
        showSymbol: false,
        z: k === leadKind ? 3 : 2,
        lineStyle: { width: k === leadKind ? 2 : 1.5, color },
        itemStyle: { color },
        data: daily.map((d) => d[k]),
      }
    }),
  })

  // 설치 대비 사용 — 가로 막대 2겹 : 뒤 = 설치(희미), 앞 = 사용(종류 색). 라벨 = '사용 / 설치'(훅은 실행 이벤트 수)
  const ratioKinds = [...TOOL_KINDS].reverse()
  const ratioBars = (narrow: boolean): Opt => ({
    ...base(narrow),
    tooltip: { ...base(narrow).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 8, right: 72, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: 'value', axisLine, splitLine, axisLabel: { color: C.text, fontSize: narrow ? 10 : 11, fontFamily: 'monospace' } },
    yAxis: { type: 'category', data: ratioKinds.map(kindLabel), axisLine, axisTick: { show: false }, axisLabel: { color: C.ink, fontSize: narrow ? 10 : 12 } },
    series: [
      { name: titles.installedLbl, type: 'bar', barWidth: 14, barGap: '-100%', z: 1, itemStyle: { color: '#262626', borderRadius: [0, 3, 3, 0] }, data: ratioKinds.map((k) => installed[k]) },
      {
        name: titles.usedLbl,
        type: 'bar',
        barWidth: 14,
        z: 2,
        data: ratioKinds.map((k) => ({ value: used[k], itemStyle: { color: KIND_COLOR[k], borderRadius: [0, 3, 3, 0] } })),
        label: {
          show: true,
          position: 'right',
          color: C.text,
          fontSize: 11,
          fontFamily: 'monospace',
          formatter: (p: { dataIndex: number }) => { const k = ratioKinds[p.dataIndex]; return k === 'hook' ? titles.events + ' ' + n(used[k]) : n(used[k]) + ' / ' + n(installed[k]) },
        },
      },
    ],
  })

  return (
    <div className="flex flex-col gap-3">
      <Panel title={titles.daily}>
        {hasDaily ? <EChart option={line} label={titles.daily} height={320} /> : <Empty text={emptyText} />}
      </Panel>

      <div className="grid gap-3 lg:grid-cols-[2fr_3fr]">
        <Panel title={titles.ratio}>
          <EChart option={ratioBars} label={titles.ratio} height={240} />
        </Panel>

        <Panel title={titles.top}>
          <fieldset className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <legend className="sr-only">{titles.top}</legend>
            {TOOL_KINDS.map((k) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={picked.includes(k)} onChange={() => togglePick(k)} />
                <span aria-hidden className="tool-dot mr-0" style={{ background: KIND_COLOR[k] }} />
                {kindLabel(k)}
              </label>
            ))}
          </fieldset>
          {noUse.length > 0 && (
            <p className="text-muted-foreground mb-2 text-xs">{titles.noUse.replace('{kinds}', noUse.map(kindLabel).join(', '))}</p>
          )}
          {shown.length ? (
            <ol className="flex flex-col gap-1">
              {shown.map((u, i) => (
                <BarRow
                  key={`${u.type}:${u.name}`}
                  rank={i + 1}
                  name={u.name}
                  value={u.calls}
                  max={shown[0].calls}
                  color={KIND_COLOR[u.type]}
                  lead={i === 0}
                  desc={u.desc}
                  n={n}
                />
              ))}
            </ol>
          ) : (
            <Empty text={emptyText} />
          )}
        </Panel>
      </div>

      <Panel title={titles.hooks}>
        {hooks.length ? (
          <ul className="grid gap-x-8 gap-y-1 md:grid-cols-2">
            {[...hooks]
              .sort((a, b) => b.runs - a.runs)
              .map((h) => (
                <BarRow key={h.event} name={h.event} value={h.runs} max={hookMax} desc={h.desc} n={n} />
              ))}
          </ul>
        ) : (
          <Empty text={emptyText} />
        )}
      </Panel>
    </div>
  )
}

'use client'

// 토큰 사용량 주 그래프 — 기간별 비용(USD) 모델 계열 누적 막대 + 총 토큰 선(오른쪽 축, 희미). echarts 래퍼·축 스타일 = 도구 현황(src/tools/tool-charts.tsx)
//  색 : opus = 강조(주인공), sonnet·haiku·기타 = 중성 단계. 대시보드가 next/dynamic(ssr:false)로만 불러온다
import { useCallback } from 'react'
import { C, EChart, axisLine, base, legend, splitLine } from '@/tools/tool-charts'
import { FAMILIES, FAMILY_COLOR, FAMILY_LABEL, familyOf, type Family, type UsageRow } from './types'

const TOKENS = '총 토큰'

const usd = (v: number) => `$${v.toFixed(2)}`
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 })

export function UsageChart({ rows, axisLabel, label }: { rows: UsageRow[]; axisLabel: (dt: string) => string; label: string }) {
  const option = useCallback(
    (narrow: boolean) => {
      const byFam = (f: Family) =>
        rows.map((r) => Math.round((r.mdl_dtl_val ?? []).filter((m) => familyOf(m.model) === f).reduce((s, m) => s + m.amt, 0) * 100) / 100)
      const used = FAMILIES.filter((f) => byFam(f).some((v) => v > 0))
      return {
        ...base(narrow),
        legend: { ...legend(narrow), data: [...used.map((f) => FAMILY_LABEL[f]), TOKENS] },
        grid: { left: 8, right: 8, top: 36, bottom: 4, containLabel: true },
        tooltip: {
          ...base(narrow).tooltip,
          trigger: 'axis',
          axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.04)' } },
          // 계열마다 단위가 다름 — 비용 = USD, 총 토큰 = 축약 수
          formatter: (ps: { axisValue: string; seriesName: string; value: number; marker: string }[]) =>
            [ps[0]?.axisValue ?? '', ...ps.map((p) => `${p.marker}${p.seriesName} <b>${p.seriesName === TOKENS ? compact.format(p.value) : usd(p.value)}</b>`)].join('<br/>'),
        },
        xAxis: {
          type: 'category',
          data: rows.map((r) => axisLabel(r.prd_bgng_dt)),
          axisLine,
          axisTick: { show: false },
          axisLabel: { color: C.text, fontFamily: 'ui-monospace, monospace', hideOverlap: true },
        },
        yAxis: [
          { type: 'value', splitLine, axisLabel: { color: C.text, formatter: (v: number) => `$${v}` } },
          { type: 'value', splitLine: { show: false }, axisLabel: { color: '#5e5e5e', formatter: (v: number) => compact.format(v) } },
        ],
        series: [
          ...used.map((f) => ({
            name: FAMILY_LABEL[f],
            type: 'bar',
            stack: 'amt',
            barMaxWidth: 28,
            itemStyle: { color: FAMILY_COLOR[f], borderRadius: 0 },
            emphasis: { disabled: true },
            data: byFam(f),
          })),
          {
            name: TOKENS,
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            smoothMonotone: 'x', // 곡선이 값 사이에서 위아래로 넘치지 않게
            symbol: rows.length > 1 ? 'none' : 'circle', // 기간 1개면 점으로라도 보이게
            lineStyle: { color: '#6b6b6b', width: 1.5, type: 'dashed' },
            itemStyle: { color: '#6b6b6b' },
            data: rows.map((r) => r.tot_tkn_cnt),
          },
        ],
      }
    },
    [rows, axisLabel],
  )
  return <EChart option={option} label={label} height={320} />
}

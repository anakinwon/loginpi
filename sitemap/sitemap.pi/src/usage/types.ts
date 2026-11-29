// 토큰 사용량·비용(/admin/usage) 공용 타입·상수·순수 함수 — API /api/admin/usage·화면·업로더(src/usage/usage-push.mjs, Node 타입 제거 실행)가 함께 쓴다
//  원천 = mon_tkn_use(sql/023) · ccusage(daily·weekly·monthly --json --breakdown) 출력. 'use client' 아님(서버·클라이언트 겸용), 외부 import 없음(업로더가 Node 로 직접 읽음)
export const PRD_CDS = ['D', 'W', 'M'] as const
export type PrdCd = (typeof PRD_CDS)[number]

// 그래프 구간(최근 N기간) — 일 60 · 주 26 · 월 24
export const CHART_N: Record<PrdCd, number> = { D: 60, W: 26, M: 24 }
export const PAGE_SIZE = 20
export const PC_MAX = 100 // = DB pc_nm VARCHAR(100)
export const MODEL_MAX = 80
export const EVERY_DFLT_SEC = 600 // 업로더 기본 주기 — 화면의 '업로더 응답 없음' 판정 기준
export const CCUSAGE_VER = '18.0.11' // 순수 JS 마지막 판(20.x 네이티브 exe 는 이 PC 에서 실행 차단, 19.x 는 bun 필요 — 2026-11-29 실측)

export interface ModelUse {
  model: string
  inpt: number
  otpt: number
  cache_crt: number
  cache_read: number
  amt: number
}
// DB 행(화면이 쓰는 칼럼만 — R-P3)
export interface UsageRow {
  prd_bgng_dt: string // YYYY-MM-DD
  inpt_tkn_cnt: number
  otpt_tkn_cnt: number
  cache_crt_tkn_cnt: number
  cache_read_tkn_cnt: number
  tot_tkn_cnt: number
  use_amt: number
  mdl_dtl_val: ModelUse[]
}
export const ROW_COLS =
  'prd_bgng_dt, inpt_tkn_cnt, otpt_tkn_cnt, cache_crt_tkn_cnt, cache_read_tkn_cnt, tot_tkn_cnt, use_amt, mdl_dtl_val'

export interface ChartResp {
  pc: string | null
  at: string | null // 그 PC 의 마지막 측정일시
  prd: PrdCd
  rows: UsageRow[] // 기간 오름차순, 최대 CHART_N
}
export interface RowsResp {
  prd: PrdCd
  items: UsageRow[] // 기간 내림차순 1페이지
  total: number
  page: number
  pageSize: number
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-\d{2}$/
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
const int = (v: unknown): number => Math.round(num(v))

// ccusage 출력 → 업로드 행. 키 = daily[].date · weekly[].week · monthly[].month(YYYY-MM → 1일)
//  형식이 맞지 않는 기간은 버리고, 숫자는 0 이상 유한값만(외부 프로그램 출력 = 신뢰 경계)
export function toRows(prd: PrdCd, json: unknown, pc: string, at: string) {
  const key = { D: 'daily', W: 'weekly', M: 'monthly' }[prd]
  const field = { D: 'date', W: 'week', M: 'month' }[prd]
  const list = (json as Record<string, unknown> | null)?.[key]
  if (!Array.isArray(list)) throw new Error(`ccusage ${key} 출력 형식 오류`)
  return list.flatMap((e: Record<string, unknown>) => {
    const raw = String(e?.[field] ?? '')
    const dt = prd === 'M' ? (MONTH_RE.test(raw) ? `${raw}-01` : '') : DATE_RE.test(raw) ? raw : ''
    if (!dt) return []
    const models = Array.isArray(e.modelBreakdowns) ? (e.modelBreakdowns as Record<string, unknown>[]) : []
    return [
      {
        pc_nm: pc,
        prd_se_cd: prd,
        prd_bgng_dt: dt,
        inpt_tkn_cnt: int(e.inputTokens),
        otpt_tkn_cnt: int(e.outputTokens),
        cache_crt_tkn_cnt: int(e.cacheCreationTokens),
        cache_read_tkn_cnt: int(e.cacheReadTokens),
        tot_tkn_cnt: int(e.totalTokens),
        use_amt: Math.round(num(e.totalCost) * 1e6) / 1e6, // = NUMERIC(14, 6)
        mdl_dtl_val: models.map((m) => ({
          model: String(m?.modelName ?? '').slice(0, MODEL_MAX),
          inpt: int(m?.inputTokens),
          otpt: int(m?.outputTokens),
          cache_crt: int(m?.cacheCreationTokens),
          cache_read: int(m?.cacheReadTokens),
          amt: Math.round(num(m?.cost) * 1e6) / 1e6,
        })),
        msrmt_dtm: at,
      },
    ]
  })
}

// 모델 계열 — 그래프 색·묶음용(opus·sonnet·haiku·기타)
export const FAMILIES = ['opus', 'sonnet', 'haiku', 'other'] as const
export type Family = (typeof FAMILIES)[number]
// 계열 색 — opus = 강조(대부분의 비용, 주인공), 나머지 = 중성 단계(unslop : 그래프 하나에 강조 하나)
export const FAMILY_COLOR: Record<Family, string> = { opus: '#d9a441', sonnet: '#8f8f8f', haiku: '#5e5e5e', other: '#3a3a3a' }
export const FAMILY_LABEL: Record<Family, string> = { opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku', other: '기타' }
export const familyOf = (model: string): Family => {
  const m = model.toLowerCase()
  return m.includes('opus') ? 'opus' : m.includes('sonnet') ? 'sonnet' : m.includes('haiku') ? 'haiku' : 'other'
}

// 구간 합계 — 수치 카드·모델 비중 목록
export function sumRows(rows: UsageRow[]) {
  const byModel = new Map<string, number>()
  let amt = 0
  let tot = 0
  let read = 0
  for (const r of rows) {
    amt += r.use_amt
    tot += r.tot_tkn_cnt
    read += r.cache_read_tkn_cnt
    for (const m of r.mdl_dtl_val ?? []) byModel.set(m.model, (byModel.get(m.model) ?? 0) + m.amt)
  }
  const models = [...byModel].map(([model, a]) => ({ model, amt: a })).sort((a, b) => b.amt - a.amt)
  return { amt, tot, readShare: tot ? read / tot : null, models }
}

// 기간시작일자 이동(문자열 YYYY-MM-DD, UTC 달력 계산 — 시간대 영향 없음). D ±1일 · W ±7일 · M ±1달(1일)
export function shiftStart(prd: PrdCd, start: string, n: number): string {
  const [y, m, d] = start.split('-').map(Number)
  const t = prd === 'M' ? new Date(Date.UTC(y, m - 1 + n, 1)) : new Date(Date.UTC(y, m - 1, d + n * (prd === 'W' ? 7 : 1)))
  return t.toISOString().slice(0, 10)
}

// 기록 없는 기간을 0 행으로 채움(그래프 시간축 연속) — 첫 기록 ~ 마지막 기록, 최대 CHART_N 기간(최근 쪽)
export function fillPeriods(prd: PrdCd, rows: UsageRow[]): UsageRow[] {
  if (rows.length < 2) return rows
  const by = new Map(rows.map((r) => [r.prd_bgng_dt, r]))
  const end = rows[rows.length - 1].prd_bgng_dt
  const out: UsageRow[] = []
  for (let k = rows[0].prd_bgng_dt; k <= end; k = shiftStart(prd, k, 1))
    out.push(by.get(k) ?? { prd_bgng_dt: k, inpt_tkn_cnt: 0, otpt_tkn_cnt: 0, cache_crt_tkn_cnt: 0, cache_read_tkn_cnt: 0, tot_tkn_cnt: 0, use_amt: 0, mdl_dtl_val: [] })
  return out.slice(-CHART_N[prd])
}

// 직전 기간 대비 변화율(직전 0 이면 null — '비교 불가')
export const changeRate = (cur: number, prev: number | undefined): number | null =>
  prev == null || prev === 0 ? null : (cur - prev) / prev

// 오늘이 들어 있는 기간의 시작일자(로컬 날짜) — 수치 카드 '이번 기간' 판정. 주 = 월요일 시작(업로더와 같은 규칙)
export function periodStart(prd: PrdCd, d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const ymd = (x: Date) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`
  if (prd === 'M') return `${d.getFullYear()}-${p(d.getMonth() + 1)}-01`
  if (prd === 'D') return ymd(d)
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return ymd(x)
}

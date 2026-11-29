'use client'

// 토큰 사용량·비용 대시보드(/admin/usage) — 클라이언트 게이트(LoginGate, redirect 없음) + piFetch(/api/admin/usage, 관리자만 200)
//  상단 = 기간 탭(일·주·월) → view=chart 1회(탭·새로고침마다) : 상태 줄·수치 카드·주 그래프·모델별 비용 목록
//  하단 표 = LazySection 으로 뷰포트 진입 직전에만 view=rows 페이지 조회(목록 표준 ①·③)
//  문구는 이 파일 상수(L) — next-intl 번들은 모든 공개 페이지 HTML 에 직렬화되므로 '토큰'·USD 어휘를 번들에 넣지 않는다(등재 심사 'Pi 외 통화' 어휘 스캔, 루트 CLAUDE.md 번들 노출 주의)
import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { piFetch } from '@pi/auth/client'
import { LazySection } from '@/components/lazy-section'
import { viewerTz } from '@/lib/viewer-tz'
import { LoginGate } from '@/components/login-gate'
import { Pagination } from '@/components/pagination'
import { Link } from '@/i18n/navigation'
import { readApi, useApiErrorText, type ApiErrorBody } from '@/lib/client-api'
import {
  CCUSAGE_VER,
  CHART_N,
  EVERY_DFLT_SEC,
  FAMILY_COLOR,
  PAGE_SIZE,
  PRD_CDS,
  changeRate,
  familyOf,
  fillPeriods,
  periodStart,
  shiftStart,
  sumRows,
  type ChartResp,
  type PrdCd,
  type RowsResp,
  type UsageRow,
} from './types'

const UsageChart = dynamic(() => import('./usage-chart').then((m) => m.UsageChart), {
  ssr: false,
  loading: () => <div className="tool-panel h-80" />,
})

const L = {
  back: '사이트 관리',
  title: '토큰 사용량과 비용',
  subtitle: '이 PC 의 Claude Code 기록을 ccusage 로 기간별 합산',
  refresh: '새로고침',
  retry: '다시 시도',
  fetchFailed: '조회 실패',
  noData: '아직 올라온 사용량이 없습니다. 이 PC 에서 업로더를 실행하세요',
  uploaderOk: '업로더 정상',
  uploaderStale: '업로더 응답 없음',
  statusUnknown: '상태 확인 불가',
  lastMsrmt: '마지막 측정',
  pc: 'PC',
  basis: '산정 기준',
  basisVal: `ccusage ${CCUSAGE_VER} · LiteLLM 공개 단가(USD 추정)`,
  prd: { D: '일별', W: '주별', M: '월별' } as Record<PrdCd, string>,
  cur: { D: '오늘 비용', W: '이번 주 비용', M: '이번 달 비용' } as Record<PrdCd, string>,
  prev: { D: '전일', W: '전주', M: '전월' } as Record<PrdCd, string>,
  unit: { D: '일', W: '주', M: '개월' } as Record<PrdCd, string>,
  noPrev: '비교 기록 없음',
  span: '구간 비용',
  spanTkn: '구간 총 토큰',
  readShare: '캐시 읽기 비중',
  readSub: '총 토큰 중 캐시에서 읽은 몫',
  chart: '기간별 비용과 총 토큰',
  models: '모델별 비용',
  table: '기간별 상세',
  colPrd: '기간',
  colIn: '입력',
  colOut: '출력',
  colCc: '캐시 생성',
  colCr: '캐시 읽기',
  colTot: '총 토큰',
  colAmt: '비용',
  colMdl: '모델',
  empty: '대상이 없습니다',
  loading: '불러오는 중',
  note: '비용은 ccusage 가 공개 단가로 계산한 추정값이며 청구서 금액과 다를 수 있습니다. 기록 = 이 PC 에 남아 있는 Claude Code 세션 파일',
}

const STALE_FACTOR = 2.5
const CLOCK_MS = 30_000
const nf = new Intl.NumberFormat('ko-KR')
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 })
const usd = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtDtm = (iso: string) => new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short', timeZone: viewerTz() }).format(new Date(iso))

// 기간 표기 — 일 2026-11-28 · 주 2026-11-23 ~ 11-29 · 월 2026-11
function prdText(prd: PrdCd, dt: string) {
  if (prd === 'M') return dt.slice(0, 7)
  if (prd === 'D') return dt
  return `${dt} ~ ${shiftStart('D', dt, 6).slice(5)}`
}
// 구간 표기 — 첫 기간 시작 ~ 마지막 기간 끝(주 = 일요일, 월 = 그 달)
function spanText(prd: PrdCd, first: string, last: string) {
  if (prd === 'M') return `${first.slice(0, 7)} ~ ${last.slice(0, 7)}`
  return `${first} ~ ${(prd === 'W' ? shiftStart('D', last, 6) : last).slice(5)}`
}
const axisText = (prd: PrdCd) => (dt: string) => (prd === 'M' ? dt.slice(0, 7) : dt.slice(5))

// 조회 훅 — URL 이 바뀌면 이전 결과는 즉시 숨기고, 늦게 온 이전 URL 응답은 버린다(취소). tick = 새로고침
function useApi<T>(url: string | null, tick: number) {
  const [held, setHeld] = useState<{ url: string | null; data: T | null; err: ApiErrorBody | null }>({ url: null, data: null, err: null })
  useEffect(() => {
    if (!url) return
    const ctrl = new AbortController()
    void readApi<T>(piFetch(url, { cache: 'no-store', signal: ctrl.signal })).then((r) => {
      if (ctrl.signal.aborted) return
      setHeld((h) => (r.ok ? { url, data: r.data, err: null } : { url, data: h.url === url ? h.data : null, err: r.body }))
    })
    return () => ctrl.abort()
  }, [url, tick])
  const mine = held.url === url
  return { data: mine ? held.data : null, err: mine ? held.err : null }
}

export function UsageDashboard() {
  return <LoginGate>{() => <Dashboard />}</LoginGate>
}

function Dashboard() {
  const errText = useApiErrorText()
  const [prd, setPrd] = useState<PrdCd>('D')
  const [tick, setTick] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), CLOCK_MS)
    return () => clearInterval(id)
  }, [])
  const { data, err } = useApi<ChartResp>(`/api/admin/usage?view=chart&prd=${prd}`, tick)
  const reload = () => setTick((n) => n + 1)

  const view = useMemo(() => {
    if (!data?.pc) return null
    const rows = fillPeriods(prd, data.rows)
    const cur = periodStart(prd, new Date(now))
    const amtOf = (dt: string) => data.rows.find((r) => r.prd_bgng_dt === dt)?.use_amt
    const curAmt = amtOf(cur) ?? 0
    const prevAmt = amtOf(shiftStart(prd, cur, -1))
    return { rows, curAmt, rate: changeRate(curAmt, prevAmt ?? 0), sum: sumRows(rows) }
  }, [data, prd, now])

  const ageMs = data?.at ? now - Date.parse(data.at) : null
  const stale = ageMs == null || ageMs > EVERY_DFLT_SEC * 1000 * STALE_FACTOR
  const axisLabel = useMemo(() => axisText(prd), [prd])
  const first = view?.rows[0]?.prd_bgng_dt
  const last = view?.rows.at(-1)?.prd_bgng_dt

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/admin" className="text-muted-foreground text-xs hover:underline">
            ← {L.back}
          </Link>
          <h1 className="mt-1 text-2xl font-medium">{L.title}</h1>
          <p className="text-muted-foreground text-sm">{L.subtitle}</p>
        </div>
        <button type="button" className="btn self-start sm:self-auto" onClick={reload}>
          {L.refresh}
        </button>
      </header>

      <div role="tablist" aria-label={L.title} className="tool-tabs">
        {PRD_CDS.map((p) => (
          <button key={p} role="tab" type="button" aria-selected={prd === p} className="tool-tab" onClick={() => setPrd(p)}>
            {L.prd[p]}
          </button>
        ))}
      </div>

      {err && (
        <div className="tool-panel flex flex-wrap items-center justify-between gap-2" role="alert">
          <p className="text-destructive text-sm">
            {L.fetchFailed} · {errText(err)}
          </p>
          <button type="button" className="btn" onClick={reload}>
            {L.retry}
          </button>
        </div>
      )}
      {!data && !err && <div className="tool-panel h-40" aria-busy="true" aria-label={L.loading} />}
      {data && !data.pc && (
        <div className="tool-panel text-sm">
          <p className="font-medium">{L.noData}</p>
          <p className="text-muted-foreground mt-1 font-mono text-xs">node src/usage/usage-push.mjs --every 600</p>
        </div>
      )}

      {data?.pc && data.at && view && (
        <>
          <section className="tool-status">
            <div className="flex items-center gap-2">
              <span className={err || stale ? 'tool-live tool-live-off' : 'tool-live'} aria-hidden />
              <span className="text-sm font-medium">{err ? L.statusUnknown : stale ? L.uploaderStale : L.uploaderOk}</span>
            </div>
            <dl className="tool-status-meta">
              <div>
                <dt>{L.lastMsrmt}</dt>
                <dd className="tabular-nums">{fmtDtm(data.at)}</dd>
              </div>
              <div>
                <dt>{L.pc}</dt>
                <dd className="font-mono">{data.pc}</dd>
              </div>
              <div>
                <dt>{L.basis}</dt>
                <dd>{L.basisVal}</dd>
              </div>
            </dl>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={L.cur[prd]}
              value={usd(view.curAmt)}
              sub={view.rate == null ? L.noPrev : `${view.rate >= 0 ? '+' : ''}${pct.format(view.rate)} vs ${L.prev[prd]}`}
            />
            <Stat label={L.span} value={usd(view.sum.amt)} sub={first && last ? `${spanText(prd, first, last)} · ${view.rows.length}${L.unit[prd]}` : '–'} />
            <Stat label={L.spanTkn} value={compact.format(view.sum.tot)} sub={`${nf.format(view.sum.tot)}`} />
            <Stat label={L.readShare} value={view.sum.readShare == null ? '–' : pct.format(view.sum.readShare)} sub={L.readSub} />
          </section>

          <section className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <div className="tool-panel">
              <h2 className="tool-panel-title">
                {L.chart} <span className="text-muted-foreground font-normal">· {L.prd[prd]} 최근 {CHART_N[prd]}{L.unit[prd]} 이내</span>
              </h2>
              {view.rows.length ? <UsageChart rows={view.rows} axisLabel={axisLabel} label={L.chart} /> : <p className="text-muted-foreground text-sm">{L.empty}</p>}
            </div>
            <div className="tool-panel">
              <h2 className="tool-panel-title">{L.models}</h2>
              <ModelList models={view.sum.models} total={view.sum.amt} />
            </div>
          </section>

          <LazySection fallback={<div className="tool-panel h-96" />}>
            <UsageTable key={`${data.pc}|${prd}`} pc={data.pc} prd={prd} tick={tick} />
          </LazySection>
          <p className="text-muted-foreground text-xs">{L.note}</p>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="tool-kpi">
      <p className="tool-kpi-label">{label}</p>
      <p className="tool-kpi-value">{value}</p>
      <p className="tool-kpi-sub mt-1 tabular-nums">{sub}</p>
    </div>
  )
}

// 모델별 비용 — 순위 목록 + 가는 막대(1위만 밝게), 점 = 계열 색(그래프와 같은 색)
function ModelList({ models, total }: { models: { model: string; amt: number }[]; total: number }) {
  if (!models.length) return <p className="text-muted-foreground text-sm">{L.empty}</p>
  const top = models[0].amt || 1
  return (
    <ol className="flex flex-col gap-2">
      {models.map((m, i) => (
        <li key={m.model} className="flex flex-col gap-1 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate" title={m.model}>
              <span className="tool-dot" style={{ background: FAMILY_COLOR[familyOf(m.model)] }} />
              {m.model}
            </span>
            <span className="tool-bar-val shrink-0">
              {usd(m.amt)} · {total ? pct.format(m.amt / total) : '–'}
            </span>
          </div>
          <span className="tool-bar-track">
            <span className={i === 0 ? 'tool-bar-fill tool-bar-lead' : 'tool-bar-fill'} style={{ width: `${Math.max(1, (m.amt / top) * 100)}%` }} />
          </span>
        </li>
      ))}
    </ol>
  )
}

// 기간별 상세 표 — 페이지 단위 서버 조회(view=rows), 기간 내림차순
function UsageTable({ pc, prd, tick }: { pc: string; prd: PrdCd; tick: number }) {
  const errText = useApiErrorText()
  const [page, setPage] = useState(1)
  const url = `/api/admin/usage?${new URLSearchParams({ view: 'rows', prd, pc, page: String(page), size: String(PAGE_SIZE) })}`
  const { data, err } = useApi<RowsResp>(url, tick)
  const n = useCallback((v: number) => nf.format(v), [])
  const rows: UsageRow[] = data?.items ?? []
  return (
    <section className="tool-panel flex flex-col gap-3" aria-busy={!data && !err}>
      <h2 className="tool-panel-title mb-0">
        {L.table} <span className="text-muted-foreground font-normal">· {L.prd[prd]}</span>
      </h2>
      {err && (
        <p className="text-destructive text-sm" role="alert">
          {L.fetchFailed} · {errText(err)}
        </p>
      )}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>{L.colPrd}</th>
              <th className="text-right">{L.colIn}</th>
              <th className="text-right">{L.colOut}</th>
              <th className="text-right">{L.colCc}</th>
              <th className="text-right">{L.colCr}</th>
              <th className="text-right">{L.colTot}</th>
              <th className="text-right">{L.colAmt}</th>
              <th>{L.colMdl}</th>
            </tr>
          </thead>
          <tbody>
            {!data && !err && (
              <tr>
                <td colSpan={8} className="text-muted-foreground py-6 text-center">
                  {L.loading}
                </td>
              </tr>
            )}
            {data && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="text-muted-foreground py-6 text-center">
                  {L.empty}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.prd_bgng_dt}>
                <td className="font-mono text-xs whitespace-nowrap">{prdText(prd, r.prd_bgng_dt)}</td>
                <td className="text-right tabular-nums">{n(r.inpt_tkn_cnt)}</td>
                <td className="text-right tabular-nums">{n(r.otpt_tkn_cnt)}</td>
                <td className="text-right tabular-nums">{n(r.cache_crt_tkn_cnt)}</td>
                <td className="text-right tabular-nums">{n(r.cache_read_tkn_cnt)}</td>
                <td className="text-right tabular-nums">{n(r.tot_tkn_cnt)}</td>
                <td className="text-right font-medium tabular-nums">{usd(r.use_amt)}</td>
                <td className="text-muted-foreground max-w-56 truncate text-xs" title={(r.mdl_dtl_val ?? []).map((m) => m.model).join(', ')}>
                  {(r.mdl_dtl_val ?? []).map((m) => m.model.replace(/^claude-/, '')).join(' · ') || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} total={data.total} pageSize={data.pageSize} onChange={setPage} />}
    </section>
  )
}

// 관리자 토큰 사용량·비용 API — mon_tkn_use(sql/023) 조회, isAdmin 게이트(401/403), no-store. 쓰기는 로컬 업로더 src/usage/usage-push.mjs 만(service_role)
//  GET ?view=chart&prd=D|W|M[&pc=] : 그 PC(없으면 마지막 측정 PC)의 최근 CHART_N 기간(오름차순) + 마지막 측정일시
//  GET ?view=rows&prd=&pc=&page=&size=  : 같은 PC·기간구분의 표 1페이지(기간 내림차순, 전체 건수 = 페이지 네비용)
//  조회마다 2초 상한(R-P4). chart 는 'PC 결정 → 구간' 순서 의존이라 직렬, 화면이 그 PC 로 rows 를 따로 부른다
import { NextResponse, type NextRequest } from 'next/server'
import { withGuard } from '@pi/guard'
import { apiError, db, dbFail, dbRoute, pageParam, requireAdmin, sizeParam } from '@/lib/api'
import { CHART_N, PAGE_SIZE, PC_MAX, PRD_CDS, ROW_COLS, type ChartResp, type PrdCd, type RowsResp, type UsageRow } from '@/usage/types'

export const dynamic = 'force-dynamic'

const TIMEOUT_MS = 2000
const NO_STORE = { 'Cache-Control': 'no-store' }
const use = () => db().from('mon_tkn_use')
const signal = () => AbortSignal.timeout(TIMEOUT_MS)

export const GET = withGuard(
  dbRoute(async (req: NextRequest) => {
    const admin = await requireAdmin(req)
    if (admin instanceof NextResponse) return admin
    const sp = req.nextUrl.searchParams
    const view = sp.get('view') ?? 'chart'
    const prd = (sp.get('prd') ?? 'D') as PrdCd
    const pcIn = sp.get('pc')?.trim()
    if (!PRD_CDS.includes(prd) || (pcIn !== undefined && (!pcIn || pcIn.length > PC_MAX))) return apiError('INVALID_INPUT', 400)

    if (view === 'chart') {
      let q = use().select('pc_nm, msrmt_dtm').eq('del_yn', 'N')
      if (pcIn) q = q.eq('pc_nm', pcIn)
      const latest = await q.order('msrmt_dtm', { ascending: false }).limit(1).abortSignal(signal()).maybeSingle()
      if (latest.error) return dbFail(latest.error)
      const body: ChartResp = { pc: latest.data?.pc_nm ?? null, at: latest.data?.msrmt_dtm ?? null, prd, rows: [] }
      if (body.pc) {
        const r = await use()
          .select(ROW_COLS)
          .eq('pc_nm', body.pc)
          .eq('prd_se_cd', prd)
          .eq('del_yn', 'N')
          .order('prd_bgng_dt', { ascending: false })
          .limit(CHART_N[prd])
          .abortSignal(signal())
        if (r.error) return dbFail(r.error)
        body.rows = ((r.data ?? []) as unknown as UsageRow[]).reverse()
      }
      return NextResponse.json(body, { headers: NO_STORE })
    }

    if (view !== 'rows' || !pcIn) return apiError('INVALID_INPUT', 400)
    const page = pageParam(req)
    const size = sizeParam(req, PAGE_SIZE)
    const r = await use()
      .select(ROW_COLS, { count: 'exact' })
      .eq('pc_nm', pcIn)
      .eq('prd_se_cd', prd)
      .eq('del_yn', 'N')
      .order('prd_bgng_dt', { ascending: false })
      .range((page - 1) * size, page * size - 1)
      .abortSignal(signal())
    if (r.error) return dbFail(r.error)
    const body: RowsResp = { prd, items: (r.data ?? []) as unknown as UsageRow[], total: r.count ?? 0, page, pageSize: size }
    return NextResponse.json(body, { headers: NO_STORE })
  }),
)

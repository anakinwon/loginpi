'use client'

// 관리 화면 — 클라이언트 게이트 + piFetch. 사이트 신청 관리(사용 시작·반려 사유·정지·복구 — 심사·승인 없음)·신고 처리(인용 → 사이트 정지 / 기각).
// 목록은 테이블(행 클릭 → 상세·액션 행 펼침) + 서버 페이지네이션(page·size, 기본 LIMITS.adminPageSize) — 마스터 지시 2026-10-13.
// 권한 판정은 서버(isAdmin) — 401/403 은 오류 문구로 표시
import { useCallback, useEffect, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { viewerTz } from '@/lib/viewer-tz'
import { piFetch } from '@pi/auth/client'
import { EFCT_ICON } from './bubble-canvas'
import { CfgPanel } from './cfg-panel'
import { LoginGate } from './login-gate'
import { LogoField } from './logo-field'
import { ShipPreview } from './ships'
import { Pagination } from './pagination'
import {
  readApi,
  shipSellable,
  useApiErrorText,
  useRegFees,
  type ApiErrorBody,
} from '@/lib/client-api'
import {
  LIMITS,
  PLAN_COLOR,
  RJCT_RSN,
  EFCT_CD,
  SITE_CTGR,
  VERIFY_FILE,
  type OwnerSite,
  type Paged,
} from '@/lib/site'
import { SHIP_CD, SHIP_DEFAULT } from '@/lib/ship'

type AdminSite = OwnerSite & {
  sys_user: { pi_username: string | null } | null
  pi_pymnt: { pi_amt: number | string } | null // 결제 원장 임베드(미결제 null)
}
interface AdminReport {
  rpt_id: string
  site_id: string
  rpt_rsn_cd: string
  rpt_cont: string | null
  reg_dtm: string
  site_mst: { site_dom_nm: string; site_nm: string; site_sts_cd: string } | null
  sys_user: { pi_username: string | null } | null
}

// 상태 탭 — 기본 IN_USE(사용중, 마스터 지시 2026-10-13)
const SITE_TABS = [
  'IN_USE',
  'PAID',
  'APPLYING',
  'USED',
  'REJECTED',
  'SUSPENDED',
] as const
// 페이지당 건수 선택지 — 서버 sizeParam 클램프(10~100)와 일치
const PAGE_SIZES = [20, 50, 100] as const

export function AdminPanel() {
  const t = useTranslations('admin')
  const [tab, setTab] = useState<'sites' | 'reports' | 'cfg'>('sites')
  return (
    <LoginGate>
      {() => (
        <div className="flex flex-col gap-4">
          <div className="flex gap-2">
            <button
              className={tab === 'sites' ? 'btn btn-primary' : 'btn'}
              onClick={() => setTab('sites')}
            >
              {t('tabSites')}
            </button>
            <button
              className={tab === 'reports' ? 'btn btn-primary' : 'btn'}
              onClick={() => setTab('reports')}
            >
              {t('tabReports')}
            </button>
            <button
              className={tab === 'cfg' ? 'btn btn-primary' : 'btn'}
              onClick={() => setTab('cfg')}
            >
              {t('tabCfg')}
            </button>
          </div>
          {tab === 'sites' ? (
            <SiteQueue />
          ) : tab === 'reports' ? (
            <ReportQueue />
          ) : (
            <CfgPanel />
          )}
        </div>
      )}
    </LoginGate>
  )
}

// 목록 조회 공용 — 페이지·건수·필터 변경 시 비동기 재조회(렌더 비차단, 이전 데이터는 응답 전까지 유지)
function usePaged<T>(url: string) {
  const [page, setPage] = useState(1)
  const [size, setSizeState] = useState<number>(LIMITS.adminPageSize)
  const [data, setData] = useState<Paged<T> | null>(null)
  const [error, setError] = useState<ApiErrorBody | null>(null)
  const [loading, setLoading] = useState(false)
  const load = useCallback(async () => {
    setError(null)
    setLoading(true)
    const r = await readApi<Paged<T>>(
      piFetch(
        `${url}${url.includes('?') ? '&' : '?'}page=${page}&size=${size}`,
      ),
    )
    setLoading(false)
    if (r.ok) setData(r.data)
    else {
      setData(null)
      setError(r.body)
    }
  }, [url, page, size])
  useEffect(() => {
    void load()
  }, [load])
  // 건수 변경은 1페이지부터
  const setSize = (n: number) => {
    setSizeState(n)
    setPage(1)
  }
  return {
    page,
    setPage,
    size,
    setSize,
    data,
    error,
    setError,
    loading,
    reload: load,
  }
}

async function patch(url: string, body: object) {
  return readApi(
    piFetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

// 목록 머리말 — 총 건수 + 페이지당 건수 선택
function ListMeta({
  total,
  size,
  onSize,
}: {
  total: number | null
  size: number
  onSize: (n: number) => void
}) {
  const t = useTranslations('admin')
  return (
    <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
      <span>{total == null ? '' : t('total', { n: total })}</span>
      <label className="flex items-center gap-1">
        {t('pageSize')}
        <select
          className="input w-auto py-1"
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function SiteQueue() {
  const t = useTranslations('admin')
  const ts = useTranslations('siteSts')
  const tc = useTranslations('siteCtgr')
  const tp = useTranslations('plan')
  const fmt = useFormatter()
  const errText = useApiErrorText()
  const [sts, setSts] = useState<(typeof SITE_TABS)[number]>('IN_USE')
  const { data, error, setError, setPage, size, setSize, loading, reload } =
    usePaged<AdminSite>(`/api/admin/sites?sts=${sts}`)
  // 펼친 행(사이트 1건만 — 상세·액션은 한 번에 하나)
  const [open, setOpen] = useState<string | null>(null)

  const short = (iso: string) =>
    fmt.dateTime(new Date(iso), { dateStyle: 'short', timeStyle: 'short', timeZone: viewerTz() })

  const act = async (id: string, body: object) => {
    const r = await patch(`/api/admin/sites/${id}`, body)
    if (r.ok) {
      setOpen(null)
      void reload()
    } else setError(r.body)
  }

  // 열 7 — 결제 금액·결제일시·사용기간·등록자는 결제 배지 툴팁(hover)으로(마스터 지시 2026-10-13)
  const COLS = 7

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="input w-auto"
          value={sts}
          onChange={(e) => {
            setSts(e.target.value as (typeof SITE_TABS)[number])
            setPage(1)
            setOpen(null)
          }}
        >
          {SITE_TABS.map((s) => (
            <option key={s} value={s}>
              {ts(s)}
            </option>
          ))}
        </select>
        <div className="grow">
          <ListMeta total={data?.total ?? null} size={size} onSize={setSize} />
        </div>
      </div>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {errText(error)}
        </p>
      )}
      <div
        className={`admin-table-wrap ${loading ? 'opacity-60' : ''}`}
        aria-busy={loading}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>{t('colAply')}</th>
              <th>{t('colSite')}</th>
              <th>{t('colDomain')}</th>
              <th>{t('colCtgr')}</th>
              <th>{t('colPlan')}</th>
              <th>{t('colPay')}</th>
              <th>{t('colDetail')}</th>
            </tr>
          </thead>
          <tbody>
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={COLS} className="text-muted-foreground">
                  {t('empty')}
                </td>
              </tr>
            )}
            {data?.items.map((s) => {
              const isOpen = open === s.site_id
              return (
                <SiteRows
                  key={s.site_id}
                  site={s}
                  open={isOpen}
                  cols={COLS}
                  onToggle={() => setOpen(isOpen ? null : s.site_id)}
                  onAct={(body) => void act(s.site_id, body)}
                  aplyDtm={s.aply_dtm ? short(s.aply_dtm) : '-'}
                  ctgr={tc(s.site_ctgr_cd)}
                  plan={tp(s.plan_cd) + (s.spk_yn === 'Y' ? '++' : '')}
                  payDtm={s.pay_dtm ? short(s.pay_dtm) : '-'}
                  usePeriod={
                    s.use_bgn_dtm
                      ? `${short(s.use_bgn_dtm)} ~ ${s.use_end_dtm ? short(s.use_end_dtm) : '∞'}`
                      : '-'
                  }
                />
              )
            })}
          </tbody>
        </table>
      </div>
      {data && (
        <Pagination
          page={data.page}
          total={data.total}
          pageSize={data.pageSize}
          onChange={(p) => {
            setPage(p)
            setOpen(null)
          }}
        />
      )}
    </section>
  )
}

// 사이트 1건 = 요약 행 + (펼침 시) 상세·액션 행
function SiteRows({
  site: s,
  open,
  cols,
  onToggle,
  onAct,
  aplyDtm,
  ctgr,
  plan,
  payDtm,
  usePeriod,
}: {
  site: AdminSite
  open: boolean
  cols: number
  onToggle: () => void
  onAct: (body: object) => void
  aplyDtm: string
  ctgr: string
  plan: string
  payDtm: string
  usePeriod: string
}) {
  const t = useTranslations('admin')
  const te = useTranslations('efct')
  const tsh = useTranslations('ship')
  // 상세 행 id — 열기/닫기 버튼의 aria-controls 대상(접근성, 팀장 지적 2026-10-13)
  const detailId = `site-detail-${s.site_id}`
  // 콘텐츠 수정 폼 열림 — 행을 닫으면 폼도 닫는다
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!open) setEditing(false)
  }, [open])
  // 결제 상세(금액·일시·사용기간·등록자) — 배지에 마우스를 올리면(또는 키보드 포커스) 툴팁, 터치 기기는 상세 행에서 같은 정보
  const payInfo = (
    <span className="group relative inline-block" tabIndex={0}>
      {s.own_site_yn === 'Y' ? (
        <span className="text-xs text-violet-400">{t('ownSite')}</span>
      ) : (
        <span
          className={
            s.pymnt_id
              ? 'rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100'
              : 'rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900 dark:text-amber-100'
          }
        >
          {s.pymnt_id ? t('paid') : t('unpaid')}
        </span>
      )}
      <span
        role="tooltip"
        className="absolute top-full left-0 z-10 mt-1 hidden w-max rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-left text-xs whitespace-nowrap text-neutral-100 shadow-lg group-focus-within:block group-hover:block"
      >
        {t('colPayAmt')}: {s.pi_pymnt ? `${Number(s.pi_pymnt.pi_amt)} Pi` : '-'}
        <br />
        {t('colPayDtm')}: {payDtm}
        <br />
        {t('colUse')}: {usePeriod}
        <br />
        {t('colOwner')}: {s.sys_user?.pi_username ?? '-'}
      </span>
    </span>
  )
  return (
    <>
      <tr className="admin-table-row" onClick={onToggle}>
        <td className="whitespace-nowrap">{aplyDtm}</td>
        <td className="font-semibold">{s.site_nm}</td>
        <td className="font-mono whitespace-nowrap">{s.site_dom_nm}</td>
        <td className="whitespace-nowrap">{ctgr}</td>
        <td className="whitespace-nowrap">
          {/* 요금제 배지 — 메인 버블과 같은 색(PLAN_COLOR) */}
          <span
            className="rounded border px-2 py-0.5 text-xs font-semibold"
            style={{
              color: PLAN_COLOR[s.plan_cd],
              borderColor: PLAN_COLOR[s.plan_cd],
            }}
          >
            {plan}
          </span>
        </td>
        <td className="whitespace-nowrap">{payInfo}</td>
        <td className="whitespace-nowrap">
          <button
            type="button"
            className="btn py-0.5 text-xs"
            aria-expanded={open}
            aria-controls={detailId}
            onClick={(e) => {
              e.stopPropagation()
              onToggle()
            }}
          >
            {open ? t('detailClose') : t('detailOpen')}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="admin-table-detail" id={detailId}>
          <td colSpan={cols}>
            <div className="flex flex-col gap-2 text-sm">
              <p className="text-muted-foreground">
                {t('colPayAmt')}:{' '}
                {s.pi_pymnt ? `${Number(s.pi_pymnt.pi_amt)} Pi` : '-'}
                {' · '}
                {t('colPayDtm')}: {payDtm}
                {' · '}
                {t('colUse')}: {usePeriod}
                {' · '}
                {t('colOwner')}: {s.sys_user?.pi_username ?? '-'}
              </p>
              <p className="text-muted-foreground">
                {t('pvtCntc')}: {s.pvt_cntc_txt ?? '-'}
                {' · '}
                {t('pubCntc')}: {s.pub_cntc_txt ?? '-'}
                {s.efct_cd && (
                  <>
                    {' · '}
                    {EFCT_ICON[s.efct_cd]} {te(s.efct_cd)}
                  </>
                )}
                {s.ship_cd && (
                  <>
                    {' · 🚀 '}
                    {tsh(s.ship_cd)}
                    {s.own_site_yn !== 'Y' &&
                      ` ${s.ship_pymnt_id ? t('paid') : t('unpaid')}`}
                  </>
                )}
                {s.spk_yn === 'Y' && (
                  <>
                    {' · ✨ '}
                    {s.own_site_yn === 'Y' || s.spk_pymnt_id
                      ? t('paid')
                      : t('unpaid')}
                  </>
                )}
              </p>
              {s.own_site_yn !== 'Y' && s.vrfy_tkn && (
                <div className="rounded border border-amber-300 p-2 text-xs">
                  <p>
                    {t('verifyToken')}:{' '}
                    <code className="font-mono select-all">{s.vrfy_tkn}</code>
                  </p>
                  <ol className="ml-4 list-decimal">
                    <li>
                      {t('verifyStep1')}{' '}
                      <a
                        className="underline"
                        href={`https://${s.site_dom_nm}${VERIFY_FILE}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {`https://${s.site_dom_nm}${VERIFY_FILE}`}
                      </a>
                    </li>
                    <li>{t('verifyStep2')}</li>
                    <li>{t('verifyStep3')}</li>
                  </ol>
                </div>
              )}
              {editing ? (
                <SiteEdit
                  site={s}
                  onAct={onAct}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <>
                  <div className="flex gap-3">
                    {s.site_img_url && (
                      <img
                        src={s.site_img_url}
                        alt=""
                        className="size-20 shrink-0 rounded-full object-cover"
                      />
                    )}
                    {s.site_desc && (
                      <p className="whitespace-pre-wrap">{s.site_desc}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {/* 콘텐츠 수정(로고 등록 포함) — 상태와 무관하게 항상 */}
                    <button
                      type="button"
                      className="btn mt-2 w-fit"
                      onClick={() => setEditing(true)}
                    >
                      {t('edit')}
                    </button>
                    <SiteActions site={s} onAct={onAct} />
                  </div>
                </>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// 관리자 콘텐츠 수정 — 이름·구분·소개·회사 로고·공개 연락처·이동 URL(PATCH action=edit). 도메인·요금제·상태는 여기서 바꾸지 않는다
function SiteEdit({
  site: s,
  onAct,
  onCancel,
}: {
  site: AdminSite
  onAct: (body: object) => void
  onCancel: () => void
}) {
  const t = useTranslations('form')
  const ta = useTranslations('admin')
  const te = useTranslations('efct')
  const tsh = useTranslations('ship')
  const tc = useTranslations('siteCtgr')
  const [name, setName] = useState(s.site_nm)
  const [ctgr, setCtgr] = useState<string>(s.site_ctgr_cd)
  const [desc, setDesc] = useState(s.site_desc ?? '')
  const [imgUrl, setImgUrl] = useState<string | null>(s.site_img_url)
  const [pubCntc, setPubCntc] = useState(s.pub_cntc_txt ?? '')
  const [mvUrl, setMvUrl] = useState(s.site_mv_url ?? '')
  const [spk, setSpk] = useState(s.spk_yn === 'Y')
  const [efct, setEfct] = useState<string>(s.efct_cd ?? '')
  const [ship, setShip] = useState<string>(s.ship_cd ?? '')
  // 판매 전(SHIP 단가 없음 — sql/020 미적용) — 선택 막고 기존 값 그대로
  const shipReady = shipSellable(useRegFees()) || !!s.ship_cd
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const f = `a-${s.site_id}`
  return (
    <form
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        onAct({
          action: 'edit',
          name,
          ctgr,
          desc,
          imgUrl,
          pubCntc,
          mvUrl,
          spk,
          efct: efct || null,
          ship: shipReady ? ship || null : (s.ship_cd ?? null),
        })
      }}
    >
      <div>
        <label className="label" htmlFor={`${f}-name`}>
          {t('name')}
        </label>
        <input
          id={`${f}-name`}
          className="input"
          maxLength={LIMITS.nameMax}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor={`${f}-ctgr`}>
          {t('category')}
        </label>
        <select
          id={`${f}-ctgr`}
          className="input"
          value={ctgr}
          onChange={(e) => setCtgr(e.target.value)}
        >
          {SITE_CTGR.map((c) => (
            <option key={c} value={c}>
              {tc(c)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${f}-desc`}>
          {t('desc')}
        </label>
        <textarea
          id={`${f}-desc`}
          className="input"
          rows={4}
          maxLength={LIMITS.descMax}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
      </div>
      <LogoField
        id={`${f}-img`}
        value={imgUrl}
        onChange={setImgUrl}
        onError={setError}
        onBusy={setBusy}
      />
      <div>
        <label className="label" htmlFor={`${f}-pub`}>
          {t('pubCntc')}
        </label>
        <input
          id={`${f}-pub`}
          className="input"
          maxLength={LIMITS.cntcMax}
          value={pubCntc}
          onChange={(e) => setPubCntc(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor={`${f}-mv`}>
          {t('mvUrl')}
        </label>
        <input
          id={`${f}-mv`}
          className="input"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={1000}
          value={mvUrl}
          onChange={(e) => setMvUrl(e.target.value)}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={spk}
          onChange={(e) => setSpk(e.target.checked)}
        />
        ✨ {t('spk')}
        {/* 자사 사이트는 결제 없이 켜짐, 외부 사이트는 소유자 결제 뒤 노출 */}
        {s.own_site_yn !== 'Y' && (
          <span className="text-muted-foreground text-xs">
            {s.spk_pymnt_id ? ta('paid') : ta('unpaid')}
          </span>
        )}
      </label>
      <div>
        <label className="label" htmlFor={`${f}-efct`}>
          {t('efct')}
          {s.own_site_yn !== 'Y' && s.efct_cd && (
            <span className="text-muted-foreground ml-2 text-xs">
              {s.efct_pymnt_id ? ta('paid') : ta('unpaid')}
            </span>
          )}
        </label>
        <select
          id={`${f}-efct`}
          className="input"
          value={efct}
          onChange={(e) => setEfct(e.target.value)}
        >
          <option value="">{t('efctNone')}</option>
          {EFCT_CD.map((c) => (
            <option key={c} value={c}>
              {EFCT_ICON[c]} {te(c)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${f}-ship`}>
          {t('ship')}
          {s.own_site_yn !== 'Y' && s.ship_cd && (
            <span className="text-muted-foreground ml-2 text-xs">
              {s.ship_pymnt_id ? ta('paid') : ta('unpaid')}
            </span>
          )}
        </label>
        <select
          id={`${f}-ship`}
          className="input"
          value={ship}
          disabled={!shipReady}
          onChange={(e) => setShip(e.target.value)}
        >
          <option value="">
            {tsh(SHIP_DEFAULT)} : {t('shipFree')}
          </option>
          {shipReady &&
            SHIP_CD.map((c) => (
              <option key={c} value={c}>
                {tsh(c)}
              </option>
            ))}
        </select>
        <ShipPreview ship={ship || null} className="mt-2" />
        {!shipReady && (
          <p className="text-muted-foreground mt-1 text-xs">{t('shipSoon')}</p>
        )}
      </div>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t('save')}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  )
}

function SiteActions({
  site,
  onAct,
}: {
  site: AdminSite
  onAct: (body: object) => void
}) {
  const t = useTranslations('admin')
  const tr = useTranslations('rjctRsn')
  const [rsnCd, setRsnCd] = useState<string>(RJCT_RSN[0])
  const [rsnCont, setRsnCont] = useState('')
  const memo = (
    <input
      className="input"
      maxLength={LIMITS.rsnCont}
      placeholder={t('memoPlaceholder')}
      value={rsnCont}
      onChange={(e) => setRsnCont(e.target.value)}
    />
  )

  // PAID → 즉시 사용 시작(크론 자동 전이를 앞당김). 반려는 APPLYING 만(PAID 반려는 환불 수단 전까지 없음 — PRD D3)
  if (site.site_sts_cd === 'PAID')
    return (
      <button
        className="btn btn-primary mt-2 w-fit"
        onClick={() => onAct({ action: 'start' })}
      >
        {t('start')}
      </button>
    )
  if (site.site_sts_cd === 'APPLYING')
    return (
      <div className="mt-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input w-auto"
            value={rsnCd}
            onChange={(e) => setRsnCd(e.target.value)}
          >
            {RJCT_RSN.map((r) => (
              <option key={r} value={r}>
                {tr(r)}
              </option>
            ))}
          </select>
          <button
            className="btn btn-danger"
            onClick={() => onAct({ action: 'reject', rsnCd, rsnCont })}
          >
            {t('reject')}
          </button>
        </div>
        {memo}
      </div>
    )
  if (site.site_sts_cd === 'IN_USE')
    return (
      <div className="mt-2 flex flex-col gap-2">
        {memo}
        <button
          className="btn btn-danger w-fit"
          onClick={() => onAct({ action: 'suspend', rsnCont })}
        >
          {t('suspend')}
        </button>
      </div>
    )
  if (site.site_sts_cd === 'SUSPENDED')
    return (
      <button
        className="btn mt-2 w-fit"
        onClick={() => onAct({ action: 'restore' })}
      >
        {t('restore')}
      </button>
    )
  return null
}

function ReportQueue() {
  const t = useTranslations('admin')
  const tr = useTranslations('rptRsn')
  const ts = useTranslations('siteSts')
  const fmt = useFormatter()
  const errText = useApiErrorText()
  const { data, error, setError, setPage, size, setSize, loading, reload } =
    usePaged<AdminReport>('/api/admin/reports?sts=RECEIVED')
  const [memo, setMemo] = useState<Record<string, string>>({})

  const act = async (id: string, action: 'accept' | 'dismiss') => {
    const r = await patch(`/api/admin/reports/${id}`, {
      action,
      prcsCont: memo[id] ?? '',
    })
    if (r.ok) void reload()
    else setError(r.body)
  }

  return (
    <section className="flex flex-col gap-3">
      <ListMeta total={data?.total ?? null} size={size} onSize={setSize} />
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {errText(error)}
        </p>
      )}
      <div
        className={`admin-table-wrap ${loading ? 'opacity-60' : ''}`}
        aria-busy={loading}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>{t('colReceived')}</th>
              <th>{t('colDomain')}</th>
              <th>{t('colReason')}</th>
              <th>{t('colReporter')}</th>
              <th>{t('colContent')}</th>
              <th>{t('colProcess')}</th>
            </tr>
          </thead>
          <tbody>
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={6} className="text-muted-foreground">
                  {t('empty')}
                </td>
              </tr>
            )}
            {data?.items.map((r) => (
              <tr key={r.rpt_id}>
                <td className="whitespace-nowrap">
                  {fmt.dateTime(new Date(r.reg_dtm), { dateStyle: 'short', timeZone: viewerTz() })}
                </td>
                <td className="whitespace-nowrap">
                  <span className="font-mono">{r.site_mst?.site_dom_nm}</span>{' '}
                  <span className="text-muted-foreground text-xs">
                    ({r.site_mst ? ts(r.site_mst.site_sts_cd) : '-'})
                  </span>
                </td>
                <td className="whitespace-nowrap">{tr(r.rpt_rsn_cd)}</td>
                <td className="whitespace-nowrap">
                  {r.sys_user?.pi_username ?? '-'}
                </td>
                <td className="min-w-48 whitespace-pre-wrap">
                  {r.rpt_cont ?? '-'}
                </td>
                <td className="min-w-64">
                  <div className="flex flex-col gap-2">
                    <input
                      className="input"
                      maxLength={LIMITS.rsnCont}
                      placeholder={t('memoPlaceholder')}
                      value={memo[r.rpt_id] ?? ''}
                      onChange={(e) =>
                        setMemo({ ...memo, [r.rpt_id]: e.target.value })
                      }
                    />
                    <div className="flex gap-2">
                      <button
                        className="btn btn-danger"
                        onClick={() => void act(r.rpt_id, 'accept')}
                      >
                        {t('accept')}
                      </button>
                      <button
                        className="btn"
                        onClick={() => void act(r.rpt_id, 'dismiss')}
                      >
                        {t('dismiss')}
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <Pagination
          page={data.page}
          total={data.total}
          pageSize={data.pageSize}
          onChange={setPage}
        />
      )}
    </section>
  )
}

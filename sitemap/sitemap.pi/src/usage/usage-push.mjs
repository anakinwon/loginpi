// 토큰 사용량 업로더 : ccusage(daily·weekly·monthly --json --breakdown)로 이 PC 의 Claude Code 토큰·비용 기간 합계를 만들어
//   Supabase mon_tkn_use(sql/023)에 upsert → 관리자 화면 /admin/usage 가 /api/admin/usage 로 읽음(배포 없이 값만 갱신)
// 실행 : node src/usage/usage-push.mjs [--every 600] [--once] [--dry-run] [--tier dev|staging|prod] [--pc <PC명>] [--env-file <파일>]
//   tier·자격증명·PC명·비밀값 검사 = 도구 현황 업로더(scripts/tool-snap-push.mjs)와 같은 함수(같은 PC명·같은 스키마로 올라간다)
//   비용 = ccusage 가 LiteLLM 공개 단가로 계산한 USD(--offline 단가표엔 새 모델이 없어 0 — 2026-11-29 실측), 청구서 금액 아님
import os from 'node:os'
import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import { pcName, sbEnv, scanPayload } from '../../scripts/tool-snap-push.mjs'
import { CCUSAGE_VER, EVERY_DFLT_SEC, PC_MAX, PRD_CDS, toRows } from './types.ts'

const CFG = {
  everyMin: 60,
  ccusageTimeoutMs: 180_000, // ccusage 1회(첫 실행은 npx 내려받기 포함)
  timeoutMs: 15_000, // Supabase upsert 1회 상한(로컬 배치라 R-P4 요청 경로 예외)
  table: 'mon_tkn_use',
  conflict: 'pc_nm,prd_se_cd,prd_bgng_dt',
}
const CMD = { D: ['daily'], W: ['weekly', '--start-of-week', 'monday'], M: ['monthly'] }
const run = promisify(exec)
const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : undefined
}
const DRY = process.argv.includes('--dry-run')
const ONCE = process.argv.includes('--once')
const EVERY = Math.max(CFG.everyMin, Math.floor(Number(arg('--every'))) || EVERY_DFLT_SEC)
const PC_ARG = arg('--pc')?.trim()
if (PC_ARG !== undefined && (!PC_ARG || PC_ARG.length > PC_MAX)) throw new Error(`--pc 는 1~${PC_MAX}자`)
const PC = PC_ARG || pcName(os.hostname(), os.userInfo().username)

// ccusage 1종 실행 → JSON. Windows 의 npx 는 .cmd 라 셸 경유 — 명령 문자열은 고정값만(외부 입력 없음)
async function ccusage(prd) {
  const { stdout } = await run(['npx -y', `ccusage@${CCUSAGE_VER}`, ...CMD[prd], '--json --breakdown'].join(' '), {
    timeout: CFG.ccusageTimeoutMs,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  })
  const start = stdout.indexOf('{')
  if (start < 0) throw new Error(`ccusage ${CMD[prd][0]} 출력에 JSON 없음`)
  return JSON.parse(stdout.slice(start))
}

async function upsert(rows, env) {
  const r = await fetch(`${env.url}/rest/v1/${CFG.table}?on_conflict=${CFG.conflict}`, {
    method: 'POST',
    headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json', 'Content-Profile': env.schema, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(CFG.timeoutMs),
  })
  // 오류 본문은 기록하지 않음 — 상태 코드 + PostgREST 짧은 코드만(도구 현황 업로더와 같은 규칙)
  if (!r.ok) {
    const code = await r.json().then((b) => String(b?.code ?? ''), () => '')
    throw new Error(`upsert HTTP ${r.status}${/^[A-Z0-9]{1,10}$/.test(code) ? ` ${code}` : ''}`)
  }
}

async function tick() {
  const at = new Date().toISOString()
  const env = sbEnv()
  if (env.conflicts.length) {
    const msg = `--tier ${env.tier}(스키마 ${env.schema}) 와 env 불일치 : ${env.conflicts.join(', ')} (${env.file})`
    if (!DRY) throw new Error(`쓰기 거부 — ${msg}`)
    console.warn(`[warn] ${msg}`)
  }
  if (!DRY && (!env.url || !env.key)) throw new Error(`${env.names.join(' · ')} 없음(${env.file} 또는 환경변수, tier=${env.tier})`)
  // 세 기간은 서로 결과를 쓰지 않음 → 병렬(R-P1)
  const outs = await Promise.all(PRD_CDS.map((p) => ccusage(p)))
  const rows = PRD_CDS.flatMap((p, i) => toRows(p, outs[i], PC, at))
  const json = JSON.stringify(rows)
  const hits = scanPayload(json)
  if (hits.length) throw new Error(`비밀값·경로 패턴 감지 — 업로드 중단 : ${hits.join(', ')}`)
  const n = Object.fromEntries(PRD_CDS.map((p) => [p, rows.filter((r) => r.prd_se_cd === p).length]))
  const last = rows.filter((r) => r.prd_se_cd === 'D').at(-1)
  const head = `${at} pc=${PC} tier=${env.tier} schema=${env.schema} 행 일 ${n.D}·주 ${n.W}·월 ${n.M} · 최근일 ${last?.prd_bgng_dt ?? '-'} $${last?.use_amt ?? 0} · 페이로드 ${json.length.toLocaleString()} 바이트 · 비밀 패턴 0`
  if (DRY) {
    console.log(`[dry-run] ${head}`)
    return
  }
  await upsert(rows, env)
  console.log(`[push] ${head}`)
}

for (;;) {
  try {
    await tick()
  } catch (e) {
    console.error(`[err] ${new Date().toISOString()} ${e.message}`)
    if (ONCE || DRY) process.exitCode = 1
  }
  if (ONCE || DRY) break
  await new Promise((r) => setTimeout(r, EVERY * 1000))
}

// 토큰 사용량 변환·합계 시험(src/usage/types.ts) — 실행 : pnpm test (Node 내장 테스트, 타입 제거 실행)
import test from 'node:test'
import assert from 'node:assert/strict'
import { changeRate, familyOf, fillPeriods, periodStart, shiftStart, sumRows, toRows, type UsageRow } from '../src/usage/types.ts'

const at = '2026-11-29T01:00:00.000Z'

test('toRows : 일·주·월 키와 날짜 형식, 월 = 1일, 잘못된 기간·숫자는 버리거나 0', () => {
  const daily = { daily: [{ date: '2026-11-28', inputTokens: 10, outputTokens: 5, cacheCreationTokens: 2, cacheReadTokens: 100, totalTokens: 117, totalCost: 1.23456789, modelBreakdowns: [{ modelName: 'claude-opus-5-5', inputTokens: 10, outputTokens: 5, cacheCreationTokens: 2, cacheReadTokens: 100, cost: 1.23456789 }] }, { date: 'bad' }] }
  const d = toRows('D', daily, 'pc', at)
  assert.equal(d.length, 1)
  assert.equal(d[0].prd_bgng_dt, '2026-11-28')
  assert.equal(d[0].use_amt, 1.234568)
  assert.equal(d[0].mdl_dtl_val[0].model, 'claude-opus-5-5')
  const m = toRows('M', { monthly: [{ month: '2026-11', totalCost: -3, inputTokens: Number.NaN }] }, 'pc', at)
  assert.equal(m[0].prd_bgng_dt, '2026-11-01')
  assert.equal(m[0].use_amt, 0)
  assert.equal(m[0].inpt_tkn_cnt, 0)
  assert.equal(toRows('W', { weekly: [{ week: '2026-11-23' }] }, 'pc', at)[0].prd_bgng_dt, '2026-11-23')
  assert.throws(() => toRows('D', { weekly: [] }, 'pc', at))
})

test('sumRows·changeRate·familyOf', () => {
  const row = (amt: number, tot: number, read: number, model: string) => ({ prd_bgng_dt: '2026-11-01', inpt_tkn_cnt: 0, otpt_tkn_cnt: 0, cache_crt_tkn_cnt: 0, cache_read_tkn_cnt: read, tot_tkn_cnt: tot, use_amt: amt, mdl_dtl_val: [{ model, inpt: 0, otpt: 0, cache_crt: 0, cache_read: read, amt }] })
  const s = sumRows([row(2, 100, 50, 'a'), row(3, 100, 50, 'b'), row(1, 0, 0, 'a')])
  assert.equal(s.amt, 6)
  assert.equal(s.readShare, 0.5)
  assert.deepEqual(s.models, [{ model: 'a', amt: 3 }, { model: 'b', amt: 3 }])
  assert.equal(sumRows([]).readShare, null)
  assert.equal(changeRate(15, 10), 0.5)
  assert.equal(changeRate(5, 0), null)
  assert.equal(changeRate(5, undefined), null)
  assert.equal(familyOf('claude-Opus-5-5'), 'opus')
  assert.equal(familyOf('<synthetic>'), 'other')
})

test('shiftStart·fillPeriods : 빈 기간 0 행, 월말·연말 경계', () => {
  assert.equal(shiftStart('D', '2026-02-28', 1), '2026-03-01')
  assert.equal(shiftStart('W', '2026-11-23', -1), '2026-11-16')
  assert.equal(shiftStart('M', '2026-12-01', 1), '2027-01-01')
  assert.equal(shiftStart('M', '2026-01-01', -1), '2025-12-01')
  const r = (dt: string, amt: number): UsageRow => ({ prd_bgng_dt: dt, inpt_tkn_cnt: 0, otpt_tkn_cnt: 0, cache_crt_tkn_cnt: 0, cache_read_tkn_cnt: 0, tot_tkn_cnt: 0, use_amt: amt, mdl_dtl_val: [] })
  const f = fillPeriods('D', [r('2026-11-11', 1), r('2026-11-14', 2)])
  assert.deepEqual(f.map((x) => [x.prd_bgng_dt, x.use_amt]), [['2026-11-11', 1], ['2026-11-12', 0], ['2026-11-13', 0], ['2026-11-14', 2]])
  assert.equal(fillPeriods('D', [r('2026-01-01', 1), r('2026-12-31', 1)]).length, 60) // CHART_N 상한
})

test('periodStart : 주 = 월요일 시작, 월 = 1일', () => {
  assert.equal(periodStart('W', new Date(2026, 10, 29)), '2026-11-23') // 일요일 → 그 주 월요일
  assert.equal(periodStart('W', new Date(2026, 10, 23)), '2026-11-23') // 월요일 그대로
  assert.equal(periodStart('M', new Date(2026, 10, 29)), '2026-11-01')
  assert.equal(periodStart('D', new Date(2026, 0, 5)), '2026-01-05')
})

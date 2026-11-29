// 시각 표시 시간대 = 보는 사람 기기의 시간대 — 국내 = UTC+9(Asia/Seoul), 해외 = 그 지역 시간(2026-11-29 마스터 지시)
//  next-intl 은 timeZone 미설정 시 서버(Vercel = UTC) 시간대로 렌더해 국내에서 9시간 이르게 보였음. 서버 렌더(window 없음)는 국내 기본값
export const viewerTz = (): string =>
  typeof window === 'undefined' ? 'Asia/Seoul' : Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul'

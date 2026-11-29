// 관리 — Claude Code 토큰 사용량·비용(일별·주별·월별). 서버 redirect 없이 클라이언트 게이트, 권한은 API(isAdmin)가 401/403 으로 판정. 화면 본체 = src/usage
import { setRequestLocale } from 'next-intl/server'
import { UsageDashboard } from '@/usage/usage-dashboard'

export default async function AdminUsagePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  return <UsageDashboard />
}

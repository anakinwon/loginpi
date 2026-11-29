// 관리 — 신청 관리(사용 시작·반려·정지·복구)·신고 처리. 서버 redirect 없이 클라이언트 게이트, 권한은 API(isAdmin)가 401/403 으로 판정
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { AdminPanel } from '@/components/admin-panel'
import { Link } from '@/i18n/navigation'

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('admin')
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/tools" className="btn">
            {t('toolsLink')}
          </Link>
          {/* 문구 상수 — '토큰'·USD 어휘를 공개 번들(next-intl)에 넣지 않음(src/usage/usage-dashboard.tsx 머리 주석) */}
          <Link href="/admin/usage" className="btn">
            사용량·비용
          </Link>
        </div>
      </div>
      <AdminPanel />
    </div>
  )
}

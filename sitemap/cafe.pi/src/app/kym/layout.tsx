// /kym 활동 페이지 전용 레이아웃 — 루트 layout 이 pass-through(html/body 없음)라 자체 html/body 제공
import type { Metadata } from 'next'
import '../globals.css'

export const metadata: Metadata = {
  title: 'The Evolution of Seasonal Sports in Response to Environmental Change on the Korean Peninsula',
  description:
    '고등학교 1학년 통합사회 탐구 프로젝트 로드맵 · 활동지 · 탐구보고서 구성',
}

export default function KymLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  )
}

'use client'
// 14일 Green Sports Challenge 실천 항목 선택 + 클립보드 복사 (브라우저 내 상태만, 저장 없음)
import { useState } from 'react'

const ITEMS = [
  '운동할 때 개인 물병 사용하기',
  '가까운 체육시설에 도보·자전거로 이동하기',
  '스포츠 활동 후 주변 쓰레기 수거하기',
  '운동용품 재사용 및 불필요한 구매 줄이기',
  '사용하지 않는 체육시설 조명 끄기',
  '친구 및 가족에게 친환경 스포츠 활동 알리기',
  '학교의 친환경 체육활동 개선 방안 제안하기',
]

export default function Challenge() {
  const [picked, setPicked] = useState<string[]>([])
  const [copied, setCopied] = useState(false)

  const toggle = (item: string) =>
    setPicked((prev) =>
      prev.includes(item) ? prev.filter((p) => p !== item) : [...prev, item],
    )

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        picked.map((p, i) => `${i + 1}. ${p}`).join('\n'),
      )
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-semibold">나의 실천 항목 선택</p>
        <span className="text-sm text-stone-500">
          {picked.length} / {ITEMS.length}
        </span>
      </div>
      <ul className="space-y-2">
        {ITEMS.map((item) => (
          <li key={item}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 accent-emerald-600"
                checked={picked.includes(item)}
                onChange={() => toggle(item)}
              />
              {item}
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={copy}
        disabled={picked.length === 0}
        className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        {copied ? '복사됨' : '선택한 실천 항목 복사'}
      </button>
    </div>
  )
}

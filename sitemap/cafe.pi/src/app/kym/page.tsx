// /kym — 고1 통합사회 탐구 프로젝트 로드맵 활동 페이지 (원문: ChatGPT 공유 대화 '사회 탐구 로드맵', 2026-12-06)
import Challenge from './challenge'

const ROADMAP = [
  ['주제의식 고취', '스포츠를 통해 기후변화에 대한 관심 유발'],
  ['환경문제 인식', '한반도 기온 및 계절 변화 데이터 분석'],
  ['스포츠 변화 탐구', '과거·현재·미래의 계절별 스포츠 비교'],
  ['사회적 영향 분석', '생활문화·지역경제·산업·건강·불평등 분석'],
  ['대응 방안 모색', '개인·학교·기업·정부 차원의 해결책 도출'],
  ['행동변화 실천', '친환경 스포츠 활동 및 실천 전후 비교'],
  ['사회 탐구보고서 완성', '탐구 결과 종합 및 지속가능한 미래 제안'],
]

const LESSONS = [
  [
    '주제의식 고취',
    '1',
    '기후변화로 사라질 수 있는 스포츠 상상하기',
    '사전 인식 활동지',
  ],
  [
    '환경문제 인식',
    '2',
    '우리나라 100여 년간 기후변화 분석',
    '기후변화 그래프',
  ],
  [
    '스포츠 변화 탐구',
    '3~4',
    '계절별 스포츠의 과거·현재·미래 비교',
    '스포츠 변화 분석표',
  ],
  [
    '사회적 영향 분석',
    '5',
    '경제·문화·건강·환경 문제 분석',
    '사회문제 분석 활동지',
  ],
  ['대응 방안 모색', '6', '지속가능한 스포츠 설계', '문제해결 제안서'],
  ['행동변화 실천', '2주', '친환경 스포츠 생활 실천', '실천 기록장'],
  ['탐구보고서 작성', '7', '자료 종합 및 결론 도출', '사회 탐구보고서'],
  ['발표 및 성찰', '8', '탐구 결과 발표 및 사전·사후 비교', '자기평가지'],
]

const SEASONS = [
  { name: '봄', past: 85, now: 91 },
  { name: '여름', past: 98, now: 118 },
  { name: '가을', past: 73, now: 69 },
  { name: '겨울', past: 109, now: 87 },
]

const SPORTS = [
  ['봄', '축구, 야구, 등산', '기온 상승, 개화 시기 변화', '활동 시기 조정'],
  [
    '여름',
    '수영, 서핑, 축구',
    '폭염, 열대야, 집중호우',
    '야간·실내 스포츠 확대 가능성',
  ],
  [
    '가을',
    '마라톤, 자전거, 등산',
    '늦더위, 계절 길이 변화',
    '대회 및 활동 일정 조정',
  ],
  [
    '겨울',
    '스키, 스노보드, 빙상',
    '기온 상승, 적설 환경 변화',
    '인공설·실내 스포츠 활용 가능성',
  ],
]

const VIEWS = [
  [
    '시간적 관점',
    '과거와 미래의 스포츠는 어떻게 달라지는가?',
    '스포츠 문화의 변천',
  ],
  [
    '공간적 관점',
    '지역별로 어떤 차이가 발생하는가?',
    '강원 산간·수도권·남부 해안 비교',
  ],
  [
    '사회적 관점',
    '기후변화로 누가 피해를 받는가?',
    '지역경제, 일자리, 건강, 스포츠 접근성',
  ],
  [
    '윤리적 관점',
    '스포츠를 즐기기 위해 환경을 훼손해도 되는가?',
    '환경보호, 미래세대, 사회적 책임',
  ],
]

const ACTIONS = [
  ['개인', '안전한 운동 시간 선택', '도보·자전거 이동'],
  ['학교', '폭염 시 체육활동 조정', '체육용품 재사용'],
  ['기업', '기후 대응형 경기시설', '재생에너지 활용'],
  ['지역사회', '계절별 스포츠 관광 다양화', '친환경 스포츠 행사'],
  ['정부', '기후 대응 스포츠 안전기준 마련', '저탄소 체육시설 지원'],
]

const SHEETS = [
  ['사라지는 계절, 변화하는 스포츠', '환경 감수성 및 관심 유발'],
  ['숫자로 알아보는 한반도 기후변화', '객관적 자료 해석'],
  ['사계절 스포츠의 변천사', '시대별 스포츠 변화 이해'],
  ['2050년 미래 스포츠 예측', '미래사회 예측 능력'],
  ['스포츠와 기후변화의 딜레마', '사회적·윤리적 사고'],
  ['내가 설계하는 친환경 스포츠', '창의적 문제해결'],
  ['14일간의 친환경 스포츠 실천', '행동변화 및 실천'],
  ['나의 변화와 사회 탐구보고서', '종합적 사고 및 자기성찰'],
]

const TOC: [string, string[]][] = [
  [
    'Ⅰ. 서론',
    ['탐구 주제 선정 동기', '탐구 목적 및 필요성', '탐구 질문 및 연구 방법'],
  ],
  [
    'Ⅱ. 이론적 배경',
    [
      '지구온난화의 개념과 발생 원인',
      '한반도 기후 및 계절의 변화',
      '자연환경과 스포츠 문화의 관계',
    ],
  ],
  [
    'Ⅲ. 계절별 스포츠 진화 과정 분석',
    [
      '봄철 스포츠의 변화',
      '여름철 스포츠의 변화',
      '가을철 스포츠의 변화',
      '겨울철 스포츠의 변화',
      '과거·현재·미래 종합 비교',
    ],
  ],
  [
    'Ⅳ. 기후변화에 따른 사회적 영향',
    [
      '스포츠 산업 및 지역경제 변화',
      '건강과 여가문화의 변화',
      '스포츠 기술 발전과 환경문제',
      '스포츠 참여 기회의 불평등',
    ],
  ],
  [
    'Ⅴ. 지속가능한 스포츠와 행동변화',
    [
      '미래 친환경 스포츠 제안',
      '개인 및 사회적 대응 방안',
      '친환경 스포츠 실천 프로젝트',
      '실천 전후 행동변화 분석',
    ],
  ],
  [
    'Ⅵ. 결론 및 제언',
    ['탐구 결과 종합', '탐구를 통해 느낀 점', '연구의 한계 및 향후 탐구 방향'],
  ],
  ['Ⅶ. 참고문헌 및 활동지 부록', []],
]

const SURVEY = [
  ['문제 인식', '지구온난화는 나의 일상생활과 밀접한 관련이 있다.', 2.8, 4.4],
  ['환경 감수성', '기후변화로 스포츠 환경이 변화하는 것이 걱정된다.', 2.6, 4.3],
  [
    '사회적 책임',
    '환경문제 해결을 위해 사회 구성원의 협력이 필요하다.',
    3.1,
    4.5,
  ],
  ['행동 의지', '스포츠 활동 중 환경보호를 실천할 의향이 있다.', 2.3, 4.2],
  [
    '자기효능감',
    '나의 작은 행동도 환경문제 해결에 도움이 될 수 있다.',
    2.4,
    3.9,
  ],
  [
    '지속 의지',
    '프로젝트가 끝난 후에도 친환경 행동을 지속할 것이다.',
    2.2,
    4.0,
  ],
] as const

const RUBRIC = [
  ['주제의식 및 문제 인식', 15, '탐구 동기 및 환경문제 이해'],
  ['자료 수집 및 분석', 20, '객관적 통계와 출처 활용'],
  ['계절별 스포츠 변화 탐구', 20, '변화 과정 및 인과관계 분석'],
  ['사회적 통합 사고', 15, '시간·공간·사회·윤리적 관점'],
  ['문제해결 및 창의성', 10, '친환경 스포츠 대안 제시'],
  ['실천 및 행동변화 성찰', 15, '실천 기록과 자기성찰'],
  ['보고서 완성도', 5, '논리성, 구성, 표현'],
] as const

const SOURCES = [
  ['기상청 기후정보포털', '기후변화 및 미래 기후 전망'],
  ['기상자료개방포털', '기온·강수량·적설량 통계'],
  ['국회도서관 국가전략정보포털', '기후변화 분석 보고서'],
  ['국가통계포털 KOSIS', '지역경제 및 사회 통계'],
  ['문화체육관광부', '스포츠 산업 및 체육활동 통계'],
  ['IPCC', '국제 기후변화 연구'],
  ['국제올림픽위원회', '스포츠와 지속가능성'],
]

const OUTPUTS = [
  ['교사용 수업지도안', '8차시 교수학습 설계'],
  ['학생용 활동지', '8종 탐구 워크북'],
  ['기후변화 분석자료', '통계·그래프·사례'],
  ['사회 탐구보고서', '서론·본론·결론'],
  ['행동변화 실천기록장', '14일 친환경 챌린지'],
  ['탐구 결과 발표자료', '핵심 결과 및 제언'],
]

const SEASON_MAX = 120

function Section({
  no,
  title,
  children,
}: {
  no: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-14">
      <h2 className="mb-5 flex items-baseline gap-3 text-xl font-bold sm:text-2xl">
        <span className="font-mono text-sm text-emerald-700">{no}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Table({
  head,
  rows,
}: {
  head: string[]
  rows: (string | number)[][]
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-stone-100 text-stone-600">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.join('|')} className="border-t border-stone-100">
              {r.map((c, i) => (
                <td
                  key={i}
                  className={
                    i === 0
                      ? 'px-4 py-2.5 font-medium'
                      : 'px-4 py-2.5 text-stone-700'
                  }
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function KymPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12 sm:py-20">
      <header>
        <p className="text-sm font-semibold text-emerald-700">
          고등학교 1학년 · 통합사회 탐구 프로젝트
        </p>
        <h1 className="mt-3 text-3xl leading-tight font-extrabold sm:text-4xl">
          The Evolution of Seasonal Sports in Response to Environmental Change on the Korean Peninsula
        </h1>
        <p className="mt-4 text-stone-600">
          부제 : 지구온난화가 스포츠 문화와 인간의 생활양식에 미치는 영향 및
          지속가능한 대응 방안
        </p>
        <dl className="mt-8 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ['교육 대상', '고등학교 1학년'],
            ['연계 교과', '통합사회'],
            ['탐구 방법', '자료 분석·비교·예측·실천'],
            ['최종 목표', '환경 인식 및 행동변화'],
          ].map(([k, v]) => (
            <div
              key={k}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <dt className="text-stone-500">{k}</dt>
              <dd className="mt-1 font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </header>

      <Section no="01" title="전체 프로젝트 로드맵">
        <ol className="grid gap-3 sm:grid-cols-2">
          {ROADMAP.map(([t, d], i) => (
            <li
              key={t}
              className="flex gap-4 rounded-xl border border-stone-200 bg-white p-4"
            >
              <span className="font-mono text-lg font-bold text-emerald-700">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-sm text-stone-600">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-stone-600">
          핵심 교육 흐름 :{' '}
          <strong>관심 → 인식 → 탐구 → 판단 → 실천 → 성찰</strong>
        </p>
      </Section>

      <Section no="02" title="단계별 수업 및 활동지 구성 (8차시 + 2주 실천)">
        <Table
          head={['단계', '차시', '주요 탐구 및 활동', '산출물']}
          rows={LESSONS}
        />
      </Section>

      <Section no="03" title="한반도 기후변화 — 계절 지속기간의 변화">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <p className="mb-4 text-sm text-stone-600">
            1912~1940년 vs 1991~2020년 (단위 : 일)
          </p>
          <div className="space-y-4">
            {SEASONS.map((s) => {
              const diff = s.now - s.past
              return (
                <div key={s.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold">{s.name}</span>
                    <span
                      className={diff > 0 ? 'text-red-600' : 'text-sky-700'}
                    >
                      {s.past}일 → {s.now}일 ({diff > 0 ? '+' : ''}
                      {diff}일)
                    </span>
                  </div>
                  <div
                    className="h-2.5 rounded bg-stone-200"
                    style={{ width: `${(s.past / SEASON_MAX) * 100}%` }}
                  />
                  <div
                    className="mt-1 h-2.5 rounded bg-emerald-600"
                    style={{ width: `${(s.now / SEASON_MAX) * 100}%` }}
                  />
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-xs text-stone-500">
            회색 = 과거(1912~1940) · 초록 = 최근(1991~2020). 출처 :
            기상청·국립기상과학원 109년 기후변화 분석 보고서 기반 탄소중립
            녹색성장 안내서(국내 6개 장기 관측지점 기준). 대한민국 관측
            자료이므로 한반도 전체로 일반화하지 않는다.
          </p>
        </div>
      </Section>

      <Section no="04" title="계절별 스포츠 진화 과정">
        <Table
          head={['계절', '대표 스포츠', '환경변화 요인', '변화 및 적응 방향']}
          rows={SPORTS}
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ['과거', '자연설 기반 스키', '자연적으로 형성된 적설 환경 활용'],
            [
              '현재',
              '인공설 활용 스키',
              '기상 조건의 한계를 보완하는 기술 활용',
            ],
            [
              '미래',
              '실내·가상 스포츠 확대',
              '기후의 영향을 줄이는 새로운 스포츠 환경',
            ],
          ].map(([w, t, d]) => (
            <div
              key={w}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <p className="text-xs font-semibold text-emerald-700">
                겨울 스포츠 · {w}
              </p>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-stone-600">
          인공설은 겨울 스포츠 유지에 도움이 되지만 물과 에너지 사용이라는
          새로운 문제를 동반한다. 위 변화 과정은 실제 자료로 검증할 탐구
          가설이며, 미래 부분은 확정된 사실이 아닌 시나리오다.
        </p>
      </Section>

      <Section no="05" title="사회적 영향 분석 — 통합적 관점">
        <Table head={['관점', '핵심 탐구 질문', '탐구 내용']} rows={VIEWS} />
        <p className="mt-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          토론 주제 : 기후변화에 적응하는 스포츠 기술은 환경문제의 해결책인가,
          또 다른 환경문제의 시작인가?
        </p>
      </Section>

      <Section no="06" title="지속가능한 스포츠 대응 방안">
        <Table
          head={['실천 주체', '기후변화 적응', '온실가스 감축']}
          rows={ACTIONS}
        />
        <p className="mt-3 text-sm text-stone-600">
          2050년 미래형 친환경 스포츠 기획서 : 스포츠 명칭, 운영 방식, 기후변화
          대응 방법, 환경보호 효과, 사회적 기대효과.
        </p>
      </Section>

      <Section no="07" title="14일간의 Green Sports Challenge">
        <Challenge />
        <p className="mt-3 text-sm text-stone-600">
          실천 여부뿐 아니라 실천 전후의 행동 빈도, 어려웠던 점, 주변 사람들의
          반응, 지속 가능성을 기록한다.
        </p>
      </Section>

      <Section no="08" title="학생용 활동지 8종 (워크북)">
        <Table
          head={['구분', '활동지 제목', '학습 목표']}
          rows={SHEETS.map(([t, g], i) => [`활동지 0${i + 1}`, t, g])}
        />
        <p className="mt-3 text-sm text-stone-600">
          공통 구조 : 생각 열기 → 자료 읽기 → 탐구하기 → 나의 생각 → 실천하기
        </p>
      </Section>

      <Section no="09" title="최종 사회 탐구보고서 목차">
        <div className="grid gap-3 sm:grid-cols-2">
          {TOC.map(([h, items]) => (
            <div
              key={h}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <p className="font-semibold">{h}</p>
              {items.length > 0 && (
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-stone-600">
                  {items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-stone-600">
          권장 분량 : 표지와 부록 제외 A4 8~12페이지
        </p>
      </Section>

      <Section no="10" title="인식 및 행동변화 측정 (사전·사후 5점 척도)">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <p className="mb-4 rounded bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            아래 수치는 실제 조사 결과가 아닌 시각화 예시(가상 데이터)입니다.
          </p>
          <div className="space-y-4">
            {SURVEY.map(([k, q, pre, post]) => (
              <div key={k}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{k}</span>
                  <span className="text-stone-500">
                    {pre} → {post}
                  </span>
                </div>
                <p className="text-xs text-stone-500">{q}</p>
                <div
                  className="mt-1 h-2 rounded bg-stone-300"
                  style={{ width: `${(pre / 5) * 100}%` }}
                />
                <div
                  className="mt-1 h-2 rounded bg-emerald-600"
                  style={{ width: `${(post / 5) * 100}%` }}
                />
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-sm text-stone-600">
          설문만으로는 실제 행동변화를 증명하기 어려우므로 14일 실천 기록과 행동
          빈도를 함께 분석하고, 가능하면 종료 4주 후 추가 조사한다.
        </p>
      </Section>

      <Section no="11" title="수행평가 기준 (100점)">
        <Table
          head={['평가 항목', '배점', '평가 내용']}
          rows={RUBRIC.map(([a, b, c]) => [a, `${b}점`, c])}
        />
      </Section>

      <Section no="12" title="탐구보고서 활용 자료">
        <Table head={['기관', '주요 활용 자료']} rows={SOURCES} />
        <p className="mt-3 text-sm text-stone-600">
          기상청 「우리나라 113년 기후변화 분석 보고서(1912~2024년)」(2025-12-30
          발간)를 주요 정량 분석 자료로 활용 권장.
        </p>
      </Section>

      <Section no="13" title="최종 프로젝트 산출물">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {OUTPUTS.map(([t, d]) => (
            <div
              key={t}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <p className="font-semibold">{t}</p>
              <p className="text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </Section>

      <blockquote className="mt-14 rounded-2xl bg-emerald-800 p-6 text-emerald-50 sm:p-8">
        <p className="text-lg leading-relaxed font-semibold">
          기후가 변하면 계절이 변하고, 계절이 변하면 스포츠가 변하며, 스포츠가
          변하면 우리의 생활과 사회도 변한다. 지속가능한 스포츠의 미래를 위해
          이제는 우리의 행동이 변해야 한다.
        </p>
        <p className="mt-3 text-sm text-emerald-200">
          환경 감수성 향상 · 사회문제 인식 · 행동변화 · 생태시민 역량 함양
        </p>
      </blockquote>
    </main>
  )
}

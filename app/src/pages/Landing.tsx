import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { NoteMini } from '../components/NoteStatic'
import { NAME, TAGLINE } from '../model/brand'
import { sampleData } from '../model/sample'

const STEPS: [title: string, text: string, color: string][] = [
  ['섹터를 고른다', '컨텐츠, 개발, 창업, 예술처럼 분야별로 아이디어를 모아요. 섹터는 직접 만들 수도 있어요.', 'y'],
  ['질문에 답하며 채운다', '"누가 쓰나?", "가장 먼저 만들 것은?" 같은 질문이 미리 놓여 있어서, 답을 적다 보면 아이디어가 구체적이 돼요.', 'p'],
  ['블록을 잇고 손으로 적는다', '메모, 계산, 표, 그래프, 사진을 자유롭게 놓고 화살표로 이어요. 펜으로 그 위에 바로 써도 돼요.', 'g'],
]

/** The first screen: what this is, what a finished note looks like, and one button to start. */
export function Landing() {
  const { sectors, ideas } = sampleData()
  const sec = (k: string) => sectors.find((s) => s.k === k)!
  const main = ideas[0]
  const more = [ideas[2], ideas[3], ideas[4]]
  return (
    <div className="land">
      <header>
        <h1>
          {NAME}
          <svg viewBox="0 0 360 14" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 8c20-8 40 8 60 0s40-8 60 0 40 8 60 0 40-8 60 0 40 8 60 0 30-6 56-2" fill="none" stroke="#3d7bff" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </h1>
        <p className="tag">{TAGLINE}</p>
        <p className="lead">떠오른 아이디어를 섹터별로 모으고, 질문에 답하며 구체화하고, 노트 한 장으로 한눈에 봐요.</p>
        <div className="cta">
          <Link className="btn go" to="/app">바로 시작하기</Link>
          <small>가입 없이 바로 써요. 로그인하지 않으면 노트는 이 기기에만 저장되고, 로그인하면 다른 기기에서도 이어져요.</small>
        </div>
      </header>

      <Link className="shot" to={`/app/${main.s}/${main.id}`} aria-label={`예시 노트 열기: ${main.t}`}>
        <NoteMini idea={main} sector={sec(main.s)} maxHeight={640} />
      </Link>

      <h2>이렇게 써요</h2>
      <ol className="steps">
        {STEPS.map(([t, d, c]) => (
          <li key={t} style={{ ['--hl' as string]: `var(--${c})` } as CSSProperties}>
            <b>{t}</b>
            <p>{d}</p>
          </li>
        ))}
      </ol>

      <h2>예시 노트</h2>
      <div className="examples">
        {more.map((i) => (
          <Link key={i.id} className="card" to={`/app/${i.s}/${i.id}`}>
            <NoteMini idea={i} sector={sec(i.s)} maxHeight={220} />
            <b>{sec(i.s).name} · {i.t}</b>
          </Link>
        ))}
      </div>

      <footer>
        <Link to="/app">바로 시작하기</Link>
        <Link to="/privacy">개인정보처리방침</Link>
        <Link to="/terms">이용약관</Link>
      </footer>
    </div>
  )
}

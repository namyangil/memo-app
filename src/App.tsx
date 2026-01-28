import './App.css'

import { useEffect, useMemo, useRef, useState } from 'react'

type Memo = {
  id: string
  content: string
  createdAt: number
  updatedAt: number
}

const STORAGE_KEY = 'memo-app.v1.memos'

function loadMemos(): Memo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((m): m is Memo => {
        if (!m || typeof m !== 'object') return false
        const anyM = m as Record<string, unknown>
        return (
          typeof anyM.id === 'string' &&
          typeof anyM.content === 'string' &&
          typeof anyM.createdAt === 'number' &&
          typeof anyM.updatedAt === 'number'
        )
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

function saveMemos(memos: Memo[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(memos))
}

function App() {
  const [memos, setMemos] = useState<Memo[]>(() => loadMemos())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')

  const textareaRefs = useRef(new Map<string, HTMLTextAreaElement>())

  useEffect(() => {
    saveMemos(memos)
  }, [memos])

  useEffect(() => {
    if (!editingId) return
    const el = textareaRefs.current.get(editingId)
    if (!el) return
    // 포커스 + 커서를 맨 끝으로
    el.focus()
    const len = el.value.length
    el.setSelectionRange(len, len)
  }, [editingId])

  const filteredMemos = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return memos
    return memos.filter((m) => m.content.toLowerCase().includes(q))
  }, [memos, query])

  const ensureDraft = (id: string, content: string) => {
    setDrafts((prev) => (prev[id] === undefined ? { ...prev, [id]: content } : prev))
  }

  const enterEditMode = (id: string) => {
    const memo = memos.find((m) => m.id === id)
    if (!memo) return
    ensureDraft(id, memo.content)
    setEditingId(id)
  }

  const handleNewMemo = () => {
    const now = Date.now()
    const id = crypto.randomUUID()
    const newMemo: Memo = { id, content: '', createdAt: now, updatedAt: now }
    setMemos((prev) => [newMemo, ...prev])
    setDrafts((prev) => ({ ...prev, [id]: '' }))
    setEditingId(id) // 생성 직후 바로 수정 가능 상태
  }

  const handleSave = (id: string) => {
    const nextContent = drafts[id] ?? ''
    const now = Date.now()
    setMemos((prev) =>
      prev
        .map((m) => (m.id === id ? { ...m, content: nextContent, updatedAt: now } : m))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    )
    setEditingId(null)
  }

  const handleDelete = (id: string) => {
    setMemos((prev) => prev.filter((m) => m.id !== id))
    setDrafts((prev) => {
      const copy = { ...prev }
      delete copy[id]
      return copy
    })
    setEditingId((prev) => (prev === id ? null : prev))
  }

  const formatDate = (ms: number) =>
    new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms))

  return (
    <div className="app">
      <header className="header">
        <div className="titleBlock">
          <h1 className="title">메모</h1>
          <p className="subtitle">새 메모 생성 · 수정/저장 · 삭제 · 검색</p>
        </div>

        <div className="actions">
          <div className="search">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="메모 검색…"
              aria-label="메모 검색"
            />
            {query.trim() ? (
              <button className="ghost" onClick={() => setQuery('')} type="button">
                지우기
              </button>
            ) : null}
          </div>

          <button className="primary" onClick={handleNewMemo} type="button">
            새 메모
          </button>
        </div>
      </header>

      <main className="main">
        <div className="metaRow">
          <span className="meta">
            전체 {memos.length}개 · 표시 {filteredMemos.length}개
          </span>
        </div>

        {filteredMemos.length === 0 ? (
          <div className="empty">
            <p className="emptyTitle">표시할 메모가 없어요.</p>
            <p className="emptyDesc">
              {query.trim()
                ? '검색어를 지우거나 다른 단어로 검색해보세요.'
                : '오른쪽 위의 “새 메모”로 메모를 만들어보세요.'}
            </p>
          </div>
        ) : (
          <ul className="grid" aria-label="메모 목록">
            {filteredMemos.map((memo) => {
              const isEditing = editingId === memo.id
              const draft = drafts[memo.id] ?? memo.content
              return (
                <li className="card" key={memo.id}>
                  <div className="cardTop">
                    <div className="dates">
                      <span className="date">수정 {formatDate(memo.updatedAt)}</span>
                      <span className="dateSub">생성 {formatDate(memo.createdAt)}</span>
                    </div>

                    <div className="cardButtons">
                      {!isEditing ? (
                        <button onClick={() => enterEditMode(memo.id)} type="button">
                          수정
                        </button>
                      ) : (
                        <button
                          className="primary"
                          onClick={() => handleSave(memo.id)}
                          type="button"
                        >
                          저장
                        </button>
                      )}
                      <button className="danger" onClick={() => handleDelete(memo.id)} type="button">
                        삭제
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <textarea
                      ref={(el) => {
                        if (!el) {
                          textareaRefs.current.delete(memo.id)
                          return
                        }
                        textareaRefs.current.set(memo.id, el)
                      }}
                      className="textarea"
                      value={draft}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [memo.id]: e.target.value }))
                      }
                      placeholder="메모를 입력하세요…"
                      rows={7}
                    />
                  ) : (
                    <pre className="content" aria-label="메모 내용">
                      {memo.content.trim() ? memo.content : '내용 없음'}
                    </pre>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </div>
  )
}

export default App

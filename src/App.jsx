import { useState, useRef, useEffect } from 'react'
import './App.css'

const EXAMPLES = [
  'A lonely lighthouse keeper and a storm that brings strangers',
  'A kid who cheats at a science fair and has to face the truth',
  'Two rival bakers forced to share one oven before a festival',
]

const AGE_PRESETS = [
  { label: '6', value: 6 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
  { label: '22', value: 22 },
  { label: '35', value: 35 },
]

function App() {
  const [topic, setTopic] = useState('')
  const [age, setAge] = useState('12')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [activeScene, setActiveScene] = useState(0)
  const [view, setView] = useState('story')
  const resultsRef = useRef(null)

  const ageNum = Number.parseInt(age, 10)
  const ageValid = Number.isFinite(ageNum) && ageNum >= 4 && ageNum <= 100

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [result])

  async function generate(e) {
    e?.preventDefault()
    const trimmed = topic.trim()
    if (!trimmed || loading || !ageValid) return

    setLoading(true)
    setError('')
    setResult(null)
    setActiveScene(0)
    setView('story')

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: trimmed, age: ageNum }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Generation failed')
      setResult(data)
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page">
      <div className="grain" aria-hidden="true" />
      <div className="glow" aria-hidden="true" />

      <header className="hero">
        <p className="brand">Roch</p>
        <h1 className="headline">
          Give a topic.
          <br />
          <em>Get a story that teaches.</em>
        </h1>
        <p className="lede">
          Add the reader&apos;s age so the story is written for them — tone,
          vocabulary, and lesson shift with the person, not a generic template.
        </p>

        <form className="prompt-form" onSubmit={generate}>
          <div className="age-row">
            <label className="age-label" htmlFor="age">
              Reader age
            </label>
            <div className="age-controls">
              <input
                id="age"
                className="age-input"
                type="number"
                min={4}
                max={100}
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                disabled={loading}
                required
              />
              <div className="age-presets" role="group" aria-label="Age presets">
                {AGE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={
                      ageNum === preset.value ? 'age-preset active' : 'age-preset'
                    }
                    onClick={() => setAge(String(preset.value))}
                    disabled={loading}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {!ageValid && age !== '' && (
              <p className="age-hint">Enter an age from 4 to 100.</p>
            )}
          </div>

          <label className="sr-only" htmlFor="topic">
            Story topic
          </label>
          <textarea
            id="topic"
            className="prompt-input"
            rows={3}
            placeholder="Describe a theme, character, or situation…"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={loading}
            maxLength={500}
          />
          <div className="prompt-actions">
            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !topic.trim() || !ageValid}
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="spinner" />
                  Writing…
                </span>
              ) : (
                'Create storyline'
              )}
            </button>
            <span className="hint">
              Personalized for age {ageValid ? ageNum : '—'}
            </span>
          </div>
        </form>

        <div className="examples">
          <span className="examples-label">Try</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip"
              onClick={() => setTopic(ex)}
              disabled={loading}
            >
              {ex}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <div className="banner error" role="alert">
          {error}
        </div>
      )}

      {loading && (
        <section className="loading-panel" aria-live="polite">
          <div className="loading-pulse" />
          <p>Shaping a story for age {ageNum}…</p>
        </section>
      )}

      {result && (
        <section className="results" ref={resultsRef}>
          <div className="results-head">
            <div>
              <p className="eyebrow">
                Storyline
                {result.age != null && (
                  <span className="age-tag">
                    {' '}
                    · age {result.age}
                    {result.ageBand ? ` · ${result.ageBand}` : ''}
                  </span>
                )}
              </p>
              <h2 className="story-title">{result.title}</h2>
              {result.synopsis && (
                <p className="synopsis">{result.synopsis}</p>
              )}
            </div>
            <aside className="lesson-card">
              <p className="lesson-label">Lesson</p>
              <p className="lesson-text">{result.lesson}</p>
            </aside>
          </div>

          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'story'}
              className={view === 'story' ? 'tab active' : 'tab'}
              onClick={() => setView('story')}
            >
              Full story
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'scenes'}
              className={view === 'scenes' ? 'tab active' : 'tab'}
              onClick={() => setView('scenes')}
            >
              Scene breakdown
            </button>
          </div>

          {view === 'story' && (
            <article className="story-prose fade-in">
              {result.story.split(/\n+/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </article>
          )}

          {view === 'scenes' && (
            <div className="scenes fade-in">
              <nav className="scene-nav" aria-label="Scenes">
                {result.scenes.map((scene, i) => (
                  <button
                    key={scene.number}
                    type="button"
                    className={
                      i === activeScene ? 'scene-dot active' : 'scene-dot'
                    }
                    onClick={() => setActiveScene(i)}
                    aria-label={`Scene ${scene.number}: ${scene.title}`}
                  >
                    <span className="scene-num">
                      {String(scene.number).padStart(2, '0')}
                    </span>
                    <span className="scene-nav-title">{scene.title}</span>
                  </button>
                ))}
              </nav>

              {result.scenes[activeScene] && (
                <div className="scene-detail" key={activeScene}>
                  <header className="scene-header">
                    <span className="scene-badge">
                      Scene {result.scenes[activeScene].number}
                    </span>
                    <h3>{result.scenes[activeScene].title}</h3>
                  </header>
                  <dl className="scene-meta">
                    <div>
                      <dt>Setting</dt>
                      <dd>{result.scenes[activeScene].setting}</dd>
                    </div>
                    <div>
                      <dt>Action</dt>
                      <dd>{result.scenes[activeScene].action}</dd>
                    </div>
                    {result.scenes[activeScene].dialogue && (
                      <div>
                        <dt>Dialogue</dt>
                        <dd className="dialogue">
                          {result.scenes[activeScene].dialogue}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt>Emotion</dt>
                      <dd>{result.scenes[activeScene].emotion}</dd>
                    </div>
                    <div>
                      <dt>Visual</dt>
                      <dd>{result.scenes[activeScene].visual}</dd>
                    </div>
                  </dl>
                  <div className="scene-pager">
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={activeScene === 0}
                      onClick={() => setActiveScene((n) => n - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={activeScene >= result.scenes.length - 1}
                      onClick={() => setActiveScene((n) => n + 1)}
                    >
                      Next scene
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <footer className="footer">
        <span>Roch</span>
        <span>Stories that hold together</span>
      </footer>
    </div>
  )
}

export default App

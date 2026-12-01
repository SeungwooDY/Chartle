import { useEffect, useState, type FormEvent } from 'react'
import { Chart } from './Chart'
import { formatDate } from './format'
import { byId, companies, findCompany, optionLabel } from './companies'
import { scoreGuess, type Feedback } from './scoring'
import type { Puzzle } from './types'

// Game tuning lives here so it's easy to experiment with.
const MAX_GUESSES = 6
const SIMILARITY_UNLOCKS_AFTER = 3 // chart overlay + similarity % appear after this many guesses

type Load = { state: 'loading' } | { state: 'missing'; date: string } | { state: 'ready'; puzzle: Puzzle }

export default function App() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    const date = new URLSearchParams(location.search).get('date') ?? localDate()
    fetch(`/puzzles/${date}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((puzzle: Puzzle) => setLoad({ state: 'ready', puzzle }))
      .catch(() => setLoad({ state: 'missing', date }))
  }, [])

  return (
    <main>
      <header>
        <h1>Stocking</h1>
        <p className="subtitle">Name the S&amp;P 500 stock behind the chart.</p>
      </header>
      {load.state === 'loading' && <p>Loading…</p>}
      {load.state === 'missing' && <p>No puzzle for {load.date} yet. Check back tomorrow.</p>}
      {load.state === 'ready' && <Game puzzle={load.puzzle} />}
    </main>
  )
}

function Game({ puzzle }: { puzzle: Puzzle }) {
  const [guesses, setGuesses] = useState<Feedback[]>([])
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null) // company id overlaid on the chart
  const [industryHintUsed, setIndustryHintUsed] = useState(false) // optional hint; recorded for the share grid

  const won = guesses.some((g) => g.correct)
  const over = won || guesses.length >= MAX_GUESSES
  const unlocked = guesses.length >= SIMILARITY_UNLOCKS_AFTER || over
  const answer = byId.get(puzzle.answer)!
  const mysteryValues = puzzle.candidates[puzzle.answer].series!

  // Overlay the clicked guess, else the most recent guess that has data.
  const overlayId = selected ?? [...guesses].reverse().find((g) => g.similarity !== null && !g.correct)?.company.id
  const overlaySeries = overlayId ? puzzle.candidates[overlayId]?.series : null
  const overlay =
    unlocked && overlayId && overlaySeries ? { label: byId.get(overlayId)!.symbol, values: overlaySeries } : undefined

  function submit(e: FormEvent) {
    e.preventDefault()
    const company = findCompany(input)
    if (!company) return setError(`"${input}" isn't an S&P 500 ticker.`)
    if (guesses.some((g) => g.company.id === company.id)) return setError(`You already guessed ${company.symbol}.`)
    setGuesses([...guesses, scoreGuess(puzzle, company)])
    setSelected(null)
    setInput('')
    setError(null)
  }

  return (
    <>
      <section className="window">
        <span className="badge">{puzzle.window.length}</span>
        {formatDate(puzzle.window.start)} → {formatDate(puzzle.window.end)}
      </section>

      <section className="hints">
        {industryHintUsed || over ? (
          <span className="hint-revealed">
            💡 Industry: <b>{answer.subIndustry}</b>
          </span>
        ) : (
          <button type="button" className="hint-button" onClick={() => setIndustryHintUsed(true)}>
            💡 Show industry
          </button>
        )}
      </section>

      <Chart dates={puzzle.dates} mystery={{ label: over ? answer.symbol : 'Mystery', values: mysteryValues }} overlay={overlay} />

      {!over && (
        <form onSubmit={submit} className="guess-form">
          <input
            list="tickers"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a ticker or company…"
            autoFocus
            aria-label="Your guess"
          />
          <datalist id="tickers">
            {companies.map((c) => (
              <option key={c.id} value={optionLabel(c)} />
            ))}
          </datalist>
          <button type="submit" disabled={!input.trim()}>
            Guess {guesses.length + 1}/{MAX_GUESSES}
          </button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!over && !unlocked && guesses.length > 0 && (
        <p className="hint-note">
          Chart overlay and similarity unlock after {SIMILARITY_UNLOCKS_AFTER - guesses.length} more{' '}
          {SIMILARITY_UNLOCKS_AFTER - guesses.length === 1 ? 'guess' : 'guesses'}.
        </p>
      )}

      {guesses.length > 0 && (
        <table className="guesses">
          <thead>
            <tr>
              <th>Guess</th>
              <th>Industry</th>
              <th>Similarity</th>
              <th>Link</th>
            </tr>
          </thead>
          <tbody>
            {guesses.map((g) => (
              <tr
                key={g.company.id}
                className={g.company.id === overlayId && unlocked ? 'selected' : undefined}
                onClick={() => unlocked && g.similarity !== null && setSelected(g.company.id)}
              >
                <td>
                  <b>{g.company.symbol}</b> <span className="muted">{g.company.name}</span>
                </td>
                <td>{g.correct ? '✅ Correct' : industryLabel(g)}</td>
                <td>{g.correct ? '—' : !unlocked ? '🔒' : g.similarity === null ? 'No data for these dates' : `${g.similarity}%`}</td>
                <td>{g.relationship ? relationshipLabel(g.relationship) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {over && (
        <section className="reveal">
          <h2>{won ? `Got it in ${guesses.length}!` : 'Out of guesses'}</h2>
          <p>
            The answer was <b>{answer.symbol}</b>, {answer.name} ({answer.subIndustry}).
          </p>
          {puzzle.reveal && <p>{puzzle.reveal}</p>}
        </section>
      )}
    </>
  )
}

// Always name the guess's own industry, so a miss still teaches something.
function industryLabel(g: Feedback): string {
  return `${g.sameIndustry ? '🟩' : '⬜'} ${g.company.subIndustry}`
}

function relationshipLabel(r: NonNullable<Feedback['relationship']>): string {
  return { competitor: 'Competitor', supplier: 'Supplies it', customer: 'Buys from it' }[r]
}

/** Today's date in the player's own timezone, as YYYY-MM-DD. */
function localDate(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

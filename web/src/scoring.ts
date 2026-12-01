// Turns one guess into feedback. Pure function on purpose: for a public launch
// this moves into a serverless endpoint unchanged, and the puzzle file stops
// shipping the answer.
import { byId, relationship, type Relationship } from './companies'
import type { Company, Puzzle } from './types'

export interface Feedback {
  company: Company
  correct: boolean
  // Industry = GICS sub-industry (e.g. "Semiconductors"). The broader GICS
  // sector ("Information Technology") is deliberately not used as a hint.
  sameIndustry: boolean
  similarity: number | null // correlation as a whole percent; null = no data for this window
  relationship: Relationship
}

export function scoreGuess(puzzle: Puzzle, guess: Company): Feedback {
  const answer = byId.get(puzzle.answer)
  if (!answer) throw new Error(`Puzzle answer ${puzzle.answer} is not in the universe`)
  const corr = puzzle.candidates[guess.id]?.corr ?? null
  return {
    company: guess,
    correct: guess.id === answer.id,
    sameIndustry: guess.subIndustry === answer.subIndustry,
    similarity: corr === null ? null : Math.round(corr * 100),
    relationship: guess.id === answer.id ? null : relationship(guess, answer),
  }
}

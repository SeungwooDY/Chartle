// Shapes of the data the game reads. Puzzle mirrors docs/puzzle-format.md;
// Company mirrors one entry of pipeline/data/universe.json.

export type CompanyId = string // SEC CIK, e.g. "0001045810"

export interface Company {
  id: CompanyId
  name: string
  symbol: string
  aliases: string[]
  sector: string
  subIndustry: string
  hq: string | null
  founded: string | null
  dateAdded: string | null
}

export interface Candidate {
  corr: number | null // daily-return correlation with the answer; null = no data
  series: number[] | null // % change from first plotted day, aligned to Puzzle.dates
}

export interface Puzzle {
  schemaVersion: 1
  date: string
  number: number
  window: { start: string; end: string; length: 'month' | 'quarter' | 'year' }
  dates: string[]
  answer: CompanyId
  candidates: Record<CompanyId, Candidate>
  reveal: string | null
}

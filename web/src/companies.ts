// Company data comes straight from the pipeline's committed files, bundled at
// build time, so there is one source of truth for names, sectors and aliases.
import universeJson from '../../pipeline/data/universe.json'
import relationshipsJson from '../../pipeline/data/relationships.json'
import type { Company, CompanyId } from './types'

export const companies: Company[] = universeJson

export const byId = new Map<CompanyId, Company>(companies.map((c) => [c.id, c]))

// Every ticker a player might type (current symbol + aliases) -> company.
const byTicker = new Map<string, Company>()
for (const c of companies) {
  for (const t of [c.symbol, ...c.aliases]) byTicker.set(t.toUpperCase(), c)
}

/** Resolve what the player typed: "nvda", "FB", or an autocomplete label "NVDA — NVIDIA". */
export function findCompany(input: string): Company | undefined {
  const ticker = input.split('—')[0].trim().toUpperCase()
  return byTicker.get(ticker)
}

export function optionLabel(c: Company): string {
  return `${c.symbol} — ${c.name}`
}

// Relationship lookups, symmetric for competitors, directional for suppliers.
const competitorSets: string[][] = relationshipsJson.competitors
const supplierPairs: string[][] = relationshipsJson.suppliers

export type Relationship = 'competitor' | 'supplier' | 'customer' | null

/** How `guess` relates to `answer`, from the answer's point of view. */
export function relationship(guess: Company, answer: Company): Relationship {
  const g = guess.symbol
  const a = answer.symbol
  if (competitorSets.some((group) => group.includes(g) && group.includes(a))) return 'competitor'
  if (supplierPairs.some(([sup, cust]) => sup === g && cust === a)) return 'supplier'
  if (supplierPairs.some(([sup, cust]) => sup === a && cust === g)) return 'customer'
  return null
}

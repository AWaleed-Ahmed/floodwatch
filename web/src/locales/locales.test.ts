import { describe, expect, it } from 'vitest'
import en from './en.json'
import ur from './ur.json'

type Tree = { [key: string]: unknown }

/** Every leaf of a translation file, keyed by its dotted path (array items get their index). */
function leaves(tree: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>()
  if (tree !== null && typeof tree === 'object') {
    for (const [key, value] of Object.entries(tree as Tree)) {
      for (const [path, leaf] of leaves(value, prefix ? `${prefix}.${key}` : key)) out.set(path, leaf)
    }
  } else {
    out.set(prefix, tree)
  }
  return out
}

const placeholders = (text: unknown) => [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort()

describe('translation files', () => {
  const english = leaves(en)
  const urdu = leaves(ur)

  it('has an Urdu text for every English key', () => {
    expect([...english.keys()].filter((key) => !urdu.has(key))).toEqual([])
  })

  it('has no Urdu key that English lacks', () => {
    expect([...urdu.keys()].filter((key) => !english.has(key))).toEqual([])
  })

  it('has no empty texts', () => {
    const empty = [...english, ...urdu].filter(([, value]) => typeof value === 'string' && value.trim() === '')
    expect(empty.map(([key]) => key)).toEqual([])
  })

  it('keeps the same <tags> in both languages', () => {
    const tags = (text: unknown) => [...String(text).matchAll(/<(\w+)>/g)].map((m) => m[1]).sort().join()
    expect([...english.keys()].filter((key) => tags(english.get(key)) !== tags(urdu.get(key)))).toEqual([])
  })

  it('keeps the same {{placeholders}} in both languages', () => {
    const mismatched = [...english.keys()].filter((key) => placeholders(english.get(key)).join() !== placeholders(urdu.get(key)).join())
    expect(mismatched).toEqual([])
  })
})

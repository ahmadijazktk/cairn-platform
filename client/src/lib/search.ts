/** Lowercases and strips accents so "resume" also finds "résumé". */
function normalise(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** True when every word of the query appears somewhere in the given fields. */
export function matchesQuery(fields: string[], query: string) {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = normalise(fields.join(' '))
  return words.every((word) => haystack.includes(word))
}

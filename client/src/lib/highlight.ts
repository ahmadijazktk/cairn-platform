/**
 * A small, dependency-free syntax highlighter for the languages learners meet
 * in CAIRN. It only splits text into tokens (comments, strings, numbers,
 * keywords); React renders them as text, so nothing is ever parsed as HTML.
 */

export type TokenKind = 'comment' | 'string' | 'number' | 'keyword' | 'literal' | 'plain'
/** Tailwind classes for each token kind, shared by every code view. */
export const tokenClass: Record<TokenKind, string> = {
  comment: 'text-ink-muted italic',
  string: 'text-success',
  number: 'text-accent-ink',
  keyword: 'text-lavender-ink font-medium',
  literal: 'text-accent-ink',
  plain: '',
}

export interface Token {
  kind: TokenKind
  text: string
}

const common = 'if else for while do return break continue switch case default try catch finally throw new class extends import export from as in of'
const keywordSets: Record<string, string> = {
  js: `${common} const let var function async await yield typeof instanceof this super delete void static get set interface type enum implements public private protected readonly abstract namespace declare keyof`,
  py: `${common} def lambda pass with yield global nonlocal assert raise except elif not and or is del async await self print`,
  java: `${common} public private protected static final void int long double float boolean char byte short abstract interface implements package this super synchronized throws enum record var`,
  c: `${common} int long double float char void unsigned signed struct union typedef sizeof static const auto namespace using template typename public private protected virtual override bool std include define`,
  go: `${common} func package var const type struct interface map chan go defer select range fallthrough goto`,
  rust: `${common} fn let mut pub impl trait struct enum match use mod crate self Self ref move loop where dyn unsafe`,
  sql: 'select from where join inner left right outer full on group by order having limit offset insert into values update set delete create table alter drop index primary key foreign references not null and or as distinct union all case when then else end count sum avg min max',
  sh: 'if then else elif fi for while do done case esac function in export echo return local sudo cd ls mkdir rm cp mv cat grep chmod git npm npx pip',
  css: 'important media import from to',
}
const aliases: Record<string, string> = {
  javascript: 'js', jsx: 'js', ts: 'js', tsx: 'js', typescript: 'js', json: 'js', node: 'js',
  python: 'py', py3: 'py',
  kotlin: 'java', kt: 'java', 'c#': 'java', cs: 'java', csharp: 'java', swift: 'java', dart: 'java', php: 'java',
  cpp: 'c', 'c++': 'c', h: 'c',
  golang: 'go', rs: 'rust', postgres: 'sql', mysql: 'sql', postgresql: 'sql',
  bash: 'sh', shell: 'sh', zsh: 'sh', powershell: 'sh', console: 'sh', scss: 'css',
  yaml: 'sh', yml: 'sh', toml: 'sh', dockerfile: 'sh',
}
const literals = new Set(['true', 'false', 'null', 'undefined', 'None', 'True', 'False', 'nil', 'NULL', 'NaN'])

const hashComment = new Set(['py', 'sh'])
const cache = new Map<string, Set<string>>()
function keywordsFor(lang: string) {
  const key = keywordSets[lang] ? lang : 'js'
  let set = cache.get(key)
  if (!set) {
    set = new Set(keywordSets[key]!.split(' '))
    cache.set(key, set)
  }
  return set
}

export function normaliseLanguage(language: string) {
  const l = language.trim().toLowerCase()
  return aliases[l] ?? (keywordSets[l] ? l : null)
}

export function highlight(source: string, language: string): Token[] {
  const lang = normaliseLanguage(language)
  if (!lang || source.length > 20_000) return [{ kind: 'plain', text: source }]
  const keywords = keywordsFor(lang)
  const comment = lang === 'sql' ? '--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/' : hashComment.has(lang) ? '#[^\\n]*' : lang === 'css' ? '\\/\\*[\\s\\S]*?\\*\\/' : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/'
  const strings = lang === 'py' ? '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'' : '`(?:\\\\.|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\''
  const pattern = new RegExp(`(${comment})|(${strings})|(\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?\\b)|([A-Za-z_$][\\w$]*)`, 'g')
  const caseInsensitive = lang === 'sql'
  const tokens: Token[] = []
  let last = 0
  for (const m of source.matchAll(pattern)) {
    const index = m.index
    if (index > last) tokens.push({ kind: 'plain', text: source.slice(last, index) })
    const [text, c, s, n, word] = m
    let kind: TokenKind = 'plain'
    if (c) kind = 'comment'
    else if (s) kind = 'string'
    else if (n) kind = 'number'
    else if (word) kind = literals.has(word) ? 'literal' : keywords.has(caseInsensitive ? word.toLowerCase() : word) ? 'keyword' : 'plain'
    const prev = tokens[tokens.length - 1]
    if (kind === 'plain' && prev?.kind === 'plain') prev.text += text
    else tokens.push({ kind, text })
    last = index + text.length
  }
  if (last < source.length) tokens.push({ kind: 'plain', text: source.slice(last) })
  return tokens
}

import type { Types } from 'mongoose'
import { AppError } from '../../lib/errors.js'
import { aiLimits } from '../ai/config.js'
import { extractJsonObject, runAI } from '../ai/aiClient.js'
import { codeRunnerConfigured, runnableLanguage, runProgram, runTests, sameOutput } from './codeRunner.js'
import {
  autoMarked,
  type Difficulty,
  difficulties,
  type ExerciseFamily,
  exerciseFamilies,
  type ExerciseType,
  exerciseTypes,
  type focuses,
} from './practice.models.js'

export interface GenerationTopic {
  label: string
  /** e.g. the roadmap stage or course it came from. */
  where: string | null
}

export interface GenerationRequest {
  careerTitle: string | null
  experience: string | null
  topics: GenerationTopic[]
  notes: string
  count: number
  difficulty: Difficulty
  families: ExerciseFamily[]
  focus: (typeof focuses)[number]
}

/** A validated exercise, ready to store. */
export interface ValidExercise {
  key: string
  type: ExerciseType
  title: string
  prompt: string
  instructions: string
  language: string | null
  starterCode: string | null
  options: Array<{ key: string; text: string }>
  answer: string[]
  criteria: string[]
  tests: Array<{ call: string; expected: string }>
  hints: string[]
  explanation: string
  solution: string
  topics: string[]
  difficulty: Difficulty
  minutes: number
  keyCheck: 'independent' | 'executed' | 'unchecked' | 'none'
}

const focusText: Record<GenerationRequest['focus'], string> = {
  understanding: 'checking real understanding of the concepts',
  application: 'applying the concepts in practical, realistic tasks',
  debugging: 'finding and fixing mistakes',
  'problem-solving': 'solving problems that need several steps of reasoning',
  interview: 'technical interview preparation',
}

const typeGuide: Record<ExerciseType, string> = {
  'single-choice': '3-5 options, exactly one correct; "answer" holds its option key.',
  'multi-choice': '4-6 options, two or more correct (not all); "answer" holds every correct key.',
  'true-false': 'a statement; options [{"key":"true","text":"True"},{"key":"false","text":"False"}]; "answer" is ["true"] or ["false"].',
  'short-answer': 'a question answered in a word or a sentence; "answer" lists accepted answers; "criteria" says what must be present.',
  explain: 'the learner explains a concept in their own words; "criteria" lists the points a good explanation covers; "solution" is a model answer.',
  code: 'the learner writes code; "starterCode" may give a function signature; "solution" is a correct reference; "criteria" lists requirements; "tests" give calls of the function with expected JSON results when the language is javascript or python.',
  'complete-code': '"starterCode" contains code with gaps marked ___ for the learner to fill; "solution" is the completed code.',
  'predict-output': '"starterCode" is a short, deterministic program (no randomness, time or input); the learner predicts what it prints; "answer" is exactly the printed output.',
  debug: '"starterCode" is code with a real bug; the learner finds, explains and fixes it; "solution" is the fixed code; "criteria" names the bug and the fix.',
  scenario: 'a realistic work situation to handle or design; "criteria" lists what a good answer addresses; "solution" is a model answer.',
  interview: 'a technical interview question; "criteria" lists what interviewers look for; "solution" is a strong model answer.',
  'mini-challenge': 'a small task combining several of the topics; "criteria" lists requirements; "solution" is a reference answer.',
}

const SYSTEM = `You write practice exercises for CAIRN, a platform where people learn a technology career.

Rules:
- Every exercise must practise the learner's listed topics, at the requested difficulty, for their career.
- Use only the exercise types allowed for this request. Mix them sensibly.
- Write code only when it fits the career and the topics. For design, testing or security topics, prefer scenarios, critiques and conceptual questions over programming.
- Security exercises use safe, fictional examples and are defensive: identify and fix weaknesses, never attack real systems.
- Each exercise is original, self-contained and unambiguous, with exactly the answer you give being correct.
- Prompts may use Markdown. Put code in "starterCode", not in the prompt, unless it is a tiny inline snippet.
- "hints" are three progressive hints: 1) a small clue, 2) the relevant concept, 3) guidance towards the solution. Never the full answer.
- "explanation" teaches why the answer is right. "topics" uses the learner's topic names.
- "language" is the programming language of any code (e.g. javascript, python, sql, dart), or "" when there is none.
- Use "" or [] for fields that do not apply. "minutes" is a realistic estimate.
- Reply with JSON only, matching the schema.`

export function schemaFor(types: ExerciseType[], count: number) {
  const str = { type: 'string' }
  const list = { type: 'array', items: str }
  return {
    type: 'object',
    properties: {
      title: str,
      // No minItems/maxItems: Gemini rejects array-length limits on a schema this
      // size ("too many states"). The count is in the prompt, and checked here.
      exercises: {
        type: 'array',
        description: `exactly ${count} exercises`,
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: types },
            title: str,
            prompt: str,
            instructions: str,
            language: str,
            starterCode: str,
            options: { type: 'array', items: { type: 'object', properties: { key: str, text: str }, required: ['key', 'text'] } },
            answer: list,
            criteria: list,
            tests: { type: 'array', items: { type: 'object', properties: { call: str, expected: str }, required: ['call', 'expected'] } },
            hints: { type: 'array', description: 'exactly 3 progressive hints', items: str },
            explanation: str,
            solution: str,
            topics: list,
            difficulty: { type: 'string', enum: difficulties },
            minutes: { type: 'integer' },
          },
          required: ['type', 'title', 'prompt', 'instructions', 'language', 'starterCode', 'options', 'answer', 'criteria', 'tests', 'hints', 'explanation', 'solution', 'topics', 'difficulty', 'minutes'],
        },
      },
    },
    required: ['title', 'exercises'],
  }
}

export const allowedTypes = (families: ExerciseFamily[]) => [...new Set(families.flatMap((f) => exerciseFamilies[f] as readonly ExerciseType[]))]

/* ---------- Validation ---------- */

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const strings = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v) ? v.map((x) => s(x, maxLen)).filter(Boolean).slice(0, maxItems) : []

/** Brackets must balance outside strings and comments: catches truncated or garbled code. */
export function balanced(code: string) {
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
    .replace(/#[^\n]*/g, '')
    .replace(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, '""')
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
  const stack: string[] = []
  for (const ch of stripped) {
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch)
    else if (ch in pairs && stack.pop() !== pairs[ch]) return false
  }
  return stack.length === 0
}

const levelGap = (a: Difficulty, b: Difficulty) => Math.abs(difficulties.indexOf(a) - difficulties.indexOf(b))

/** Checks one exercise from the AI and normalises it, or returns the reason it is unusable. */
export function validateExercise(raw: unknown, allowed: ExerciseType[], requested: Difficulty): { ok: true; value: Omit<ValidExercise, 'key' | 'keyCheck'> } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'not an object' }
  const r = raw as Record<string, unknown>
  const type = r.type as ExerciseType
  if (!exerciseTypes.includes(type) || !allowed.includes(type)) return { ok: false, reason: 'type not allowed' }
  const title = s(r.title, 120)
  const prompt = s(r.prompt, 4000)
  const explanation = s(r.explanation, 3000)
  if (title.length < 3 || prompt.length < 10) return { ok: false, reason: 'missing question' }
  if (!explanation) return { ok: false, reason: 'missing explanation' }
  const hints = strings(r.hints, 3, 500)
  if (!hints.length) return { ok: false, reason: 'missing hints' }
  const topics = strings(r.topics, 5, 60)
  if (!topics.length) return { ok: false, reason: 'missing topics' }
  const difficulty = (difficulties as readonly string[]).includes(r.difficulty as string) ? (r.difficulty as Difficulty) : requested
  if (levelGap(difficulty, requested) > 1) return { ok: false, reason: 'difficulty far from the request' }
  const language = s(r.language, 30).toLowerCase() || null
  const starterCode = typeof r.starterCode === 'string' && r.starterCode.trim() ? r.starterCode.replace(/\s+$/, '').slice(0, 6000) : null
  const solution = typeof r.solution === 'string' ? r.solution.replace(/\s+$/, '').slice(0, 6000) : ''
  let options = Array.isArray(r.options)
    ? (r.options as Array<Record<string, unknown>>).map((o) => ({ key: s(o?.key, 20).toLowerCase(), text: s(o?.text, 500) })).filter((o) => o.key && o.text)
    : []
  let answer = strings(r.answer, 10, 2000)
  const criteria = strings(r.criteria, 8, 400)
  let tests = Array.isArray(r.tests)
    ? (r.tests as Array<Record<string, unknown>>).map((t) => ({ call: s(t?.call, 300), expected: s(t?.expected, 300) })).filter((t) => t.call && t.expected).slice(0, 8)
    : []
  const minutes = Math.min(30, Math.max(1, Math.round(Number(r.minutes) || 3)))

  const uniqueOptions = () => new Set(options.map((o) => o.key)).size === options.length && new Set(options.map((o) => o.text.toLowerCase())).size === options.length
  const keysExist = () => answer.every((a) => options.some((o) => o.key === a))

  switch (type) {
    case 'single-choice':
      answer = answer.map((a) => a.toLowerCase())
      if (options.length < 3 || options.length > 6 || !uniqueOptions()) return { ok: false, reason: 'bad options' }
      if (answer.length !== 1 || !keysExist()) return { ok: false, reason: 'answer is not one of the options' }
      break
    case 'multi-choice':
      answer = [...new Set(answer.map((a) => a.toLowerCase()))]
      if (options.length < 4 || options.length > 6 || !uniqueOptions()) return { ok: false, reason: 'bad options' }
      if (answer.length < 2 || answer.length >= options.length || !keysExist()) return { ok: false, reason: 'bad set of correct options' }
      break
    case 'true-false': {
      const a = answer[0]?.toLowerCase()
      if (answer.length !== 1 || (a !== 'true' && a !== 'false')) return { ok: false, reason: 'true/false without a true/false answer' }
      options = [
        { key: 'true', text: 'True' },
        { key: 'false', text: 'False' },
      ]
      answer = [a]
      break
    }
    case 'predict-output':
      if (!starterCode || !language) return { ok: false, reason: 'no program to read' }
      if (answer.length !== 1 || !answer[0]) return { ok: false, reason: 'no expected output' }
      options = []
      break
    case 'short-answer':
      options = []
      if (!criteria.length && !answer.length) return { ok: false, reason: 'no evaluation criteria' }
      break
    case 'complete-code':
    case 'debug':
      if (!starterCode) return { ok: false, reason: 'no code to work on' }
      if (!solution) return { ok: false, reason: 'no reference solution' }
      options = []
      answer = []
      break
    default:
      // code, explain, scenario, interview, mini-challenge: judged against criteria and a model answer.
      if (!criteria.length) return { ok: false, reason: 'no evaluation criteria' }
      if (!solution) return { ok: false, reason: 'no model answer' }
      options = []
      answer = []
  }
  if (type === 'debug' && !criteria.length) return { ok: false, reason: 'no evaluation criteria' }
  // Code that does not even balance its brackets is truncated or garbled. (A buggy
  // program for debugging may be wrong, but not cut off; gaps in complete-code are ___.)
  const solutionIsCode = type === 'code' || type === 'complete-code' || type === 'debug'
  if (runnableLanguage(language)) {
    if (starterCode && !balanced(starterCode)) return { ok: false, reason: 'malformed code' }
    if (solutionIsCode && solution && !balanced(solution)) return { ok: false, reason: 'malformed code' }
  }
  if (type !== 'code' || !runnableLanguage(language)) tests = []

  return {
    ok: true,
    value: { type, title, prompt, instructions: s(r.instructions, 1000), language, starterCode, options, answer, criteria, tests, hints, explanation, solution, topics, difficulty, minutes },
  }
}

const fingerprint = (e: { title: string; prompt: string }) => `${e.title}|${e.prompt.slice(0, 200)}`.toLowerCase().replace(/[^a-z0-9|]+/g, ' ').trim()

/* ---------- The independent answer check ---------- */

const CHECK_SYSTEM = `You check an answer key. For each question, work out the correct answer yourself from the question alone.
For choice questions answer with option keys; for true/false answer "true" or "false"; for "what does this print" give exactly the printed output.
Reply with JSON only: {"answers":[{"key": string, "answer": [string]}]}.`

/**
 * A second, blind pass over the auto-marked questions: the AI answers them
 * without seeing the key. Questions where the two disagree are ambiguous or
 * wrong, and are left out. If this check itself fails, the questions stay,
 * marked "unchecked".
 */
async function crossCheck(userId: Types.ObjectId, exercises: ValidExercise[]) {
  const objective = exercises.filter((e) => autoMarked.has(e.type) && e.keyCheck === 'none')
  if (!objective.length) return { exercises, discarded: 0 }
  const questions = objective.map((e) => ({
    key: e.key,
    type: e.type,
    question: `${e.title}\n${e.prompt}`,
    ...(e.options.length ? { options: e.options } : {}),
    ...(e.starterCode ? { code: e.starterCode, language: e.language } : {}),
  }))
  try {
    const result = await runAI({
      userId,
      feature: 'practice-generation',
      step: 'check',
      system: CHECK_SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify({ questions }) }],
      schema: {
        type: 'object',
        properties: { answers: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, answer: { type: 'array', items: { type: 'string' } } }, required: ['key', 'answer'] } } },
        required: ['answers'],
      },
      maxOutputTokens: 2000,
      outputCeiling: 2000,
      timeoutMs: 30_000,
    })
    const parsed = extractJsonObject(result.text) as { answers?: Array<{ key?: string; answer?: unknown }> } | null
    const given = new Map((parsed?.answers ?? []).map((a) => [String(a.key), strings(a.answer, 10, 2000)]))
    let discarded = 0
    const kept = exercises.filter((e) => {
      if (!objective.includes(e)) return true
      const theirs = given.get(e.key)
      if (!theirs) {
        e.keyCheck = 'unchecked'
        return true
      }
      const agree =
        e.type === 'predict-output'
          ? theirs.length > 0 && sameOutput(theirs[0]!, e.answer[0]!)
          : [...new Set(theirs.map((a) => a.toLowerCase()))].sort().join('|') === [...e.answer].sort().join('|')
      if (!agree) discarded++
      else e.keyCheck = 'independent'
      return agree
    })
    return { exercises: kept, discarded }
  } catch {
    for (const e of objective) e.keyCheck = 'unchecked'
    return { exercises, discarded: 0 }
  }
}

/**
 * With a code sandbox configured: programs are run to get their real output,
 * and reference solutions must pass their own tests (failing tests are
 * dropped). Without one, nothing is executed.
 */
async function verifyByRunning(exercises: ValidExercise[]) {
  if (!codeRunnerConfigured()) return exercises
  for (const e of exercises) {
    const language = runnableLanguage(e.language)
    if (!language) continue
    try {
      if (e.type === 'predict-output' && e.starterCode) {
        const run = await runProgram(language, e.starterCode)
        if (!run.error) {
          e.answer = [run.stdout.replace(/\s+$/, '')]
          e.keyCheck = 'executed'
        }
      } else if (e.type === 'code' && e.tests.length && e.solution) {
        const { outcomes } = await runTests(language, e.solution, e.tests)
        e.tests = e.tests.filter((_, i) => outcomes[i]?.passed)
      }
    } catch {
      // The sandbox is down: keep the exercise; it will be reviewed rather than run.
      if (e.type === 'code') e.tests = []
    }
  }
  return exercises
}

/* ---------- Generation ---------- */

function userMessage(req: GenerationRequest, types: ExerciseType[]) {
  return JSON.stringify({
    career: req.careerTitle ?? 'not chosen',
    learnerExperience: req.experience ?? 'not stated',
    topicsLearned: req.topics.map((t) => (t.where ? `${t.label} (${t.where})` : t.label)),
    learnerNotes: req.notes || undefined,
    numberOfExercises: req.count,
    difficulty: req.difficulty,
    focus: focusText[req.focus],
    allowedTypes: types.map((t) => `${t}: ${typeGuide[t]}`),
    alsoReturn: 'a short title for the whole set (at most 60 characters)',
  })
}

export async function generateExercises(userId: Types.ObjectId, req: GenerationRequest) {
  const types = allowedTypes(req.families)
  const result = await runAI({
    userId,
    feature: 'practice-generation',
    system: SYSTEM,
    messages: [{ role: 'user', content: userMessage(req, types) }],
    schema: schemaFor(types, req.count),
    maxOutputTokens: aiLimits().practiceMaxOutputTokens,
    outputCeiling: aiLimits().practiceMaxOutputTokens,
    timeoutMs: 50_000,
  })
  const parsed = extractJsonObject(result.text) as { title?: unknown; exercises?: unknown } | null
  if (!parsed || !Array.isArray(parsed.exercises)) {
    console.warn(`[practice] generated set rejected: ${parsed ? 'no exercises list' : 'not JSON'} (finish: ${result.finishReason})`)
    throw new AppError(502, 'PRACTICE_GENERATION_FAILED', 'The AI’s practice set came back incomplete, so nothing was saved. Please try again.')
  }

  const seen = new Set<string>()
  const reasons: string[] = []
  let exercises: ValidExercise[] = []
  for (const raw of parsed.exercises.slice(0, req.count)) {
    const v = validateExercise(raw, types, req.difficulty)
    if (!v.ok) {
      reasons.push(v.reason)
      continue
    }
    const print = fingerprint(v.value)
    if (seen.has(print)) {
      reasons.push('duplicate')
      continue
    }
    seen.add(print)
    exercises.push({ ...v.value, key: `e${exercises.length + 1}`, keyCheck: 'none' })
  }

  exercises = await verifyByRunning(exercises)
  const checked = await crossCheck(userId, exercises)
  exercises = checked.exercises.map((e, i) => ({ ...e, key: `e${i + 1}` }))
  const discarded = req.count - exercises.length
  if (reasons.length || checked.discarded) console.warn(`[practice] ${reasons.length + checked.discarded} exercise(s) left out: ${[...reasons, ...Array(checked.discarded).fill('answer check disagreed')].join(', ')}`)

  // Too few usable exercises: say so rather than present a thin set as a full one.
  if (exercises.length < Math.max(2, Math.ceil(req.count / 2))) {
    throw new AppError(502, 'PRACTICE_GENERATION_FAILED', 'Too few of the AI’s exercises passed CAIRN’s checks, so the set wasn’t saved. Please try again, or try fewer questions.')
  }
  return { title: s(parsed.title, 80), exercises, discarded, provider: result.provider, model: result.model }
}

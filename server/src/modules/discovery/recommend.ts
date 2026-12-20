import type { Types } from 'mongoose'
import { z } from 'zod'
import type { CareerPathSlug } from '../../config/catalog.js'
import { AppError } from '../../lib/errors.js'
import { assertAllowance, extractJsonObject, runAI } from '../ai/aiClient.js'
import { aiConfig } from '../ai/config.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { type CareerRecord, listedCareers, type RoadmapRecord } from '../careers/careers.service.js'
import { RoadmapModel } from '../careers/roadmap.model.js'
import { ProjectModel } from '../projects/project.model.js'
import { resourcesForTopic } from '../resources/resources.service.js'
import { type Answers, answerSummary, type Band, type CareerScore, labelsFor, scoreCareers } from './scoring.js'

export const ENGINE_VERSION = 1
const SHORTLIST = 6

interface CareerFacts {
  career: CareerRecord
  roadmap: RoadmapRecord | null
}

async function loadCareers() {
  const [careers, roadmaps] = await Promise.all([
    // Draft careers are never recommended.
    CareerPathModel.find(listedCareers).lean<CareerRecord[]>(),
    RoadmapModel.find({}, { careerPath: 1, 'stages.key': 1, 'stages.title': 1, 'stages.technologies': 1, 'stages.topics.key': 1, 'stages.topics.title': 1, 'stages.topics.optional': 1 }).lean<RoadmapRecord[]>(),
  ])
  const roadmapOf = new Map(roadmaps.map((r) => [String(r.careerPath), r]))
  return new Map(careers.map((c) => [c.slug, { career: c, roadmap: roadmapOf.get(String(c._id)) ?? null } satisfies CareerFacts]))
}

const firstTopics = (facts: CareerFacts, count: number) => {
  const stage = facts.roadmap?.stages[0]
  if (!stage) return []
  return stage.topics.filter((t) => !t.optional).slice(0, count).map((t) => ({ topicKey: t.key, title: t.title, stageTitle: stage.title }))
}

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/* ---------- The AI's part: explain and choose within the shortlist ---------- */

const text = (max: number) => z.string().trim().min(1).max(max)
/**
 * A short list. Models sometimes give one item too many or one long phrase;
 * that alone should not throw away a good answer, so the list is trimmed to
 * size (and overlong items shortened) instead of rejected.
 */
const items = (maxItems: number, maxLen = 160) =>
  z
    .array(z.string().trim().min(1))
    .default([])
    .transform((list) => list.slice(0, maxItems).map((item) => (item.length > maxLen ? `${item.slice(0, maxLen - 1).trimEnd()}…` : item)))

function aiSchema(allowed: CareerPathSlug[]) {
  const slug = z.enum(allowed as [CareerPathSlug, ...CareerPathSlug[]])
  return z.object({
    summary: text(900),
    primary: z.object({
      career: slug,
      why: text(1200),
      matchingInterests: items(6),
      existingSkills: items(6),
      skillsToDevelop: items(6),
      challenges: items(4, 300),
      startingPoint: text(500),
    }),
    alternatives: z
      .array(z.object({ career: slug, why: text(800), difference: text(500), sharedStrengths: items(5) }))
      .min(Math.min(2, allowed.length - 1))
      .max(3),
  })
}

const SYSTEM = `You are the career guide inside CAIRN, a platform that helps people find and learn a technology career.

You receive a learner's questionnaire answers and a shortlist of CAIRN career paths. Each career comes with CAIRN's own description and a rank from a simple weighted scoring of the answers.

Rules:
- Choose the primary career and two or three alternatives only from the shortlist, using the exact slugs given.
- You may reorder the scoring if the answers clearly justify it; explain why in "why".
- Every reason must point to specific answers the learner gave. Do not invent facts about them.
- Be honest about challenges, matched to their experience and weekly time.
- Do not mention percentages or scores, and do not present this as a validated aptitude test.
- Do not name CAIRN courses, resources, projects or roadmap topics: CAIRN adds those itself.
- Write in plain, encouraging English, addressing the learner as "you". No markdown.

Reply with one JSON object only, in this shape:
{"summary": string (2-4 sentences about what their answers say),
 "primary": {"career": slug, "why": string, "matchingInterests": string[], "existingSkills": string[], "skillsToDevelop": string[], "challenges": string[], "startingPoint": string},
 "alternatives": [{"career": slug, "why": string, "difference": string (how it differs from the primary), "sharedStrengths": string[]}]}
"existingSkills" lists only skills the learner actually mentioned; use [] if none.
Keep lists short: at most 6 items each for matchingInterests, existingSkills and skillsToDevelop, at most 4 challenges, at most 5 sharedStrengths, each item a short phrase.`

async function aiExplain(userId: Types.ObjectId, answers: Answers, shortlist: CareerScore[], facts: Map<string, CareerFacts>) {
  const payload = {
    answers: answerSummary(answers).map(({ question, answer }) => ({ question, answer })),
    shortlist: shortlist.map((s, i) => {
      const f = facts.get(s.career)!
      return {
        slug: s.career,
        title: f.career.title,
        rank: i + 1,
        matchedAnswers: [...new Set(s.evidence.map((e) => e.label))].slice(0, 6),
        tagline: f.career.tagline,
        summary: f.career.summary,
        coreSkills: f.career.skills.core.slice(0, 8),
        goodFit: f.career.goodFit.slice(0, 4),
        difficulty: ['', 'approachable', 'moderate', 'demanding'][f.career.difficulty],
        typicalTimeToJobReady: f.career.duration.label,
        firstRoadmapStage: f.roadmap?.stages[0]?.title ?? null,
      }
    }),
  }
  const result = await runAI({
    userId,
    feature: 'career-discovery',
    system: SYSTEM,
    messages: [{ role: 'user', content: JSON.stringify(payload) }],
    json: true,
    maxOutputTokens: 1800,
  })
  const json = extractJsonObject(result.text)
  const parsed = aiSchema(shortlist.map((s) => s.career)).safeParse(json)
  if (!parsed.success) {
    // Why the reply was rejected, without any of its content or the learner's answers.
    const why = json === null ? 'not a JSON object' : parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.code}`).join('; ')
    console.warn(`[ai] career-discovery reply rejected (finish: ${result.finishReason}): ${why}`)
    return { ok: false as const, provider: result.provider, model: result.model }
  }
  const value = parsed.data
  const alternatives = value.alternatives.filter((a, i, all) => a.career !== value.primary.career && all.findIndex((b) => b.career === a.career) === i)
  if (alternatives.length < Math.min(2, shortlist.length - 1)) return { ok: false as const, provider: result.provider, model: result.model }
  return { ok: true as const, value: { ...value, alternatives }, provider: result.provider, model: result.model }
}

/* ---------- CAIRN's own explanation, used when the AI is unavailable ---------- */

function rulesExplain(answers: Answers, ranked: CareerScore[], facts: Map<string, CareerFacts>) {
  const [top, ...rest] = ranked
  const primaryFacts = facts.get(top!.career)!
  const chosenSkills = new Set(labelsFor(answers, 'skills'))
  const interestLabels = (s: CareerScore) => [...new Set(s.evidence.filter((e) => e.questionKey !== 'skills').map((e) => e.label))]
  const skillLabels = (s: CareerScore) => [...new Set(s.evidence.filter((e) => e.questionKey === 'skills').map((e) => e.label))]
  const knownText = [...chosenSkills, String(answers.otherSkills ?? '')].join(' ').toLowerCase()
  const experience = labelsFor(answers, 'experience')[0]
  const newcomer = ['beginner', 'some-programming'].includes(String(answers.experience ?? ''))

  const summaryParts = [
    `You’re drawn to ${list(labelsFor(answers, 'interests').map(lowerFirst))}.`,
    `You’d enjoy ${list(labelsFor(answers, 'problems').map(lowerFirst))}.`,
    experience ? `You describe yourself as: ${lowerFirst(experience)}.` : '',
    labelsFor(answers, 'goals').length ? `You’re aiming for ${list(labelsFor(answers, 'goals').map(lowerFirst))}.` : '',
  ]
  const challenges = [`Becoming job-ready typically takes ${primaryFacts.career.duration.label.toLowerCase()}, depending on your weekly time.`]
  if (primaryFacts.career.difficulty === 3) challenges.push('This is one of the more demanding paths, with a steep start in maths or systems knowledge.')
  else if (newcomer) challenges.push('Starting from scratch, the first weeks are mostly fundamentals before anything feels like real work.')
  const first = firstTopics(primaryFacts, 1)[0]
  const primaryInterests = interestLabels(top!)

  return {
    summary: summaryParts.filter(Boolean).join(' '),
    primary: {
      career: top!.career,
      why: `Your answers line up most closely with ${primaryFacts.career.title}. ${primaryFacts.career.tagline} It matched what you said about ${list(primaryInterests.slice(0, 3).map(lowerFirst))}.`,
      matchingInterests: primaryInterests.slice(0, 5),
      existingSkills: skillLabels(top!).slice(0, 6),
      skillsToDevelop: primaryFacts.career.skills.core.filter((s) => !knownText.includes(s.toLowerCase())).slice(0, 5),
      challenges,
      startingPoint: first
        ? `Start with the “${first.stageTitle}” stage of the ${primaryFacts.career.title} roadmap, beginning with ${first.title}.`
        : `Start with the first stage of the ${primaryFacts.career.title} roadmap.`,
    },
    alternatives: rest.slice(0, 3).map((alt) => {
      const f = facts.get(alt.career)!
      const shared = interestLabels(alt).filter((l) => primaryInterests.includes(l))
      return {
        career: alt.career,
        why: `${f.career.tagline} It also matched ${list(interestLabels(alt).slice(0, 2).map(lowerFirst)) || 'parts of your answers'}.`,
        difference: `Compared with ${primaryFacts.career.title}, it leans more on ${list(f.career.skills.core.slice(0, 2).map(lowerFirst))}.`,
        sharedStrengths: shared.slice(0, 4),
      }
    }),
  }
}

/* ---------- Next steps, always from CAIRN's own data ---------- */

async function nextSteps(career: CareerPathSlug, facts: CareerFacts) {
  const topics = firstTopics(facts, 4)
  const resourceLists = await Promise.all(topics.slice(0, 3).map((t) => resourcesForTopic(career, t.topicKey, 3)))
  const seen = new Set<string>()
  const resources = resourceLists.flat().filter((r) => !seen.has(r.slug) && seen.add(r.slug)).slice(0, 5)
  const projects = await ProjectModel.find({ career, status: 'published', difficulty: { $in: ['beginner', 'intermediate'] } }, { slug: 1, title: 1, difficulty: 1, hours: 1 })
    .sort({ difficulty: 1, order: 1 })
    .limit(2)
    .lean()
  return {
    technologies: facts.roadmap?.stages[0]?.technologies ?? [],
    topics: topics.map((t) => ({ career, ...t })),
    resources: resources.map((r) => ({ slug: r.slug, title: r.title, url: r.url, provider: r.provider, type: r.type })),
    projects: projects.map((p) => ({ slug: p.slug, title: p.title, difficulty: p.difficulty, hours: p.hours })),
  }
}

/** Builds a complete result for submitted answers. Uses the AI when available and falls back to CAIRN's rules. */
export async function buildRecommendation(userId: Types.ObjectId, answers: Answers, options: { allowAI: boolean }) {
  const facts = await loadCareers()
  if (facts.size === 0) throw new AppError(503, 'CATALOG_EMPTY', 'Career data is not loaded yet.')
  const difficulty = Object.fromEntries([...facts.values()].map((f) => [f.career.slug, f.career.difficulty]))
  const ranked = scoreCareers(answers, difficulty).filter((s) => facts.has(s.career))
  const shortlist = ranked.slice(0, SHORTLIST)

  let aiStatus: 'used' | 'not-configured' | 'limit' | 'error' | 'invalid' = 'not-configured'
  let explained: ReturnType<typeof rulesExplain> | null = null
  let provider: string | null = null
  let model: string | null = null
  if (options.allowAI && aiConfig()) {
    try {
      await assertAllowance(userId, 'career-discovery')
      const ai = await aiExplain(userId, answers, shortlist, facts)
      provider = ai.provider
      model = ai.model
      if (ai.ok) {
        explained = ai.value
        aiStatus = 'used'
      } else aiStatus = 'invalid'
    } catch (error) {
      aiStatus = error instanceof AppError && error.code === 'AI_DAILY_LIMIT' ? 'limit' : 'error'
    }
  }
  if (!explained) {
    explained = rulesExplain(answers, ranked, facts)
    if (aiStatus !== 'invalid' && aiStatus !== 'error') provider = model = null
  }

  const bandOf = new Map<CareerPathSlug, Band>(ranked.map((s) => [s.career, s.band]))
  const primaryFacts = facts.get(explained.primary.career)!
  return {
    source: aiStatus === 'used' ? ('ai' as const) : ('rules' as const),
    aiStatus,
    provider,
    model,
    summary: explained.summary,
    answerSummary: answerSummary(answers).map(({ question, answer }) => ({ question, answer })),
    primary: { ...explained.primary, title: primaryFacts.career.title, band: bandOf.get(explained.primary.career)! },
    alternatives: explained.alternatives.map((a) => {
      const f = facts.get(a.career)!
      const start = firstTopics(f, 1)[0]
      return { ...a, title: f.career.title, band: bandOf.get(a.career)!, startTopic: start ? { topicKey: start.topicKey, title: start.title } : undefined }
    }),
    nextSteps: await nextSteps(explained.primary.career, primaryFacts),
    ranking: ranked.map((s) => ({ career: s.career, title: facts.get(s.career)!.career.title, score: s.score, band: s.band })),
  }
}

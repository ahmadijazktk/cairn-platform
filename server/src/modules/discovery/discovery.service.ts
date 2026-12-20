import { isValidObjectId, type Types } from 'mongoose'
import { questionnaire, questionnaireVersion } from '../../content/discovery/questionnaire.js'
import { AppError } from '../../lib/errors.js'
import { aiConfig } from '../ai/config.js'
import { type AssessmentRecord, CareerAssessmentModel, CareerAssessmentResultModel, type ResultRecord } from './discovery.models.js'
import { buildRecommendation, ENGINE_VERSION } from './recommend.js'
import { validateAnswers } from './scoring.js'

const notFound = () => new AppError(404, 'ASSESSMENT_NOT_FOUND', 'That assessment does not exist.')

/** The questions as the client needs them: no weights. */
export function publicQuestionnaire() {
  return {
    version: questionnaireVersion,
    steps: questionnaire.map((step) => ({
      key: step.key,
      title: step.title,
      intro: step.intro,
      questions: step.questions.map(({ options, ...q }) => ({ ...q, options: options.map(({ value, label, description }) => ({ value, label, description: description ?? null })) })),
    })),
  }
}

function serializeResult(r: ResultRecord) {
  return {
    id: String(r._id),
    assessmentId: String(r.assessment),
    createdAt: r.createdAt.toISOString(),
    source: r.source,
    aiStatus: r.aiStatus,
    provider: r.provider ?? null,
    model: r.model ?? null,
    summary: r.summary,
    answerSummary: r.answerSummary.map(({ question, answer }) => ({ question: question ?? '', answer: answer ?? '' })),
    primary: r.primary,
    alternatives: r.alternatives.map((a) => ({ ...a, startTopic: a.startTopic?.topicKey ? a.startTopic : null })),
    nextSteps: r.nextSteps,
    ranking: r.ranking,
  }
}
export type ResultView = ReturnType<typeof serializeResult>

function serializeAssessment(a: AssessmentRecord & { createdAt: Date; updatedAt: Date }) {
  return {
    id: String(a._id),
    status: a.status,
    questionnaireVersion: a.questionnaireVersion,
    answers: (a.answers ?? {}) as Record<string, string | string[]>,
    step: a.step,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    resultId: a.result ? String(a.result) : null,
  }
}

type Assessment = AssessmentRecord & { createdAt: Date; updatedAt: Date }

async function own(userId: Types.ObjectId, id: string) {
  if (!isValidObjectId(id)) throw notFound()
  const a = await CareerAssessmentModel.findOne({ _id: id, user: userId }).lean<Assessment>()
  if (!a) throw notFound()
  return a
}

/**
 * Starts an assessment, or returns the draft already in progress. With
 * `prefill`, a new draft starts from the answers of the latest submitted one.
 */
export async function startAssessment(userId: Types.ObjectId, prefill: boolean) {
  const draft = await CareerAssessmentModel.findOne({ user: userId, status: 'draft' }).lean<Assessment>()
  if (draft) return { assessment: serializeAssessment(draft), created: false }
  let answers = {}
  if (prefill) {
    const last = await CareerAssessmentModel.findOne({ user: userId, status: 'submitted', questionnaireVersion }).sort({ submittedAt: -1 }).lean<Assessment>()
    if (last) answers = validateAnswers(last.answers, false).answers
  }
  try {
    const created = await CareerAssessmentModel.create({ user: userId, questionnaireVersion, answers })
    return { assessment: serializeAssessment(created.toObject() as Assessment), created: true }
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const existing = await CareerAssessmentModel.findOne({ user: userId, status: 'draft' }).lean<Assessment>()
      if (existing) return { assessment: serializeAssessment(existing), created: false }
    }
    throw error
  }
}

export async function getAssessment(userId: Types.ObjectId, id: string) {
  const a = await own(userId, id)
  const result = a.result ? await CareerAssessmentResultModel.findOne({ _id: a.result, user: userId }).lean<ResultRecord>() : null
  return { assessment: serializeAssessment(a), result: result ? serializeResult(result) : null }
}

/** Saves some answers to a draft. Unknown questions and invalid options are rejected. */
export async function saveAnswers(userId: Types.ObjectId, id: string, input: { answers: unknown; step?: number }) {
  const a = await own(userId, id)
  if (a.status !== 'draft') throw new AppError(409, 'ASSESSMENT_SUBMITTED', 'This assessment has already been submitted. Start a new one to change your answers.')
  const { answers, errors } = validateAnswers(input.answers, false)
  if (Object.keys(errors).length) throw new AppError(400, 'VALIDATION_ERROR', 'Some answers are not valid.', errors)
  const set: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(answers)) set[`answers.${key}`] = value
  if (input.step !== undefined) set.step = Math.min(input.step, questionnaire.length - 1)
  const updated = await CareerAssessmentModel.findOneAndUpdate({ _id: a._id, user: userId, status: 'draft' }, { $set: set }, { returnDocument: 'after' }).lean<Assessment>()
  if (!updated) throw new AppError(409, 'ASSESSMENT_SUBMITTED', 'This assessment has already been submitted.')
  return serializeAssessment(updated)
}

/** Checks every answer, builds the recommendation and stores it with the assessment. */
export async function submitAssessment(userId: Types.ObjectId, id: string) {
  const a = await own(userId, id)
  if (a.status === 'submitted' && a.result) return getAssessment(userId, id)
  if (a.questionnaireVersion !== questionnaireVersion)
    throw new AppError(409, 'QUESTIONNAIRE_CHANGED', 'The questions have changed since you started. Please start a new assessment.')
  const { answers, errors } = validateAnswers(a.answers, true)
  if (Object.keys(errors).length) throw new AppError(400, 'VALIDATION_ERROR', 'Please answer every required question.', errors)

  // Claim the draft first so a double submit cannot create two results.
  const claimed = await CareerAssessmentModel.findOneAndUpdate({ _id: a._id, user: userId, status: 'draft' }, { $set: { status: 'submitted', submittedAt: new Date() } }, { returnDocument: 'after' })
  if (!claimed) return getAssessment(userId, id)
  try {
    const recommendation = await buildRecommendation(userId, answers, { allowAI: true })
    const [result] = await CareerAssessmentResultModel.create([
      { user: userId, assessment: a._id, questionnaireVersion, engineVersion: ENGINE_VERSION, ...recommendation } as Record<string, unknown>,
    ])
    await CareerAssessmentModel.updateOne({ _id: a._id, user: userId }, { $set: { result: result!._id } })
  } catch (error) {
    await CareerAssessmentModel.updateOne({ _id: a._id, user: userId }, { $set: { status: 'draft', submittedAt: null } })
    throw error
  }
  return getAssessment(userId, id)
}

/**
 * Adds an AI explanation to a result that was written by CAIRN's rules (for
 * example because AI was not configured at the time). The answers are unchanged.
 */
export async function explainWithAI(userId: Types.ObjectId, id: string) {
  const a = await own(userId, id)
  if (!a.result) throw new AppError(409, 'ASSESSMENT_NOT_SUBMITTED', 'Submit the assessment first.')
  const existing = await CareerAssessmentResultModel.findOne({ _id: a.result, user: userId }).lean<ResultRecord>()
  if (!existing) throw notFound()
  if (existing.source === 'ai') return getAssessment(userId, id)
  if (!aiConfig()) throw new AppError(503, 'AI_NOT_CONFIGURED', 'The AI features are not set up on this server yet.')
  const { answers } = validateAnswers(a.answers, false)
  const recommendation = await buildRecommendation(userId, answers, { allowAI: true })
  if (recommendation.source !== 'ai') {
    const messages = { limit: 'You’ve used today’s AI career analyses. Please try again tomorrow.', invalid: 'The AI reply could not be used. Please try again.' } as Record<string, string>
    throw new AppError(recommendation.aiStatus === 'limit' ? 429 : 502, 'AI_EXPLANATION_FAILED', messages[recommendation.aiStatus] ?? 'The AI service could not be reached. Please try again shortly.')
  }
  await CareerAssessmentResultModel.updateOne({ _id: existing._id, user: userId }, { $set: { ...recommendation, engineVersion: ENGINE_VERSION } })
  return getAssessment(userId, id)
}

export async function discardDraft(userId: Types.ObjectId, id: string) {
  const a = await own(userId, id)
  if (a.status !== 'draft') throw new AppError(409, 'ASSESSMENT_SUBMITTED', 'Submitted assessments are kept in your history.')
  await CareerAssessmentModel.deleteOne({ _id: a._id, user: userId, status: 'draft' })
}

/** The learner's assessments, newest first, each with a short result summary. */
export async function listAssessments(userId: Types.ObjectId) {
  const assessments = await CareerAssessmentModel.find({ user: userId }).sort({ createdAt: -1 }).limit(50).lean<Assessment[]>()
  const results = await CareerAssessmentResultModel.find({ user: userId, _id: { $in: assessments.flatMap((a) => (a.result ? [a.result] : [])) } }, { primary: 1, alternatives: 1, source: 1, createdAt: 1 }).lean<ResultRecord[]>()
  const byId = new Map(results.map((r) => [String(r._id), r]))
  return assessments.map((a) => {
    const r = a.result ? byId.get(String(a.result)) : undefined
    return {
      ...serializeAssessment(a),
      answers: undefined,
      result: r
        ? { id: String(r._id), source: r.source, createdAt: r.createdAt.toISOString(), primary: { career: r.primary.career, title: r.primary.title }, alternatives: r.alternatives.map((x) => ({ career: x.career, title: x.title })) }
        : null,
    }
  })
}

/** The latest result, for the dashboard and profile. */
export async function latestResult(userId: Types.ObjectId) {
  const r = await CareerAssessmentResultModel.findOne({ user: userId }).sort({ createdAt: -1 }).lean<ResultRecord>()
  const draft = await CareerAssessmentModel.exists({ user: userId, status: 'draft' })
  return {
    draftId: draft ? String(draft._id) : null,
    latest: r ? { assessmentId: String(r.assessment), createdAt: r.createdAt.toISOString(), source: r.source, primary: { career: r.primary.career, title: r.primary.title }, alternatives: r.alternatives.map((a) => ({ career: a.career, title: a.title })) } : null,
  }
}

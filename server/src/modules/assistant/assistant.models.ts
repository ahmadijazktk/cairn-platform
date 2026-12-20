import { type InferSchemaType, model, Schema, type Types } from 'mongoose'
import { careerPathSlugs } from '../../config/catalog.js'

export const assistantModes = ['general', 'explain', 'code', 'debug', 'practice', 'interview', 'revision', 'project', 'recommend'] as const
export type AssistantMode = (typeof assistantModes)[number]

/**
 * What a conversation is about, set from where it was started (a roadmap
 * topic, a quiz attempt, a project). Only references; the details are looked
 * up fresh, and only for the learner who owns them.
 */
const contextSchema = new Schema(
  {
    career: { type: String, enum: [...careerPathSlugs, null], default: null },
    topicKey: { type: String, default: null, maxlength: 80 },
    projectSlug: { type: String, default: null, maxlength: 80 },
    quizAttemptId: { type: Schema.Types.ObjectId, default: null },
  },
  { _id: false },
)

const conversationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    /** True once the learner renames it, so it is never overwritten. */
    titleEdited: { type: Boolean, default: false },
    mode: { type: String, enum: assistantModes, default: 'general' },
    context: { type: contextSchema, default: () => ({}) },
    messageCount: { type: Number, default: 0 },
    preview: { type: String, default: '', maxlength: 160 },
    lastMessageAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
)
conversationSchema.index({ user: 1, lastMessageAt: -1 })

export type ConversationRecord = InferSchemaType<typeof conversationSchema> & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date }
export const AIConversationModel = model('AIConversation', conversationSchema)

const messageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'AIConversation', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 60_000 },
    mode: { type: String, enum: assistantModes, default: 'general' },
    /** Assistant replies: which CAIRN data was given to the model, shown to the learner. */
    contextUsed: { type: [String], default: [] },
    /** Assistant replies: the reply hit the length limit. */
    truncated: { type: Boolean, default: false },
    provider: { type: String, default: null },
    model: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
messageSchema.index({ conversation: 1, createdAt: 1 })
messageSchema.index({ user: 1 })

export type MessageRecord = InferSchemaType<typeof messageSchema> & { _id: Types.ObjectId; createdAt: Date }
export const AIMessageModel = model('AIMessage', messageSchema)

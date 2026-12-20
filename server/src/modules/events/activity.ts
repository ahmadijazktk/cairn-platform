import type { Types } from 'mongoose'

/**
 * Activity events: the integration point for notifications (Phase 10).
 *
 * Features publish what happened; they do not decide who is told or how. The
 * notification service will subscribe here and store or deliver notifications.
 * Until then nothing is stored and nothing is sent. Events are only published
 * when the recipient is someone other than the actor.
 */
export type ActivityEvent =
  | { type: 'community.post.commented'; recipient: Types.ObjectId; actor: Types.ObjectId; postId: Types.ObjectId; commentId: Types.ObjectId }
  | { type: 'community.comment.replied'; recipient: Types.ObjectId; actor: Types.ObjectId; postId: Types.ObjectId; commentId: Types.ObjectId }
  | { type: 'community.answer.accepted'; recipient: Types.ObjectId; actor: Types.ObjectId; postId: Types.ObjectId; commentId: Types.ObjectId }
  | { type: 'community.user.followed'; recipient: Types.ObjectId; actor: Types.ObjectId }
  | { type: 'community.content.moderated'; recipient: Types.ObjectId; actor: Types.ObjectId; targetType: 'post' | 'comment'; targetId: Types.ObjectId; action: 'hide' | 'remove' | 'restore' }

type Listener = (event: ActivityEvent) => void | Promise<void>
const listeners = new Set<Listener>()

/** Registers a listener (the Phase 10 notification service). Returns a function that removes it. */
export function onActivity(listener: Listener) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Publishes an event. A failing listener never breaks the action that caused it. */
export function publishActivity(event: ActivityEvent) {
  if (event.recipient.equals(event.actor)) return
  for (const listener of listeners) {
    Promise.resolve()
      .then(() => listener(event))
      .catch((error: unknown) => console.error(`[activity] listener failed for ${event.type}:`, error instanceof Error ? error.message : error))
  }
}

import type { Types } from 'mongoose'
import { CommunityPostModel } from '../community/community.models.js'
import { type ActivityEvent, onActivity } from '../events/activity.js'
import { UserModel } from '../users/user.model.js'
import { notify } from './notifications.service.js'

const quote = (title: string) => `“${title.length > 80 ? `${title.slice(0, 79)}…` : title}”`

async function nameOf(id: Types.ObjectId) {
  const user = await UserModel.findById(id, { 'profile.fullName': 1 }).lean()
  return user?.profile.fullName ?? 'A member'
}

async function titleOf(postId: Types.ObjectId) {
  const post = await CommunityPostModel.findById(postId, { title: 1 }).lean()
  return post ? quote(post.title) : 'your post'
}

const postLink = (postId: Types.ObjectId) => `/dashboard/community/posts/${String(postId)}`

const reactionWords: Record<string, string> = { helpful: 'found your post helpful', insightful: 'found your post insightful', celebrate: 'congratulated you on' }

/** Turns a community event into the notification its recipient should see. */
export async function notificationFor(event: ActivityEvent) {
  const actor = await nameOf(event.actor)
  const base = { recipient: event.recipient, actor: event.actor }
  switch (event.type) {
    case 'community.post.commented':
      return notify({ ...base, category: 'community', type: event.type, title: 'New reply on your post', message: `${actor} replied to ${await titleOf(event.postId)}.`, link: postLink(event.postId), key: `comment:${String(event.commentId)}` })
    case 'community.comment.replied':
      return notify({ ...base, category: 'community', type: event.type, title: 'New reply to you', message: `${actor} replied to your comment on ${await titleOf(event.postId)}.`, link: postLink(event.postId), key: `reply:${String(event.commentId)}` })
    case 'community.answer.accepted':
      return notify({ ...base, category: 'community', type: event.type, title: 'Your answer was accepted', message: `${actor} marked your reply as the answer to ${await titleOf(event.postId)}.`, link: postLink(event.postId), key: `accepted:${String(event.postId)}:${String(event.commentId)}` })
    case 'community.post.reacted': {
      const title = await titleOf(event.postId)
      const message = event.kind === 'celebrate' ? `${actor} congratulated you on ${title}.` : `${actor} ${reactionWords[event.kind] ?? 'reacted to your post'}: ${title}.`
      // One notification per member per post, however many reactions they add.
      return notify({ ...base, category: 'community', type: event.type, title: 'Someone reacted to your post', message, link: postLink(event.postId), key: `react:${String(event.postId)}:${String(event.actor)}` })
    }
    case 'community.user.followed':
      return notify({ ...base, category: 'community', type: event.type, title: 'New follower', message: `${actor} started following you.`, link: `/dashboard/community/members/${String(event.actor)}`, key: `follow:${String(event.actor)}` })
    case 'community.content.moderated': {
      const what = event.targetType === 'post' ? 'post' : 'reply'
      const text = {
        hide: `A moderator hid your ${what} while it is reviewed against the community guidelines.`,
        remove: `A moderator removed your ${what} because it broke the community guidelines.`,
        restore: `A moderator restored your ${what}. It is visible again.`,
      }[event.action]
      return notify({
        ...base,
        actor: null,
        category: 'account',
        type: event.type,
        title: event.action === 'restore' ? `Your ${what} was restored` : `Your ${what} was moderated`,
        message: text,
        link: event.targetType === 'post' ? postLink(event.targetId) : null,
        key: `moderated:${String(event.targetId)}:${event.action}:${Date.now()}`,
      })
    }
  }
}

let registered = false

/** Subscribes the notification service to activity events, once per process. */
export function registerNotificationListeners() {
  if (registered) return
  registered = true
  onActivity(async (event) => {
    await notificationFor(event)
  })
}

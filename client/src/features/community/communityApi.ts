import { api, upload } from '@/lib/api'
import type { Attachment, Comment, ImageStatus, FeedPage, MemberProfile, MemberSummary, Post, PostInput, ReactionKind, Reactions, ReportItem, ReportReason, SharedProject, Space } from './types'

const enc = encodeURIComponent
type CommentsResponse = { comments: Comment[]; total: number }
export interface ReplyInput {
  body: string
  images: string[]
}
type ReactionResponse = { reactions: Reactions; myReactions: ReactionKind[] }

export interface FeedParams {
  view?: 'latest' | 'trending' | 'questions' | 'following' | 'saved' | 'member'
  career?: string
  type?: string
  tag?: string
  q?: string
  member?: string
  unanswered?: boolean
  page?: number
}

export function feedQuery(params: FeedParams) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== false) q.set(k, String(v))
  return q.toString()
}

export const communityApi = {
  feed: (params: FeedParams, signal?: AbortSignal) => api<FeedPage>(`/community/posts?${feedQuery(params)}`, { signal }),
  spaces: (signal?: AbortSignal) => api<{ spaces: Space[] }>('/community/spaces', { signal }),
  tags: (career: string | undefined, signal?: AbortSignal) => api<{ tags: Array<{ tag: string; count: number }> }>(`/community/tags${career ? `?career=${enc(career)}` : ''}`, { signal }),
  post: (id: string, signal?: AbortSignal) => api<{ post: Post }>(`/community/posts/${enc(id)}`, { signal }),
  create: (input: PostInput) => api<{ post: Post }>('/community/posts', { method: 'POST', body: input }),
  update: (id: string, input: PostInput) => api<{ post: Post }>(`/community/posts/${enc(id)}`, { method: 'PUT', body: input }),
  remove: (id: string) => api<void>(`/community/posts/${enc(id)}`, { method: 'DELETE' }),
  accept: (id: string, commentId: string | null) => api<{ post: Post }>(`/community/posts/${enc(id)}/accepted`, { method: 'PUT', body: { commentId } }),
  bookmark: (id: string, on: boolean) => api<{ bookmarked: boolean }>(`/community/posts/${enc(id)}/bookmark`, { method: on ? 'PUT' : 'DELETE' }),
  react: (target: 'post' | 'comment', id: string, kind: ReactionKind, on: boolean) =>
    api<ReactionResponse>(`/community/${target}s/${enc(id)}/reactions/${kind}`, { method: on ? 'PUT' : 'DELETE' }),
  comments: (postId: string, signal?: AbortSignal) => api<CommentsResponse>(`/community/posts/${enc(postId)}/comments`, { signal }),
  comment: (postId: string, input: ReplyInput, parentId: string | null) =>
    api<CommentsResponse>(`/community/posts/${enc(postId)}/comments`, { method: 'POST', body: { ...input, parentId } }),
  editComment: (id: string, input: ReplyInput) => api<CommentsResponse>(`/community/comments/${enc(id)}`, { method: 'PATCH', body: input }),
  imageStatus: (signal?: AbortSignal) => api<ImageStatus>('/community/images/status', { signal }),
  uploadImage: (file: File, onProgress: (fraction: number) => void, signal?: AbortSignal) => {
    const form = new FormData()
    form.set('image', file, file.name)
    return upload<{ image: Attachment }>('/community/images', form, onProgress, signal)
  },
  discardImage: (id: string) => api<void>(`/community/images/${enc(id)}`, { method: 'DELETE' }),
  deleteComment: (id: string) => api<CommentsResponse>(`/community/comments/${enc(id)}`, { method: 'DELETE' }),
  member: (id: string, signal?: AbortSignal) => api<MemberProfile>(`/community/members/${enc(id)}`, { signal }),
  followList: (id: string, list: 'followers' | 'following', page = 1, signal?: AbortSignal) =>
    api<{ members: MemberSummary[]; page: number; total: number; hasMore: boolean }>(`/community/members/${enc(id)}/${list}?page=${page}`, { signal }),
  follow: (id: string, on: boolean) => api<{ following: boolean; followers: number }>(`/community/members/${enc(id)}/follow`, { method: on ? 'PUT' : 'DELETE' }),
  myProjects: (signal?: AbortSignal) => api<{ projects: SharedProject[] }>('/community/my-projects', { signal }),
  report: (targetType: 'post' | 'comment', targetId: string, reason: ReportReason, details: string) =>
    api<{ reported: boolean; held: boolean }>('/community/reports', { method: 'POST', body: { targetType, targetId, reason, details } }),
  reportQueue: (status: 'open' | 'actioned' | 'dismissed', type: 'post' | 'comment' | '' = '', signal?: AbortSignal) =>
    api<{ items: ReportItem[] }>(`/admin/community/reports?status=${status}${type ? `&type=${type}` : ''}`, { signal }),
  moderate: (targetType: 'post' | 'comment', targetId: string, action: 'hide' | 'remove' | 'restore' | 'dismiss', note = '') =>
    api<{ status: string; reportsResolved: number }>('/admin/community/moderate', { method: 'POST', body: { targetType, targetId, action, note } }),
}

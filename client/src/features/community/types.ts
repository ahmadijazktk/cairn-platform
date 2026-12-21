/** Shapes returned by the API (server/src/modules/community). */

export type PostType = 'discussion' | 'question' | 'showcase' | 'update' | 'advice'
export type ReactionKind = 'helpful' | 'insightful' | 'celebrate'
export type Reactions = Record<ReactionKind, number>
export type ContentStatus = 'visible' | 'hidden' | 'removed'

export interface CareerRef {
  slug: string
  title: string
}

export interface Author {
  id: string
  name: string
  avatarUrl: string | null
  career: CareerRef | null
}

export interface SharedProject {
  id: string
  title: string
  description: string
  repoUrl: string | null
  liveUrl: string | null
  technologies: string[]
  imageUrl: string | null
  project: { slug: string; title: string } | null
}

/** An image attached to a post or reply. URLs are resized copies served by the image host. */
export interface Attachment {
  id: string
  url: string
  thumbUrl: string
  width: number
  height: number
  mimeType: string
  size: number
  name: string
}

export interface ImageStatus {
  available: boolean
  maxBytes: number
  maxPerPost: number
  maxPerComment: number
  types: string[]
}

interface PostBase {
  id: string
  images: Attachment[]
  type: PostType
  title: string
  career: CareerRef | null
  tags: string[]
  repoUrl: string | null
  liveUrl: string | null
  project: SharedProject | null
  author: Author
  reactions: Reactions
  myReactions: ReactionKind[]
  bookmarked: boolean
  commentCount: number
  answered: boolean
  acceptedCommentId: string | null
  status: ContentStatus
  moderationNote: string | null
  isMine: boolean
  createdAt: string
  editedAt: string | null
  lastActivityAt: string
}

export interface PostSummary extends PostBase {
  excerpt: string
  hasCode: boolean
}

export interface Post extends PostBase {
  body: string
}

export interface FeedPage {
  posts: PostSummary[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface Comment {
  id: string
  parentId: string | null
  author: Author | null
  replyTo: { id: string; name: string } | null
  body: string | null
  images: Attachment[]
  placeholder: 'deleted' | 'hidden' | 'removed' | null
  status: ContentStatus
  reactions: Reactions
  myReactions: ReactionKind[]
  isMine: boolean
  accepted: boolean
  createdAt: string
  editedAt: string | null
  replies?: Comment[]
}

export interface Space {
  slug: string
  title: string
  posts: number
  questions: number
  latestAt: string | null
}

export interface MemberSummary extends Author {
  isFollowing: boolean
  isMe: boolean
}

export interface MemberProfile {
  member: Author & { joinedAt: string }
  isMe: boolean
  isFollowing: boolean
  followsYou: boolean
  counts: { followers: number; following: number; posts: number }
  publicProfile: {
    handle: string
    headline: string
    bio: string
    skills: string[]
    links: { github: string | null; linkedin: string | null }
    projects: SharedProject[]
  } | null
}

export interface PostInput {
  type: PostType
  title: string
  body: string
  career: string | null
  tags: string[]
  repoUrl: string | null
  liveUrl: string | null
  projectId: string | null
  images: string[]
}

export type ReportReason = 'spam' | 'harassment' | 'hate' | 'inappropriate' | 'misinformation' | 'off-topic' | 'other'

export interface ReportItem {
  targetType: 'post' | 'comment'
  targetId: string
  postId: string | null
  title: string | null
  excerpt: string | null
  images: Attachment[]
  contentStatus: ContentStatus | 'deleted'
  /** The author's account as moderators see it: real name and state, plus how often they were reported before. */
  author: {
    id: string
    name: string
    accountStatus: 'active' | 'suspended' | 'deleted'
    role: 'learner' | 'moderator' | 'admin' | null
    history: { reports: number; actioned: number }
  }
  reports: Array<{ id: string; reason: ReportReason; details: string; reporter: string; createdAt: string }>
  /** Set once a moderator decided. */
  resolution: { action: 'hide' | 'remove' | 'restore' | 'dismiss' | null; note: string | null; by: string | null; at: string } | null
  latestAt: string
}

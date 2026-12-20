import {
  BookOpen,
  CirclePlay,
  CodeXml,
  Compass,
  FileText,
  GraduationCap,
  type LucideIcon,
  MousePointerClick,
  Newspaper,
} from 'lucide-react'
import type { ResourceType } from './types'

export const typeIcons: Record<ResourceType, LucideIcon> = {
  documentation: FileText,
  course: GraduationCap,
  video: CirclePlay,
  article: Newspaper,
  interactive: MousePointerClick,
  practice: CodeXml,
  book: BookOpen,
  guide: Compass,
}

export const typeTones: Record<ResourceType, 'accent' | 'lavender' | 'ink' | 'neutral'> = {
  documentation: 'neutral',
  course: 'accent',
  video: 'lavender',
  article: 'neutral',
  interactive: 'accent',
  practice: 'ink',
  book: 'neutral',
  guide: 'lavender',
}

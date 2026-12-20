import { api } from '@/lib/api'
import type { CourseDetail, CoursePage, CourseProgress, Enrollment } from './types'

const enc = encodeURIComponent
type Progress = { progress: CourseProgress }
const pick = (res: Progress) => res.progress

export const coursesApi = {
  /** `query` is a URLSearchParams string: q, path, level, price, page, pageSize. */
  list: (query: string, signal?: AbortSignal) => api<CoursePage>(`/courses${query ? `?${query}` : ''}`, { signal }),
  detail: (slug: string, signal?: AbortSignal) =>
    api<{ course: CourseDetail }>(`/courses/${enc(slug)}`, { signal }).then((res) => res.course),
  progress: (slug: string, signal?: AbortSignal) => api<Progress>(`/courses/${enc(slug)}/progress`, { signal }).then(pick),
  enroll: (slug: string) => api<Progress>(`/courses/${enc(slug)}/enrollment`, { method: 'PUT' }).then(pick),
  unenroll: (slug: string) => api<Progress>(`/courses/${enc(slug)}/enrollment`, { method: 'DELETE' }).then(pick),
  completeLesson: (slug: string, lessonKey: string) =>
    api<Progress>(`/courses/${enc(slug)}/lessons/${enc(lessonKey)}/completion`, { method: 'PUT' }).then(pick),
  uncompleteLesson: (slug: string, lessonKey: string) =>
    api<Progress>(`/courses/${enc(slug)}/lessons/${enc(lessonKey)}/completion`, { method: 'DELETE' }).then(pick),
  enrollments: (signal?: AbortSignal) =>
    api<{ enrollments: Enrollment[] }>('/enrollments', { signal }).then((res) => res.enrollments),
}

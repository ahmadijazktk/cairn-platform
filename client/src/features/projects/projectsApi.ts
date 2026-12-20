import { api } from '@/lib/api'
import type {
  MyProject,
  MyProjectState,
  ProjectDetail,
  ProjectImage,
  ProjectList,
  ProjectStatus,
  RoadmapProjects,
  Submission,
  SubmissionInput,
} from './types'

const enc = encodeURIComponent

export const projectsApi = {
  /** `query` is a URLSearchParams string: q, path, level, tech, page, pageSize. */
  list: (query: string, signal?: AbortSignal) => api<ProjectList>(`/projects${query ? `?${query}` : ''}`, { signal }),
  detail: (slug: string, signal?: AbortSignal) => api<{ project: ProjectDetail; mine: MyProjectState | null }>(`/projects/${enc(slug)}`, { signal }),
  roadmap: (career: string, signal?: AbortSignal) => api<RoadmapProjects>(`/projects/roadmap/${enc(career)}`, { signal }),

  addToWorkspace: (slug: string, start: boolean) =>
    api<{ mine: MyProjectState }>(`/projects/${enc(slug)}/workspace`, { method: 'POST', body: { start } }),
  mine: (signal?: AbortSignal) => api<{ projects: MyProject[] }>('/my-projects', { signal }),
  setStatus: (slug: string, status: ProjectStatus) =>
    api<{ mine: MyProjectState }>(`/my-projects/${enc(slug)}/status`, { method: 'PATCH', body: { status } }),
  setTask: (slug: string, taskKey: string, done: boolean) =>
    api<{ mine: MyProjectState }>(`/my-projects/${enc(slug)}/tasks/${enc(taskKey)}`, { method: done ? 'PUT' : 'DELETE' }),
  remove: (slug: string) => api<void>(`/my-projects/${enc(slug)}`, { method: 'DELETE' }),

  submission: (slug: string, signal?: AbortSignal) => api<{ submission: Submission | null }>(`/my-projects/${enc(slug)}/submission`, { signal }),
  saveSubmission: (slug: string, input: SubmissionInput) =>
    api<{ submission: Submission }>(`/my-projects/${enc(slug)}/submission`, { method: 'PUT', body: input }),
  submissions: (signal?: AbortSignal) => api<{ submissions: Array<Submission & { inPortfolio: boolean }> }>('/submissions', { signal }),

  uploadImage: (file: File) => {
    const body = new FormData()
    body.append('image', file)
    return api<{ image: ProjectImage }>('/project-images', { method: 'POST', body })
  },
}

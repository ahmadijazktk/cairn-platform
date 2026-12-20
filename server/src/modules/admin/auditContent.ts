import type { NextFunction, Request, Response } from 'express'
import { recordAudit } from '../audit/audit.service.js'

const verbs: Record<string, string> = { POST: 'create', PATCH: 'update', PUT: 'set', DELETE: 'delete' }
const singular = (word: string) => (word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.endsWith('s') ? word.slice(0, -1) : word)

/**
 * Records every successful content change made through the admin API:
 * `/courses/intro-js/modules/m1` + PATCH becomes action "course.module.update"
 * on target course "intro-js". Only field names are stored, plus the new
 * publication status when one is set, never the content itself.
 */
export function auditContentChanges(req: Request, res: Response, next: NextFunction) {
  const verb = verbs[req.method]
  if (!verb) return next()
  // Written before the response is sent: serverless hosts may freeze the process right after it.
  const send = res.json.bind(res)
  res.json = (payload: unknown) => {
    if (res.statusCode >= 400 || !req.auth) return send(payload)
    // Paths are taken from the admin root, so /careers/x/roadmap reads the same from any sub-router.
    const segments = `${req.baseUrl}${req.path}`.replace(/^\/api\/admin/, '').split('/').filter(Boolean)
    const [collection = 'content', id = '', ...rest] = segments
    const parts = rest.filter((_, i) => i % 2 === 0).map(singular)
    const body = (req.body ?? {}) as Record<string, unknown>
    recordAudit(req.auth.user, {
      action: [singular(collection), ...parts, verb].join('.'),
      targetType: singular(collection),
      targetId: id || '-',
      metadata: {
        path: `${req.baseUrl}${req.path}`.slice(0, 200),
        fields: typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).slice(0, 30) : [],
        ...(typeof body.status === 'string' && { status: body.status }),
      },
    })
      .catch((error: unknown) => console.error('[audit] Could not record a content change:', error))
      .finally(() => send(payload))
    return res
  }
  next()
}

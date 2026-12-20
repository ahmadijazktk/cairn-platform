import { type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { parse } from '../../lib/validate.js'
import { getAuth, requireAuth } from '../../middleware/auth.js'
import { CareerPathModel } from '../careers/careerPath.model.js'
import { type CareerRecord, serializeSummary } from '../careers/careers.service.js'
import { listEnrollments } from '../courses/courses.service.js'
import { primarySummary } from '../careers/progress.service.js'
import { todaySchema } from '../learning/learning.schemas.js'
import { latestResult } from '../discovery/discovery.service.js'
import { learningSummary } from '../learning/learning.service.js'
import { accountabilitySummary } from '../learning/tracking.service.js'
import { latestNotifications, unreadCount } from '../notifications/notifications.service.js'
import { PartnershipModel } from '../partners/partnership.model.js'
import { projectDashboard } from '../projects/projects.service.js'
import { quizDashboard } from '../quizzes/quizzes.service.js'
import { bookmarkSummary } from '../resources/resources.service.js'
import { serializeUser } from '../users/user.serializer.js'

const querySchema = z.object({ today: todaySchema })

/**
 * One request loads the whole dashboard for the signed-in user: their account
 * and profile, their primary career and roadmap progress, and a learning
 * summary built from their own study sessions, their enrolled courses, their saved resources and
 * their quiz results and their projects.
 */
export const dashboardRouter = Router()

dashboardRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const { today } = parse(querySchema, req.query)
  const { user } = getAuth(req)
  const careerDoc = user.profile.careerPath ? await CareerPathModel.findOne({ slug: user.profile.careerPath }).lean<CareerRecord>() : null

  const [learning, roadmap, enrollments, saved, quizzes, projects, discovery, accountability, unread, recentNotifications, partners, partnerRequests] = await Promise.all([
    learningSummary(user, today),
    careerDoc ? primarySummary(user) : null,
    listEnrollments(user._id),
    bookmarkSummary(user._id),
    quizDashboard(user._id, careerDoc ? careerDoc.slug : null),
    projectDashboard(user._id, careerDoc ? careerDoc.slug : null),
    latestResult(user._id),
    accountabilitySummary(user),
    unreadCount(user._id),
    latestNotifications(user._id, 3),
    PartnershipModel.countDocuments({ status: 'active', $or: [{ requester: user._id }, { recipient: user._id }] }),
    PartnershipModel.countDocuments({ status: 'pending', recipient: user._id }),
  ])
  res.json({
    user: serializeUser(user),
    career: careerDoc ? serializeSummary(careerDoc, null) : null,
    roadmap,
    learning,
    courses: { count: enrollments.length, recent: enrollments.slice(0, 3) },
    saved,
    discovery,
    quizzes,
    projects,
    accountability: { ...accountability, partners: { active: partners, incoming: partnerRequests } },
    notifications: { unread, recent: recentNotifications },
  })
})

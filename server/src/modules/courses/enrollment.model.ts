import { model, Schema } from 'mongoose'

/**
 * A learner's enrollment in a course. Only what the learner did is stored:
 * the lesson keys they marked complete and when. Progress is calculated from
 * the course's current lessons when read, so a removed lesson simply stops
 * counting. Lessons live on other sites, so completion is always marked by
 * the learner; CAIRN never assumes it.
 */
const lessonCompletionSchema = new Schema(
  {
    lessonKey: { type: String, required: true },
    completedAt: { type: Date, required: true },
  },
  { _id: false },
)

const enrollmentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    completedLessons: { type: [lessonCompletionSchema], default: [] },
    lastLessonKey: { type: String, default: null },
    lastActivityAt: { type: Date, default: null },
  },
  { timestamps: true },
)

enrollmentSchema.index({ user: 1, course: 1 }, { unique: true })
enrollmentSchema.index({ user: 1, lastActivityAt: -1 })
enrollmentSchema.index({ course: 1 })

export const EnrollmentModel = model('CourseEnrollment', enrollmentSchema)

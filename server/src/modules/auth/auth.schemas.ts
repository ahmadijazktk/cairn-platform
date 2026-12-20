import { z } from 'zod'
import { careerPathSlugs } from '../../config/catalog.js'

export const emailSchema = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email address.')
  .max(254, 'That email address is too long.')
  .pipe(z.email({ error: 'Enter a valid email address.' }))

/**
 * At least 8 characters with a letter and a number. bcrypt only reads the
 * first 72 bytes, so longer passwords are refused rather than silently cut.
 */
export const newPasswordSchema = z
  .string({ error: 'Enter a password.' })
  .min(8, 'Use at least 8 characters.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Use 72 characters or fewer.')
  .refine((value) => /\p{L}/u.test(value), 'Include at least one letter.')
  .refine((value) => /\p{N}/u.test(value), 'Include at least one number.')

const fullNameSchema = z
  .string({ error: 'Enter your name.' })
  .trim()
  .min(2, 'Enter your full name.')
  .max(80, 'Use 80 characters or fewer.')

const optionalCareerPath = z
  .union([z.enum(careerPathSlugs), z.literal(''), z.null()])
  .optional()
  .transform((value) => value || null)

export const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string({ error: 'Confirm your password.' }).min(1, 'Confirm your password.'),
    careerPath: optionalCareerPath,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match.',
  })

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(200),
})

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ error: 'This reset link is invalid.' })
      .regex(/^[a-f0-9]{64}$/, 'This reset link is invalid.'),
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match.',
  })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Enter your current password.' }).min(1, 'Enter your current password.'),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match.',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    error: 'Choose a password different from your current one.',
  })

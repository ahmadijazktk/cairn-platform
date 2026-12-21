import { existsSync } from 'node:fs'
import { z } from 'zod'

// Load .env when present (Node's built-in loader; no dotenv dependency).
// Variables already set in the real environment take precedence.
if (existsSync('.env')) process.loadEnvFile('.env')

// Automated tests must never reach a real AI provider or spend its quota:
// drop any AI or image-storage credentials picked up from .env. Tests that need a provider
// point these at a local stand-in themselves.
if (process.env.NODE_ENV === 'test') {
  for (const key of Object.keys(process.env)) if (/^(AI_|GEMINI_|GOOGLE_API_KEY$|CLOUDINARY_)/.test(key)) delete process.env[key]
}

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173')
    .transform((value) => value.split(',').map((url) => url.trim().replace(/\/$/, '')).filter(Boolean))
    .pipe(z.array(z.url({ error: 'CLIENT_URL must be a URL or a comma-separated list of URLs' })).min(1)),
  COOKIE_SECURE: booleanString,
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: booleanString,
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('CAIRN <no-reply@localhost>'),
  CRON_SECRET: z.string().min(16, 'CRON_SECRET must be at least 16 characters').optional(),
  REMINDER_SWEEP_MINUTES: z.coerce.number().int().min(0).max(1440).default(0),
})

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
  console.error(`Invalid server configuration. Check your .env file (see .env.example):\n${problems.join('\n')}`)
  process.exit(1)
}

const raw = parsed.data

if (raw.JWT_SECRET === 'replace-with-a-long-random-secret' && raw.NODE_ENV === 'production') {
  console.error('JWT_SECRET is still the example value. Set a real secret before running in production.')
  process.exit(1)
}

const isProduction = raw.NODE_ENV === 'production'

export const env = {
  nodeEnv: raw.NODE_ENV,
  isProduction,
  isTest: raw.NODE_ENV === 'test',
  port: raw.PORT,
  mongoUri: raw.MONGODB_URI,
  jwtSecret: raw.JWT_SECRET,
  sessionTtlMs: raw.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  /** Where links in emails point. */
  clientUrl: raw.CLIENT_URL[0],
  /** Origins allowed to call the API with credentials. */
  allowedOrigins: raw.CLIENT_URL,
  cookie: {
    secure: raw.COOKIE_SECURE ?? isProduction,
    sameSite: raw.COOKIE_SAMESITE,
  },
  trustProxy: raw.TRUST_PROXY,
  /** Lets a scheduler call /api/jobs/reminders. Unset: that endpoint does not exist. */
  cronSecret: raw.CRON_SECRET ?? null,
  /** On a long-running server, run the reminder sweep in-process every N minutes (0 = off). */
  reminderSweepMinutes: raw.REMINDER_SWEEP_MINUTES,
  smtp: raw.SMTP_HOST
    ? {
        host: raw.SMTP_HOST,
        port: raw.SMTP_PORT,
        secure: raw.SMTP_SECURE ?? raw.SMTP_PORT === 465,
        user: raw.SMTP_USER,
        pass: raw.SMTP_PASS,
        from: raw.EMAIL_FROM,
      }
    : null,
} as const

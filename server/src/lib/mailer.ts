import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

/** True when SMTP is configured, so emails really leave the server. */
export const emailDeliveryEnabled = env.smtp !== null

const transport = env.smtp
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null

interface Message {
  to: string
  subject: string
  text: string
  html: string
}

/**
 * Sends an email through the configured SMTP server. Without SMTP nothing is
 * sent: in development the message is written to the log so the flow can be
 * tested locally; in production only a warning is logged.
 */
export async function sendEmail(message: Message) {
  if (transport && env.smtp) {
    await transport.sendMail({ from: env.smtp.from, ...message })
    return true
  }

  if (env.isProduction) {
    console.warn(`[mail] SMTP is not configured; an email to a user was not sent ("${message.subject}").`)
  } else if (!env.isTest) {
    console.info(
      `\n[mail] SMTP is not configured, so this email was NOT sent. Development copy:\n` +
        `  To: ${message.to}\n  Subject: ${message.subject}\n\n${message.text}\n`,
    )
  }
  return false
}

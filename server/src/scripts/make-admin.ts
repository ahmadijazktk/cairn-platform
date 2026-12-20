/**
 * Grants (or with --revoke, removes) the admin role for an existing account.
 * There is no way to become an admin through the API.
 *
 *   npm run make-admin -- someone@example.com
 *   npm run make-admin -- someone@example.com --revoke
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { UserModel } from '../modules/users/user.model.js'

const args = process.argv.slice(2)
const email = args.find((a) => !a.startsWith('--'))?.trim().toLowerCase()
const role = args.includes('--revoke') ? 'learner' : 'admin'

if (!email) {
  console.error('Usage: npm run make-admin -- <email> [--revoke]')
  process.exit(1)
}

try {
  await connectDatabase()
  const user = await UserModel.findOneAndUpdate({ email }, { $set: { role } }, { returnDocument: 'after' })
  if (!user) {
    console.error('No account uses that email address. The person must sign up first.')
    process.exitCode = 1
  } else {
    console.info(`${email} is now ${role === 'admin' ? 'an admin' : 'a learner'}. They need to sign in again for it to apply.`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}

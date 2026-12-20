/**
 * Sets the role of an existing account. This script, run by someone with
 * server and database access, is the only way to create the first admin:
 * there is no sign-up or API route that grants a role to oneself. After that,
 * admins can change roles in the admin dashboard.
 *
 *   npm run --silent make-admin -- someone@example.com                    (admin)
 *   npm run --silent make-admin -- someone@example.com --role moderator
 *   npm run --silent make-admin -- someone@example.com --revoke           (back to learner)
 *
 * Every change is written to the audit log with no actor ("Server script").
 * --silent stops npm from echoing the command line, which includes the email.
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { recordAudit } from '../modules/audit/audit.service.js'
import { type Role, roles } from '../modules/users/roles.js'
import { UserModel } from '../modules/users/user.model.js'

const args = process.argv.slice(2)
const email = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--role')?.trim().toLowerCase()
const roleArg = args.includes('--revoke') ? 'learner' : (args[args.indexOf('--role') + 1] ?? 'admin')
const role = args.includes('--role') || args.includes('--revoke') ? roleArg : 'admin'

if (!email || !(roles as readonly string[]).includes(role)) {
  console.error(`Usage: npm run --silent make-admin -- <email> [--role ${roles.join('|')}] [--revoke]`)
  process.exit(1)
}

try {
  await connectDatabase(undefined, { syncIndexes: false })
  const user = await UserModel.findOne({ email })
  if (!user) {
    console.error('No account uses that email address. The person must sign up first.')
    process.exitCode = 1
  } else if (user.role === role) {
    console.info(`That account already has the ${role} role. Nothing changed.`)
  } else {
    if (user.role === 'admin' && (await UserModel.countDocuments({ role: 'admin', status: 'active', _id: { $ne: user._id } })) === 0) {
      console.error('This is the only active admin. Make someone else an admin first.')
      process.exitCode = 1
    } else {
      const from = user.role
      user.role = role as Role
      await user.save()
      await recordAudit(null, { action: 'user.role.changed', targetType: 'user', targetId: user._id, metadata: { from, to: role, via: 'make-admin script' } })
      console.info(`Done: that account now has the ${role} role. The change applies on their next request.`)
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}

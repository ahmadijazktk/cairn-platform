/**
 * The curated learning library: resources grouped by field, and courses.
 * Display order inside the library follows the order here.
 */
import { courseContent } from './courses.js'
import cloudDevops from './resources/cloud-devops.js'
import dataAi from './resources/data-ai.js'
import design from './resources/design.js'
import games from './resources/games.js'
import mobile from './resources/mobile.js'
import programming from './resources/programming.js'
import security from './resources/security.js'
import testing from './resources/testing.js'
import web from './resources/web.js'
import type { ResourceContent } from './types.js'

export const resourceContent: ResourceContent[] = [
  ...web,
  ...programming,
  ...mobile,
  ...design,
  ...dataAi,
  ...security,
  ...cloudDevops,
  ...testing,
  ...games,
]

export { courseContent }

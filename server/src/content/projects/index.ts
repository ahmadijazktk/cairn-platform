/**
 * CAIRN's curated practical projects, in display order (by career, then level).
 * Synced to MongoDB by src/modules/projects/project.sync.ts after validation.
 */
import { batchPipeline, analyticsWarehouse, housePricePredictor, ragAssistant, salesAnalysis, abTestAnalysis } from './data.js'
import {
  cicdPipeline,
  kubernetesDeployment,
  securityHomeLab,
  staticSiteAws,
  testPlanProject,
  threeTierCloud,
  uiAutomationSuite,
  webVulnAssessment,
} from './infrastructure.js'
import { appRedesign, arcadeGame, connectedMobileApp, designSystemProject, habitTrackerMobile, verticalSlice } from './product.js'
import type { ProjectContent } from './types.js'
import {
  crudRestApi,
  fullStackAuthApp,
  fullStackRealtimeChat,
  fullStackTaskManager,
  interactiveJsApp,
  productionApi,
  reactApiApp,
  responsiveLandingPage,
} from './web.js'

export const projectContent: ProjectContent[] = [
  responsiveLandingPage,
  interactiveJsApp,
  reactApiApp,
  crudRestApi,
  productionApi,
  fullStackAuthApp,
  fullStackTaskManager,
  fullStackRealtimeChat,
  habitTrackerMobile,
  connectedMobileApp,
  appRedesign,
  designSystemProject,
  housePricePredictor,
  ragAssistant,
  salesAnalysis,
  abTestAnalysis,
  batchPipeline,
  analyticsWarehouse,
  securityHomeLab,
  webVulnAssessment,
  staticSiteAws,
  threeTierCloud,
  cicdPipeline,
  kubernetesDeployment,
  testPlanProject,
  uiAutomationSuite,
  arcadeGame,
  verticalSlice,
]

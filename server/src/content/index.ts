/**
 * Every career path in display order. Each lives in careers/<slug>/ as a
 * profile (what the career is) and a roadmap (how to learn it).
 */
import type { CareerContent } from './types.js'
import aiMachineLearningProfile from './careers/ai-machine-learning/profile.js'
import aiMachineLearningRoadmap from './careers/ai-machine-learning/roadmap.js'
import backendDevelopmentProfile from './careers/backend-development/profile.js'
import backendDevelopmentRoadmap from './careers/backend-development/roadmap.js'
import cloudComputingProfile from './careers/cloud-computing/profile.js'
import cloudComputingRoadmap from './careers/cloud-computing/roadmap.js'
import cybersecurityProfile from './careers/cybersecurity/profile.js'
import cybersecurityRoadmap from './careers/cybersecurity/roadmap.js'
import dataEngineeringProfile from './careers/data-engineering/profile.js'
import dataEngineeringRoadmap from './careers/data-engineering/roadmap.js'
import dataScienceProfile from './careers/data-science/profile.js'
import dataScienceRoadmap from './careers/data-science/roadmap.js'
import devopsProfile from './careers/devops/profile.js'
import devopsRoadmap from './careers/devops/roadmap.js'
import frontendDevelopmentProfile from './careers/frontend-development/profile.js'
import frontendDevelopmentRoadmap from './careers/frontend-development/roadmap.js'
import fullStackDevelopmentProfile from './careers/full-stack-development/profile.js'
import fullStackDevelopmentRoadmap from './careers/full-stack-development/roadmap.js'
import gameDevelopmentProfile from './careers/game-development/profile.js'
import gameDevelopmentRoadmap from './careers/game-development/roadmap.js'
import mobileAppDevelopmentProfile from './careers/mobile-app-development/profile.js'
import mobileAppDevelopmentRoadmap from './careers/mobile-app-development/roadmap.js'
import qaSoftwareTestingProfile from './careers/qa-software-testing/profile.js'
import qaSoftwareTestingRoadmap from './careers/qa-software-testing/roadmap.js'
import uiUxDesignProfile from './careers/ui-ux-design/profile.js'
import uiUxDesignRoadmap from './careers/ui-ux-design/roadmap.js'

export const careerContent: CareerContent[] = [
  { ...frontendDevelopmentProfile, roadmap: frontendDevelopmentRoadmap },
  { ...backendDevelopmentProfile, roadmap: backendDevelopmentRoadmap },
  { ...fullStackDevelopmentProfile, roadmap: fullStackDevelopmentRoadmap },
  { ...mobileAppDevelopmentProfile, roadmap: mobileAppDevelopmentRoadmap },
  { ...uiUxDesignProfile, roadmap: uiUxDesignRoadmap },
  { ...aiMachineLearningProfile, roadmap: aiMachineLearningRoadmap },
  { ...dataScienceProfile, roadmap: dataScienceRoadmap },
  { ...dataEngineeringProfile, roadmap: dataEngineeringRoadmap },
  { ...cybersecurityProfile, roadmap: cybersecurityRoadmap },
  { ...cloudComputingProfile, roadmap: cloudComputingRoadmap },
  { ...devopsProfile, roadmap: devopsRoadmap },
  { ...qaSoftwareTestingProfile, roadmap: qaSoftwareTestingRoadmap },
  { ...gameDevelopmentProfile, roadmap: gameDevelopmentRoadmap },
]

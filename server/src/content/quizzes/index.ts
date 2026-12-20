/**
 * CAIRN's curated quizzes, in display order. Synced to MongoDB by
 * src/modules/quizzes/quiz.sync.ts after validation.
 */
import { gitBasics, mongodbBasics, nodeExpress, programmingFundamentals, sqlFundamentals } from './backend.js'
import {
  dockerContainers,
  mlConcepts,
  pythonBasics,
  securityFundamentals,
  testingFoundations,
  uxResearch,
  webSecurity,
} from './careers.js'
import type { QuizContent } from './types.js'
import { asyncJavascript, frontendWebFoundationsStage, htmlCss, javascriptFundamentals, reactFundamentals } from './web.js'

export const quizContent: QuizContent[] = [
  programmingFundamentals,
  htmlCss,
  frontendWebFoundationsStage,
  javascriptFundamentals,
  asyncJavascript,
  reactFundamentals,
  gitBasics,
  nodeExpress,
  sqlFundamentals,
  mongodbBasics,
  webSecurity,
  pythonBasics,
  mlConcepts,
  securityFundamentals,
  dockerContainers,
  testingFoundations,
  uxResearch,
]

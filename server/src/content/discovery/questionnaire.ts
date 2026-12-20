import type { CareerPathSlug } from '../../config/catalog.js'

/**
 * The career discovery questionnaire. Each option may carry weights towards
 * career paths; the scorer adds them up to shortlist careers before the AI
 * explains them. Weights are editorial judgements, not a validated aptitude
 * test, and the results page says so.
 *
 * Change the questions? Bump `questionnaireVersion`: stored assessments keep
 * the version they were taken with, and results keep their own snapshot.
 */
export const questionnaireVersion = 1

type Alias = 'fe' | 'be' | 'fs' | 'mob' | 'ux' | 'ai' | 'ds' | 'de' | 'sec' | 'cloud' | 'ops' | 'qa' | 'game'
const slugOf: Record<Alias, CareerPathSlug> = {
  fe: 'frontend-development',
  be: 'backend-development',
  fs: 'full-stack-development',
  mob: 'mobile-app-development',
  ux: 'ui-ux-design',
  ai: 'ai-machine-learning',
  ds: 'data-science',
  de: 'data-engineering',
  sec: 'cybersecurity',
  cloud: 'cloud-computing',
  ops: 'devops',
  qa: 'qa-software-testing',
  game: 'game-development',
}

export interface QuestionOption {
  value: string
  label: string
  description?: string
  weights: Partial<Record<CareerPathSlug, number>>
}

export interface Question {
  key: string
  type: 'single' | 'multi' | 'text'
  prompt: string
  help?: string
  options: QuestionOption[]
  /** For multi: how many may be chosen. */
  min?: number
  max?: number
  /** For text. */
  maxLength?: number
  required: boolean
}

export interface QuestionStep {
  key: string
  title: string
  intro: string
  questions: Question[]
}

const o = (value: string, label: string, weights: Partial<Record<Alias, number>> = {}, description?: string): QuestionOption => ({
  value,
  label,
  description,
  weights: Object.fromEntries(Object.entries(weights).map(([alias, w]) => [slugOf[alias as Alias], w])),
})

export const questionnaire: QuestionStep[] = [
  {
    key: 'interests',
    title: 'What interests you',
    intro: 'There are no right answers. Pick what genuinely draws you in, not what sounds impressive.',
    questions: [
      {
        key: 'interests',
        type: 'multi',
        prompt: 'Which parts of technology draw you in?',
        help: 'Choose up to four.',
        min: 1,
        max: 4,
        required: true,
        options: [
          o('visual', 'How things look and feel', { ux: 3, fe: 3, mob: 1, game: 1 }),
          o('interfaces', 'Building apps people click and tap', { fe: 3, mob: 3, fs: 2 }),
          o('logic', 'Writing the logic behind the scenes', { be: 3, fs: 2, game: 1 }),
          o('data', 'Working with data and numbers', { ds: 3, de: 3, ai: 2 }),
          o('intelligent', 'Machine learning and intelligent systems', { ai: 3, ds: 2 }),
          o('infrastructure', 'Servers, networks and infrastructure', { cloud: 3, ops: 3, sec: 1, de: 1 }),
          o('security', 'Security and how systems get attacked', { sec: 3, cloud: 1, qa: 1 }),
          o('games', 'Games and interactive worlds', { game: 3, fe: 1 }),
          o('quality', 'Making sure software really works', { qa: 3, ops: 1, sec: 1 }),
          o('automation', 'Automating repetitive work', { ops: 3, de: 2, qa: 2, be: 1 }),
        ],
      },
      {
        key: 'problems',
        type: 'multi',
        prompt: 'Which of these problems would you most enjoy solving?',
        help: 'Choose up to three.',
        min: 1,
        max: 3,
        required: true,
        options: [
          o('usability', 'Making a confusing screen easy to use', { ux: 3, fe: 2, mob: 1 }),
          o('performance', 'Making a slow system fast and reliable', { be: 2, ops: 2, cloud: 2, de: 1 }),
          o('patterns', 'Finding the story hidden in a dataset', { ds: 3, ai: 1, de: 1 }),
          o('predict', 'Teaching a program to recognise or predict things', { ai: 3, ds: 1 }),
          o('protect', 'Working out how someone could break in', { sec: 3, qa: 1 }),
          o('pipeline', 'Moving and cleaning large amounts of data', { de: 3, ds: 1, be: 1 }),
          o('product', 'Turning an idea into a complete working product', { fs: 3, mob: 2, fe: 1, be: 1, game: 1 }),
          o('bugs', 'Tracking down why something fails', { qa: 3, be: 1, ops: 1, sec: 1 }),
          o('worlds', 'Designing the rules and feel of a game', { game: 3, ux: 1 }),
          o('scale', 'Keeping a service online for millions of people', { cloud: 3, ops: 2, be: 1 }),
        ],
      },
    ],
  },
  {
    key: 'experience',
    title: 'Where you are now',
    intro: 'This helps pitch the recommendation at the right level. Beginners are very welcome.',
    questions: [
      {
        key: 'experience',
        type: 'single',
        prompt: 'Which describes you best?',
        required: true,
        options: [
          o('beginner', 'Complete beginner', {}, 'I haven’t written code yet.'),
          o('some-programming', 'I know a little programming', {}, 'Tutorials or a short course.'),
          o('student', 'University student', {}, 'Studying computing or a related subject.'),
          o('self-taught', 'Self-taught developer', {}, 'I’ve built things on my own.'),
          o('professional', 'Working professional in another field', {}, 'Looking at a move into tech.'),
          o('developer', 'Experienced developer', {}, 'I already work in software.'),
        ],
      },
      {
        key: 'skills',
        type: 'multi',
        prompt: 'Which of these have you used, even a little?',
        help: 'Leave it empty if none apply yet. That’s completely fine.',
        min: 0,
        max: 20,
        required: false,
        options: [
          o('html-css', 'HTML and CSS', { fe: 2, ux: 1, fs: 1 }),
          o('javascript', 'JavaScript', { fe: 2, fs: 2, be: 1, mob: 1 }),
          o('typescript', 'TypeScript', { fe: 1, fs: 1, be: 1 }),
          o('python', 'Python', { ds: 2, ai: 2, de: 2, be: 1, sec: 1, ops: 1 }),
          o('java-kotlin', 'Java or Kotlin', { be: 1, mob: 2 }),
          o('swift', 'Swift', { mob: 3 }),
          o('csharp-cpp', 'C#, C or C++', { game: 3, be: 1 }),
          o('sql', 'SQL', { de: 2, ds: 2, be: 1 }),
          o('react', 'React', { fe: 2, fs: 2, mob: 1 }),
          o('node', 'Node.js', { be: 2, fs: 2 }),
          o('git', 'Git', { fs: 1, ops: 1 }),
          o('linux', 'The Linux command line', { ops: 2, cloud: 2, sec: 2 }),
          o('docker', 'Docker', { ops: 2, cloud: 2, de: 1 }),
          o('cloud', 'A cloud platform (AWS, Azure, GCP)', { cloud: 3, ops: 1 }),
          o('figma', 'Figma or another design tool', { ux: 3, fe: 1 }),
          o('spreadsheets', 'Excel or Google Sheets', { ds: 2, de: 1 }),
          o('statistics', 'Statistics', { ds: 3, ai: 2 }),
          o('networking', 'Networking basics', { sec: 2, cloud: 2 }),
          o('testing', 'Writing or running tests', { qa: 3 }),
          o('game-engine', 'Unity, Unreal or Godot', { game: 3 }),
        ],
      },
      {
        key: 'otherSkills',
        type: 'text',
        prompt: 'Anything else you can already do?',
        help: 'Optional. For example: “I edit videos” or “I manage a team’s spreadsheets”.',
        maxLength: 200,
        required: false,
        options: [],
      },
    ],
  },
  {
    key: 'work',
    title: 'How you like to work',
    intro: 'Pick the side you lean towards. “Both” is a perfectly good answer.',
    questions: [
      {
        key: 'layer',
        type: 'single',
        prompt: 'Which side of an app appeals to you more?',
        required: true,
        options: [
          o('front', 'What people see and use', { fe: 2, ux: 1, mob: 1 }),
          o('either', 'Both, ideally', { fs: 2 }),
          o('back', 'What runs behind it', { be: 2, de: 1, cloud: 1 }),
        ],
      },
      {
        key: 'focus',
        type: 'single',
        prompt: 'Do you lean towards visual or logical work?',
        required: true,
        options: [
          o('visual', 'Visual', { ux: 2, fe: 1, game: 1 }),
          o('both', 'A mix of both', { fs: 1, mob: 1, game: 1 }),
          o('logic', 'Logical', { be: 1, ds: 1, ai: 1, sec: 1 }),
        ],
      },
      {
        key: 'output',
        type: 'single',
        prompt: 'Would you rather build things or analyse them?',
        required: true,
        options: [
          o('build', 'Build products', { fe: 1, be: 1, fs: 1, mob: 1, game: 1 }),
          o('both', 'Some of each', {}),
          o('analyse', 'Analyse systems and data', { ds: 2, sec: 1, qa: 1, de: 1 }),
        ],
      },
      {
        key: 'approach',
        type: 'single',
        prompt: 'Research and experiments, or practical delivery?',
        required: true,
        options: [
          o('research', 'Research and experimentation', { ai: 2, ds: 1 }),
          o('mixed', 'A balance', {}),
          o('practical', 'Practical implementation', { ops: 1, fe: 1, be: 1, mob: 1, cloud: 1 }),
        ],
      },
      {
        key: 'collaboration',
        type: 'single',
        prompt: 'How do you prefer to work?',
        required: true,
        options: [o('independent', 'Mostly on my own'), o('mixed', 'A mix'), o('team', 'Closely with a team')],
      },
    ],
  },
  {
    key: 'goals',
    title: 'Your goals',
    intro: 'What you want from a tech career shapes where to start.',
    questions: [
      {
        key: 'goals',
        type: 'multi',
        prompt: 'What are you aiming for?',
        help: 'Choose up to three.',
        min: 1,
        max: 3,
        required: true,
        options: [
          o('first-job', 'My first software job'),
          o('internship', 'An internship'),
          o('freelance', 'Freelance work', { fe: 1, ux: 1, mob: 1, fs: 1 }),
          o('remote', 'Remote work for international companies'),
          o('career-change', 'A change of career'),
          o('advance', 'Moving up in my current tech career'),
          o('build-products', 'Building my own products or startup', { fs: 2, mob: 1, game: 1 }),
        ],
      },
    ],
  },
  {
    key: 'learning',
    title: 'How you learn',
    intro: 'Last step. This only affects the suggested starting point, not which careers suit you.',
    questions: [
      {
        key: 'learningStyle',
        type: 'single',
        prompt: 'How do you learn best?',
        required: true,
        options: [
          o('video', 'Watching videos'),
          o('reading', 'Reading documentation and articles'),
          o('projects', 'Building projects and figuring it out'),
          o('courses', 'Structured courses, step by step'),
        ],
      },
      {
        key: 'weeklyHours',
        type: 'single',
        prompt: 'How much time can you give each week?',
        required: true,
        options: [o('lt5', 'Under 5 hours'), o('5-10', '5 to 10 hours'), o('10-20', '10 to 20 hours'), o('20+', 'More than 20 hours')],
      },
      {
        key: 'shortTermGoal',
        type: 'text',
        prompt: 'What would you like to achieve in the next few months?',
        help: 'Optional.',
        maxLength: 300,
        required: false,
        options: [],
      },
      {
        key: 'longTermGoal',
        type: 'text',
        prompt: 'And in two or three years?',
        help: 'Optional.',
        maxLength: 300,
        required: false,
        options: [],
      },
    ],
  },
]

export const allQuestions = questionnaire.flatMap((step) => step.questions)
export const questionByKey = new Map(allQuestions.map((q) => [q.key, q]))

/**
 * Static marketing content for the landing page. Career paths and resources move
 * to the API in later phases; slugs here are kept stable for that migration.
 */
import {
  BookOpen,
  Brain,
  ChartLine,
  ChartNoAxesColumn,
  Cloud,
  CodeXml,
  Compass,
  Database,
  FolderGit2,
  Gamepad2,
  Heart,
  Layers,
  ListChecks,
  type LucideIcon,
  Map as MapIcon,
  Monitor,
  PenTool,
  Rocket,
  Server,
  ShieldCheck,
  Smartphone,
  Target,
  TestTube,
  Users,
  Zap,
} from 'lucide-react'

export interface CareerPathSummary {
  slug: string
  name: string
  summary: string
  skills: string[]
  icon: LucideIcon
}

export const featuredPaths: CareerPathSummary[] = [
  {
    slug: 'frontend-development',
    name: 'Frontend Development',
    summary: 'Build the interfaces people see and use, with care for accessibility and performance.',
    skills: ['HTML', 'CSS', 'JavaScript', 'React'],
    icon: Monitor,
  },
  {
    slug: 'backend-development',
    name: 'Backend Development',
    summary: 'Design the servers, APIs and data models that keep products running reliably.',
    skills: ['Node.js', 'APIs', 'SQL', 'Auth'],
    icon: Server,
  },
  {
    slug: 'full-stack-development',
    name: 'Full-Stack Development',
    summary: 'Own features end to end, from the database all the way to the browser.',
    skills: ['TypeScript', 'React', 'Node.js', 'MongoDB'],
    icon: Layers,
  },
  {
    slug: 'ui-ux-design',
    name: 'UI/UX Design',
    summary: 'Understand how people think, then shape products that feel obvious to use.',
    skills: ['Research', 'Figma', 'Prototyping', 'Systems'],
    icon: PenTool,
  },
  {
    slug: 'ai-machine-learning',
    name: 'AI & Machine Learning',
    summary: 'Train and apply models that learn from data to make useful predictions.',
    skills: ['Python', 'Statistics', 'PyTorch', 'MLOps'],
    icon: Brain,
  },
  {
    slug: 'cybersecurity',
    name: 'Cybersecurity',
    summary: 'Find weaknesses before attackers do, and protect the systems people rely on.',
    skills: ['Networking', 'Linux', 'Threat modelling'],
    icon: ShieldCheck,
  },
]

export const morePaths: Array<{ slug: string; name: string; icon: LucideIcon }> = [
  { slug: 'mobile-app-development', name: 'Mobile Apps', icon: Smartphone },
  { slug: 'data-science', name: 'Data Science', icon: ChartLine },
  { slug: 'data-engineering', name: 'Data Engineering', icon: Database },
  { slug: 'cloud-computing', name: 'Cloud Computing', icon: Cloud },
  { slug: 'devops', name: 'DevOps', icon: Rocket },
  { slug: 'qa-software-testing', name: 'QA & Testing', icon: TestTube },
  { slug: 'game-development', name: 'Game Development', icon: Gamepad2 },
]

export const assessmentDimensions: Array<{ term: string; detail: string; icon: LucideIcon }> = [
  { term: 'Interests', detail: 'The problems you enjoy spending time on.', icon: Heart },
  { term: 'Strengths', detail: 'How you like to think, build and solve.', icon: Zap },
  { term: 'Experience', detail: 'Where you are starting from, even zero.', icon: ChartNoAxesColumn },
  { term: 'Goals', detail: 'What you want and the time you have.', icon: Target },
]

export const sampleQuestion = {
  prompt: 'Which would you rather spend a free afternoon on?',
  options: [
    'Making a page look and feel just right',
    'Figuring out why a system is slow',
    'Finding patterns hidden in a dataset',
    'Working out how something could be broken into',
  ],
  selectedIndex: 0,
}

export interface Pillar {
  name: string
  title: string
  description: string
  icon: LucideIcon
}

export const pillars: Pillar[] = [
  {
    name: 'Discover',
    title: 'Find the career that fits you',
    description: 'A guided assessment matches your interests and strengths to technology careers, and explains why.',
    icon: Compass,
  },
  {
    name: 'Learn',
    title: 'Follow a roadmap built for you',
    description: 'Structured stages, curated resources, quizzes, practice and projects, paced to your time.',
    icon: BookOpen,
  },
  {
    name: 'Connect',
    title: 'Grow alongside other developers',
    description: 'Ask questions, share what you build and stay consistent with goals you control.',
    icon: Users,
  },
]

export const journeySteps: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'Take the assessment',
    description: 'Answer a few questions about what you enjoy and what you want. No experience needed.',
    icon: Compass,
  },
  {
    title: 'Get your roadmap',
    description: 'See your best-fit paths with reasons, then start a roadmap shaped around your time.',
    icon: MapIcon,
  },
  {
    title: 'Learn and keep going',
    description: 'Track progress, practise, build projects and learn alongside people on the same path.',
    icon: Rocket,
  },
]

export interface LearnFeature {
  title: string
  description: string
  icon: LucideIcon
}

export const learnFeatures: LearnFeature[] = [
  {
    title: 'Quizzes that find your gaps',
    description: 'Topic quizzes with explanations for every answer, and revision suggestions for weak spots.',
    icon: ListChecks,
  },
  {
    title: 'Coding and DSA practice',
    description: 'Problems organised by topic and difficulty, linked to the platforms where you solve them.',
    icon: CodeXml,
  },
  {
    title: 'Projects for your portfolio',
    description: 'Beginner to advanced briefs with clear requirements, so you build work worth showing.',
    icon: FolderGit2,
  },
  {
    title: 'Progress you can see',
    description: 'Lessons, quizzes and projects roll up into one clear view of how far you have come.',
    icon: ChartLine,
  },
]


export type ResourceCategory = 'Documentation' | 'Courses' | 'Practice'

export interface SampleResource {
  name: string
  url: string
  domain: string
  category: ResourceCategory
  type: string
  pricing: string
  level: string
}

/** Real, publicly available resources. Every entry links to its original source. */
export const sampleResources: SampleResource[] = [
  {
    name: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/',
    domain: 'developer.mozilla.org',
    category: 'Documentation',
    type: 'Documentation',
    pricing: 'Free',
    level: 'All levels',
  },
  {
    name: 'React documentation',
    url: 'https://react.dev/learn',
    domain: 'react.dev',
    category: 'Documentation',
    type: 'Documentation',
    pricing: 'Free',
    level: 'Intermediate',
  },
  {
    name: 'The Odin Project',
    url: 'https://www.theodinproject.com/',
    domain: 'theodinproject.com',
    category: 'Courses',
    type: 'Curriculum',
    pricing: 'Free',
    level: 'Beginner',
  },
  {
    name: 'freeCodeCamp',
    url: 'https://www.freecodecamp.org/learn',
    domain: 'freecodecamp.org',
    category: 'Courses',
    type: 'Course',
    pricing: 'Free',
    level: 'Beginner',
  },
  {
    name: 'LeetCode',
    url: 'https://leetcode.com/problemset/',
    domain: 'leetcode.com',
    category: 'Practice',
    type: 'DSA practice',
    pricing: 'Free + paid',
    level: 'Intermediate',
  },
]

export const careerSpaces = ['Frontend', 'Backend', 'Full-Stack', 'Mobile', 'UI/UX', 'AI & ML', 'Data', 'Security', 'Cloud & DevOps', 'QA', 'Game Dev']

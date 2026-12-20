import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "ui-ux-design",
  title: "UI/UX Design",
  field: "design",
  tagline: "Make technology feel obvious to use.",
  summary: "Understand how people think, then shape products that feel obvious to use.",
  overview: [
    "UI/UX designers research what people need, then design how a product works (UX) and how it looks (UI). They test ideas with real users before anything is built, which saves teams time and money.",
    "Design is a strong entry point for people coming from art, psychology, marketing or writing. Coding is helpful but not required."
  ],
  dayToDay: "Designers split their time between understanding problems and shaping solutions: interviewing users, mapping flows, sketching and prototyping in Figma, running usability sessions, and presenting decisions to product managers and engineers. A large part of the job is explaining why a design works, then adjusting it with feedback and constraints.",
  responsibilities: [
    "Interview users and turn research into clear problems to solve",
    "Map user journeys and design wireframes and prototypes",
    "Create polished interfaces and maintain design systems",
    "Run usability tests and improve designs from feedback",
    "Work closely with developers to ship the design accurately"
  ],
  skills: {
    "core": [
      "User research",
      "Information architecture",
      "Wireframing and prototyping",
      "Visual design and typography",
      "Accessibility",
      "Design systems"
    ],
    "professional": [
      "Empathy",
      "Presenting and defending decisions",
      "Collaboration"
    ]
  },
  technologies: [
    {
      "group": "Design tools",
      "items": [
        "Figma",
        "FigJam",
        "Framer"
      ]
    },
    {
      "group": "Research",
      "items": [
        "Usability testing",
        "Surveys",
        "Analytics"
      ]
    },
    {
      "group": "Helpful extras",
      "items": [
        "HTML and CSS basics",
        "Motion design"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer and learning new software",
    "Curiosity about why people behave the way they do",
    "Willingness to share unfinished work and take feedback",
    "No coding or drawing skills are required to start"
  ],
  roles: [
    {
      "title": "Junior Product Designer",
      "level": "Entry"
    },
    {
      "title": "UX/UI Designer",
      "level": "Mid"
    },
    {
      "title": "Senior Product Designer",
      "level": "Senior"
    },
    {
      "title": "UX Researcher",
      "level": "Mid"
    }
  ],
  industries: [
    "Product companies",
    "Agencies",
    "E-commerce",
    "Public sector",
    "Freelance"
  ],
  goodFit: [
    "You notice when things are confusing",
    "You enjoy understanding people",
    "You have a visual eye"
  ],
  difficulty: 1,
  duration: {
    "label": "6–9 months",
    "minMonths": 6,
    "maxMonths": 9
  },
  related: [
    "frontend-development",
    "mobile-app-development",
    "qa-software-testing"
  ],
})

import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "frontend-development",
  title: "Frontend Development",
  field: "software",
  tagline: "Build the part of the web people see and touch.",
  summary: "Build the interfaces people see and use, with care for accessibility and performance.",
  overview: [
    "Frontend developers turn designs into fast, accessible and responsive interfaces that run in the browser. You work where code meets people, so small details like loading speed, keyboard support and clear feedback matter.",
    "It is one of the most approachable ways into software: you can see your progress instantly in the browser, and the core tools are free."
  ],
  dayToDay: "A typical day mixes building and refining interface components, reviewing a teammate’s pull request, checking a layout on a phone and a slow connection, and talking with a designer about how an interaction should behave. Much of the job is turning an approved design into code that works for every user, then fixing the edge cases that only show up in real browsers.",
  responsibilities: [
    "Build user interfaces from designs using HTML, CSS and JavaScript",
    "Create reusable components and keep the codebase consistent",
    "Make pages accessible to keyboard and screen reader users",
    "Connect interfaces to APIs and handle loading and error states",
    "Measure and improve performance on slow devices and networks"
  ],
  skills: {
    "core": [
      "Semantic HTML",
      "Modern CSS and layout",
      "JavaScript fundamentals",
      "A component framework",
      "Accessibility",
      "Responsive design",
      "Git"
    ],
    "professional": [
      "Attention to detail",
      "Working with designers",
      "Clear written communication"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "HTML",
        "CSS",
        "JavaScript",
        "TypeScript"
      ]
    },
    {
      "group": "Frameworks",
      "items": [
        "React",
        "Vue",
        "Angular",
        "Next.js"
      ]
    },
    {
      "group": "Tooling",
      "items": [
        "Vite",
        "Tailwind CSS",
        "Testing Library",
        "Browser DevTools"
      ]
    }
  ],
  prerequisites: [
    "Comfortable using a computer, browser and file system",
    "Basic arithmetic and logical thinking; no advanced maths needed",
    "A computer that can run a modern browser and a code editor",
    "Reading technical English, since most documentation is written in it"
  ],
  roles: [
    {
      "title": "Junior Frontend Developer",
      "level": "Entry"
    },
    {
      "title": "Frontend Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior Frontend Engineer",
      "level": "Senior"
    },
    {
      "title": "Design Systems Engineer",
      "level": "Senior"
    }
  ],
  industries: [
    "Product companies",
    "Agencies",
    "E-commerce",
    "Media",
    "Freelance and remote work"
  ],
  goodFit: [
    "You enjoy visual problem solving",
    "You like seeing results straight away",
    "You care about how things feel to use"
  ],
  difficulty: 1,
  duration: {
    "label": "6–9 months",
    "minMonths": 6,
    "maxMonths": 9
  },
  related: [
    "full-stack-development",
    "ui-ux-design",
    "mobile-app-development"
  ],
})

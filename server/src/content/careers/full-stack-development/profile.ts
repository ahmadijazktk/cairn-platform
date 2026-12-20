import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "full-stack-development",
  title: "Full-Stack Development",
  field: "software",
  tagline: "Own a feature from the database to the browser.",
  summary: "Own features end to end, from the database all the way to the browser.",
  overview: [
    "Full-stack developers work across the frontend and the backend, so they can take a feature from idea to production on their own. Startups and small teams especially value this breadth.",
    "It is a wide path. Most full-stack developers start strong on one side, then grow into the other."
  ],
  dayToDay: "Full-stack developers might start the day adding a database column and an API endpoint, then build the screen that uses it, write tests on both sides and deploy the change. They move between contexts often, talk with designers and product managers about scope, and are frequently the person who understands how all the parts of a product connect.",
  responsibilities: [
    "Build user interfaces and the APIs behind them",
    "Design database schemas for new features",
    "Deploy and maintain applications in the cloud",
    "Balance speed of delivery with code quality",
    "Collaborate with designers, product managers and other engineers"
  ],
  skills: {
    "core": [
      "Frontend fundamentals",
      "A component framework",
      "Server-side development",
      "Databases",
      "APIs",
      "Deployment"
    ],
    "professional": [
      "Prioritisation",
      "Product thinking",
      "Independent problem solving"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "TypeScript",
        "JavaScript",
        "Python",
        "SQL"
      ]
    },
    {
      "group": "Frameworks",
      "items": [
        "React",
        "Next.js",
        "Express",
        "Django"
      ]
    },
    {
      "group": "Data and tooling",
      "items": [
        "PostgreSQL",
        "MongoDB",
        "Docker",
        "Vercel or AWS"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer, browser and installing software",
    "Logical thinking and patience with debugging",
    "Willingness to learn two layers of technology over a longer period",
    "Reading technical English documentation"
  ],
  roles: [
    {
      "title": "Junior Full-Stack Developer",
      "level": "Entry"
    },
    {
      "title": "Full-Stack Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior Full-Stack Engineer",
      "level": "Senior"
    },
    {
      "title": "Founding Engineer",
      "level": "Senior"
    }
  ],
  industries: [
    "Startups",
    "SaaS",
    "Agencies",
    "Freelance and remote work"
  ],
  goodFit: [
    "You like seeing the whole picture",
    "You enjoy variety",
    "You want to build products independently"
  ],
  difficulty: 2,
  duration: {
    "label": "10–14 months",
    "minMonths": 10,
    "maxMonths": 14
  },
  related: [
    "frontend-development",
    "backend-development",
    "devops"
  ],
})

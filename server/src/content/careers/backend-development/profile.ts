import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "backend-development",
  title: "Backend Development",
  field: "software",
  tagline: "Design the systems that power every product.",
  summary: "Design the servers, APIs and data models that keep products running reliably.",
  overview: [
    "Backend developers build the logic, APIs and data storage that applications depend on. When you log in, pay or search, backend code decides what happens and keeps it secure.",
    "The work rewards structured thinking: modelling data, handling failure gracefully and making systems that keep working as more people use them."
  ],
  dayToDay: "Backend developers spend their days designing and building API endpoints, writing database queries and migrations, reviewing code, and investigating why a request is slow or failing in production logs. They agree contracts with frontend and mobile teammates, write tests for business rules, and think carefully about security and what happens when things go wrong.",
  responsibilities: [
    "Design and build APIs that other applications use",
    "Model data and write efficient database queries",
    "Implement authentication, authorisation and input validation",
    "Write tests and monitor services in production",
    "Investigate performance problems and failures"
  ],
  skills: {
    "core": [
      "A server-side language",
      "HTTP and REST",
      "SQL and data modelling",
      "Authentication",
      "Testing",
      "Git and the command line"
    ],
    "professional": [
      "Systematic debugging",
      "Documentation",
      "Thinking about edge cases"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "JavaScript (Node.js)",
        "Python",
        "Java",
        "Go",
        "C#"
      ]
    },
    {
      "group": "Frameworks",
      "items": [
        "Express",
        "Django",
        "Spring Boot",
        "ASP.NET"
      ]
    },
    {
      "group": "Data and tooling",
      "items": [
        "PostgreSQL",
        "MongoDB",
        "Redis",
        "Docker"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer and installing software",
    "Logical thinking and patience with step-by-step problem solving",
    "Willingness to work in a terminal",
    "Basic algebra (variables and functions) helps but is not required"
  ],
  roles: [
    {
      "title": "Junior Backend Developer",
      "level": "Entry"
    },
    {
      "title": "Backend Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior Backend Engineer",
      "level": "Senior"
    },
    {
      "title": "Software Architect",
      "level": "Senior"
    }
  ],
  industries: [
    "Fintech",
    "SaaS",
    "E-commerce",
    "Healthcare",
    "Telecoms"
  ],
  goodFit: [
    "You enjoy logic and systems",
    "You like solving invisible problems",
    "You care about reliability"
  ],
  difficulty: 2,
  duration: {
    "label": "8–12 months",
    "minMonths": 8,
    "maxMonths": 12
  },
  related: [
    "full-stack-development",
    "devops",
    "data-engineering"
  ],
})

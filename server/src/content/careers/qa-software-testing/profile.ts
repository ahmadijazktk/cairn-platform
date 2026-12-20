import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "qa-software-testing",
  title: "QA / Software Testing",
  field: "quality",
  tagline: "Make sure software does what it promises.",
  summary: "Test software thoroughly, automate checks and help teams ship with confidence.",
  overview: [
    "QA engineers make sure software works before it reaches people. They design test plans, explore products for bugs and increasingly write automated tests that run on every change.",
    "Manual testing is an accessible starting point, and test automation is a natural route into software engineering."
  ],
  dayToDay: "QA engineers read requirements and design test cases, explore new features looking for bugs, write clear bug reports, automate regression tests for critical journeys and check API responses. They work with developers and product managers to decide what is ready to release and where the risk lies.",
  responsibilities: [
    "Write test plans and test cases from requirements",
    "Explore products to find and report bugs clearly",
    "Build and maintain automated test suites",
    "Check accessibility, performance and compatibility",
    "Work with developers to reproduce and verify fixes"
  ],
  skills: {
    "core": [
      "Testing fundamentals",
      "Bug reporting",
      "Test automation",
      "API testing",
      "A programming language",
      "Git"
    ],
    "professional": [
      "Curiosity",
      "Precise communication",
      "Patience"
    ]
  },
  technologies: [
    {
      "group": "Automation",
      "items": [
        "Playwright",
        "Cypress",
        "Selenium"
      ]
    },
    {
      "group": "API and performance",
      "items": [
        "Postman",
        "k6"
      ]
    },
    {
      "group": "Languages",
      "items": [
        "JavaScript",
        "TypeScript",
        "Python",
        "Java"
      ]
    }
  ],
  prerequisites: [
    "Comfort with computers, browsers and mobile apps",
    "Attention to detail and a curious, slightly sceptical mindset",
    "Clear written communication",
    "No programming experience is needed to start; automation is learned later in the roadmap"
  ],
  roles: [
    {
      "title": "QA Tester",
      "level": "Entry"
    },
    {
      "title": "QA Automation Engineer",
      "level": "Mid"
    },
    {
      "title": "Software Development Engineer in Test",
      "level": "Mid"
    },
    {
      "title": "QA Lead",
      "level": "Senior"
    }
  ],
  industries: [
    "Software companies",
    "Banking",
    "Gaming",
    "Healthcare",
    "Outsourcing firms"
  ],
  goodFit: [
    "You notice what others miss",
    "You enjoy finding edge cases",
    "You like clear, methodical work"
  ],
  difficulty: 1,
  duration: {
    "label": "6–9 months",
    "minMonths": 6,
    "maxMonths": 9
  },
  related: [
    "frontend-development",
    "devops",
    "ui-ux-design"
  ],
})

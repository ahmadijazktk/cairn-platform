import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "devops",
  title: "DevOps Engineering",
  field: "infrastructure",
  tagline: "Help teams ship software safely and often.",
  summary: "Automate how software is built, tested and released, and keep it running smoothly.",
  overview: [
    "DevOps and platform engineers build the pipelines and tools that let developers ship changes quickly and safely. They automate testing and deployment, run containers at scale and make systems observable.",
    "It is rarely a first job. Most people arrive from development or system administration, but you can plan for it from the start."
  ],
  dayToDay: "DevOps engineers build and maintain the pipelines that test and ship code, manage containers and clusters, write infrastructure as code, set up monitoring and alerts, and join incident response when something breaks. Much of the work is automating repetitive tasks and helping developers ship safely and often.",
  responsibilities: [
    "Build and maintain CI/CD pipelines",
    "Run applications in containers and orchestrators",
    "Manage infrastructure as code",
    "Set up monitoring, logging and alerting",
    "Lead or support incident response and post-incident reviews"
  ],
  skills: {
    "core": [
      "Linux",
      "Scripting",
      "Git workflows",
      "CI/CD",
      "Containers",
      "Observability"
    ],
    "professional": [
      "Collaboration with developers",
      "Blameless problem solving",
      "Documentation"
    ]
  },
  technologies: [
    {
      "group": "Automation",
      "items": [
        "GitHub Actions",
        "GitLab CI",
        "Jenkins"
      ]
    },
    {
      "group": "Containers",
      "items": [
        "Docker",
        "Kubernetes",
        "Helm"
      ]
    },
    {
      "group": "Infrastructure and observability",
      "items": [
        "Terraform",
        "Prometheus",
        "Grafana"
      ]
    }
  ],
  prerequisites: [
    "Comfort with computers and the command line",
    "Some programming or scripting experience is strongly recommended",
    "Logical, systematic troubleshooting",
    "Patience: this path builds on Linux, networking and development knowledge"
  ],
  roles: [
    {
      "title": "Junior DevOps Engineer",
      "level": "Entry"
    },
    {
      "title": "DevOps Engineer",
      "level": "Mid"
    },
    {
      "title": "Site Reliability Engineer",
      "level": "Mid"
    },
    {
      "title": "Platform Engineering Lead",
      "level": "Senior"
    }
  ],
  industries: [
    "SaaS",
    "Fintech",
    "E-commerce",
    "Telecoms",
    "Large enterprises"
  ],
  goodFit: [
    "You love automating repetitive work",
    "You enjoy systems thinking",
    "You stay calm when things break"
  ],
  difficulty: 3,
  duration: {
    "label": "10–14 months",
    "minMonths": 10,
    "maxMonths": 14
  },
  related: [
    "cloud-computing",
    "backend-development",
    "cybersecurity"
  ],
})

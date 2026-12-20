import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "cloud-computing",
  title: "Cloud Computing",
  field: "infrastructure",
  tagline: "Run software on infrastructure that scales.",
  summary: "Design and operate the cloud infrastructure that modern applications run on.",
  overview: [
    "Cloud engineers design, build and manage infrastructure on platforms such as AWS, Microsoft Azure and Google Cloud. They decide how applications are hosted, networked, secured and kept affordable.",
    "It is a common next step for people from IT support or system administration, and the major providers offer structured, free learning material."
  ],
  dayToDay: "Cloud engineers design and provision infrastructure such as networks, compute, databases and storage; write infrastructure as code; manage access and costs; and help development teams deploy and run their services reliably. They respond to incidents, review security settings and document how environments are built.",
  responsibilities: [
    "Provision and configure cloud resources",
    "Design networks, storage and access policies",
    "Automate infrastructure with code",
    "Monitor availability, performance and cost",
    "Plan migrations from on-premises systems"
  ],
  skills: {
    "core": [
      "Linux",
      "Networking",
      "A major cloud provider",
      "Infrastructure as code",
      "Identity and access management",
      "Scripting"
    ],
    "professional": [
      "Cost awareness",
      "Documentation",
      "Calm troubleshooting"
    ]
  },
  technologies: [
    {
      "group": "Providers",
      "items": [
        "AWS",
        "Microsoft Azure",
        "Google Cloud"
      ]
    },
    {
      "group": "Infrastructure as code",
      "items": [
        "Terraform",
        "CloudFormation",
        "Bicep"
      ]
    },
    {
      "group": "Tooling",
      "items": [
        "Linux",
        "Docker",
        "Bash",
        "Python"
      ]
    }
  ],
  prerequisites: [
    "Comfort with computers and installing software",
    "Willingness to work in a Linux terminal",
    "Basic networking awareness helps (what an IP address is)",
    "A payment card for cloud free tiers, used carefully with budget alerts"
  ],
  roles: [
    {
      "title": "Cloud Support Associate",
      "level": "Entry"
    },
    {
      "title": "Cloud Engineer",
      "level": "Mid"
    },
    {
      "title": "Solutions Architect",
      "level": "Senior"
    },
    {
      "title": "Cloud Security Engineer",
      "level": "Mid"
    }
  ],
  industries: [
    "Cloud consultancies",
    "SaaS",
    "Enterprise IT",
    "Finance",
    "Government"
  ],
  goodFit: [
    "You like seeing how systems connect",
    "You enjoy automation",
    "You think about cost and reliability"
  ],
  difficulty: 2,
  duration: {
    "label": "8–12 months",
    "minMonths": 8,
    "maxMonths": 12
  },
  related: [
    "devops",
    "cybersecurity",
    "backend-development"
  ],
})

import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "cybersecurity",
  title: "Cybersecurity",
  field: "security",
  tagline: "Defend systems before attackers find the gaps.",
  summary: "Find weaknesses before attackers do, and protect the systems people rely on.",
  overview: [
    "Cybersecurity professionals protect organisations from attacks. Some defend networks and respond to incidents; others test systems by thinking like an attacker, always with permission.",
    "Strong foundations in networking, operating systems and how the web works matter more than any single tool. Hands-on practice labs make it possible to build real skills legally and safely."
  ],
  dayToDay: "In an entry-level security operations role, a day means triaging alerts in a SIEM, investigating suspicious logins or processes, documenting incidents, and tuning detection rules. Other security roles review cloud configurations, test applications for vulnerabilities or help teams fix risks. Clear written reports are a constant.",
  responsibilities: [
    "Monitor systems and investigate security alerts",
    "Respond to and document security incidents",
    "Test applications and networks for vulnerabilities with permission",
    "Harden systems and manage access controls",
    "Educate colleagues about security risks"
  ],
  skills: {
    "core": [
      "Networking fundamentals",
      "Linux and Windows administration",
      "Web application security",
      "Scripting",
      "Threat modelling",
      "Incident response"
    ],
    "professional": [
      "Integrity",
      "Clear incident reporting",
      "Continuous learning"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "Python",
        "Bash",
        "PowerShell"
      ]
    },
    {
      "group": "Tools",
      "items": [
        "Wireshark",
        "Nmap",
        "Burp Suite",
        "SIEM platforms"
      ]
    },
    {
      "group": "Frameworks",
      "items": [
        "OWASP Top 10",
        "MITRE ATT&CK",
        "NIST CSF"
      ]
    }
  ],
  prerequisites: [
    "Comfort with computers and curiosity about how they work underneath",
    "Patience and attention to detail",
    "A willingness to learn networking and operating systems properly before tools",
    "A strong sense of ethics: only test systems you have permission to test"
  ],
  roles: [
    {
      "title": "SOC Analyst",
      "level": "Entry"
    },
    {
      "title": "Security Engineer",
      "level": "Mid"
    },
    {
      "title": "Penetration Tester",
      "level": "Mid"
    },
    {
      "title": "Security Architect",
      "level": "Senior"
    }
  ],
  industries: [
    "Banking and finance",
    "Government",
    "Consulting",
    "Telecoms",
    "Every tech company"
  ],
  goodFit: [
    "You like figuring out how things break",
    "You stay calm under pressure",
    "You have a strong sense of ethics"
  ],
  difficulty: 3,
  duration: {
    "label": "9–12 months",
    "minMonths": 9,
    "maxMonths": 12
  },
  related: [
    "cloud-computing",
    "devops",
    "backend-development"
  ],
})

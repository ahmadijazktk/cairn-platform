import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "data-engineering",
  title: "Data Engineering",
  field: "data-ai",
  tagline: "Build the pipelines data flows through.",
  summary: "Design the pipelines and platforms that move, clean and store data at scale.",
  overview: [
    "Data engineers build the infrastructure that every analyst and data scientist depends on: pipelines that collect data, transform it and load it into warehouses where it can be trusted.",
    "It sits between backend development and data science, and demand has grown as companies collect more data than ever."
  ],
  dayToDay: "Data engineers build and look after the pipelines that move data from applications and third parties into warehouses: writing SQL and Python transformations, scheduling jobs, fixing a failed overnight load, designing tables analysts can trust, and keeping costs and data quality under control.",
  responsibilities: [
    "Build batch and streaming data pipelines",
    "Design data models for warehouses and lakes",
    "Monitor data quality and fix broken pipelines",
    "Optimise storage and query costs",
    "Work with analysts and scientists to deliver the data they need"
  ],
  skills: {
    "core": [
      "Advanced SQL",
      "Python",
      "Data modelling",
      "ETL and ELT",
      "Workflow orchestration",
      "Cloud data services"
    ],
    "professional": [
      "Reliability mindset",
      "Documentation",
      "Collaboration across teams"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "SQL",
        "Python",
        "Scala"
      ]
    },
    {
      "group": "Platforms",
      "items": [
        "Apache Spark",
        "Apache Kafka",
        "Airflow",
        "dbt"
      ]
    },
    {
      "group": "Storage",
      "items": [
        "PostgreSQL",
        "BigQuery",
        "Snowflake",
        "Data lakes"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer and the command line, or willingness to learn it",
    "Logical thinking and attention to detail",
    "Basic programming experience helps; the roadmap starts with SQL and Python",
    "Interest in systems rather than visual work"
  ],
  roles: [
    {
      "title": "Junior Data Engineer",
      "level": "Entry"
    },
    {
      "title": "Data Engineer",
      "level": "Mid"
    },
    {
      "title": "Analytics Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior Data Engineer",
      "level": "Senior"
    }
  ],
  industries: [
    "Tech companies",
    "Finance",
    "Retail",
    "Logistics",
    "Healthcare"
  ],
  goodFit: [
    "You like building reliable systems",
    "You enjoy organising things",
    "You think about scale"
  ],
  difficulty: 3,
  duration: {
    "label": "10–14 months",
    "minMonths": 10,
    "maxMonths": 14
  },
  related: [
    "backend-development",
    "data-science",
    "cloud-computing"
  ],
})

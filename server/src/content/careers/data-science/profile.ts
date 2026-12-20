import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "data-science",
  title: "Data Science",
  field: "data-ai",
  tagline: "Find the story hidden in the numbers.",
  summary: "Analyse data to answer real questions and help teams make better decisions.",
  overview: [
    "Data scientists and analysts turn raw data into answers: why sales dropped, which feature people actually use, what might happen next quarter. The work blends statistics, programming and clear storytelling.",
    "Many people enter through data analysis, which needs SQL, spreadsheets and visualisation, then grow into modelling and experimentation."
  ],
  dayToDay: "Data scientists turn business questions into analyses: they pull data with SQL, clean and explore it in Python, test whether an effect is real, build models where they help, and explain findings to non-technical colleagues with clear charts and recommendations. Communication is as much of the job as code.",
  responsibilities: [
    "Query, clean and combine data from different sources",
    "Explore data and find meaningful patterns",
    "Build dashboards and reports for decision makers",
    "Design and analyse experiments such as A/B tests",
    "Build predictive models where they add value"
  ],
  skills: {
    "core": [
      "SQL",
      "Python or R",
      "Statistics",
      "Data visualisation",
      "Experiment design",
      "Spreadsheets"
    ],
    "professional": [
      "Storytelling with data",
      "Business understanding",
      "Healthy scepticism"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "SQL",
        "Python",
        "R"
      ]
    },
    {
      "group": "Libraries",
      "items": [
        "pandas",
        "Matplotlib",
        "scikit-learn",
        "statsmodels"
      ]
    },
    {
      "group": "Tools",
      "items": [
        "Jupyter",
        "Power BI",
        "Tableau",
        "Excel"
      ]
    }
  ],
  prerequisites: [
    "Secondary-school maths and comfort with percentages and averages",
    "Curiosity about asking and answering questions with evidence",
    "Comfort with spreadsheets helps",
    "No programming experience is needed to start"
  ],
  roles: [
    {
      "title": "Data Analyst",
      "level": "Entry"
    },
    {
      "title": "Data Scientist",
      "level": "Mid"
    },
    {
      "title": "Product Analyst",
      "level": "Mid"
    },
    {
      "title": "Senior Data Scientist",
      "level": "Senior"
    }
  ],
  industries: [
    "Every industry with data",
    "Consulting",
    "Retail",
    "Finance",
    "Public sector"
  ],
  goodFit: [
    "You love asking why",
    "You enjoy numbers and patterns",
    "You like explaining findings to others"
  ],
  difficulty: 2,
  duration: {
    "label": "9–12 months",
    "minMonths": 9,
    "maxMonths": 12
  },
  related: [
    "ai-machine-learning",
    "data-engineering",
    "ui-ux-design"
  ],
})

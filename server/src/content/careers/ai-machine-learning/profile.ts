import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "ai-machine-learning",
  title: "AI & Machine Learning",
  field: "data-ai",
  tagline: "Teach software to learn from data.",
  summary: "Train and apply models that learn from data to make useful predictions.",
  overview: [
    "Machine learning engineers build systems that learn patterns from data: recommending content, understanding language, recognising images or forecasting demand. Increasingly the work also involves applying large language models to real products.",
    "It is a demanding path that rewards a solid grounding in programming, statistics and linear algebra, but the fundamentals are well documented and freely available."
  ],
  dayToDay: "ML engineers clean and explore data, run training experiments, compare models with careful evaluation, and turn the best one into a service other software can call. Increasingly they also build features on top of large language models: designing prompts, retrieval pipelines and evaluations. A lot of time goes into understanding why a model behaves the way it does.",
  responsibilities: [
    "Prepare and explore datasets for training",
    "Train, evaluate and tune machine learning models",
    "Build applications that use pre-trained and large language models",
    "Deploy models and monitor how they behave in production",
    "Explain model limits, risks and results to non-specialists"
  ],
  skills: {
    "core": [
      "Python",
      "Statistics and probability",
      "Linear algebra basics",
      "Classical machine learning",
      "Deep learning",
      "Model evaluation"
    ],
    "professional": [
      "Scientific thinking",
      "Communicating uncertainty",
      "Ethical judgement"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "Python",
        "SQL"
      ]
    },
    {
      "group": "Libraries",
      "items": [
        "NumPy",
        "pandas",
        "scikit-learn",
        "PyTorch"
      ]
    },
    {
      "group": "Tooling",
      "items": [
        "Jupyter",
        "Hugging Face",
        "MLflow",
        "Cloud GPUs"
      ]
    }
  ],
  prerequisites: [
    "Secondary-school maths: algebra, functions and graphs",
    "Willingness to learn statistics, linear algebra and some calculus along the way",
    "Some programming experience is very helpful, though the roadmap starts with Python",
    "A computer with at least 8 GB of RAM; free cloud notebooks cover the rest"
  ],
  roles: [
    {
      "title": "Junior ML Engineer",
      "level": "Entry"
    },
    {
      "title": "Machine Learning Engineer",
      "level": "Mid"
    },
    {
      "title": "AI Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior ML Engineer",
      "level": "Senior"
    }
  ],
  industries: [
    "AI product companies",
    "Research labs",
    "Fintech",
    "Healthcare",
    "E-commerce"
  ],
  goodFit: [
    "You enjoy maths and experiments",
    "You are curious about how intelligence works",
    "You are patient with uncertain results"
  ],
  difficulty: 3,
  duration: {
    "label": "12–18 months",
    "minMonths": 12,
    "maxMonths": 18
  },
  related: [
    "data-science",
    "data-engineering",
    "backend-development"
  ],
})

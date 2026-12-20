import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "game-development",
  title: "Game Development",
  field: "software",
  tagline: "Build interactive worlds people want to play.",
  summary: "Program gameplay, graphics and systems for games on PC, console and mobile.",
  overview: [
    "Game developers bring games to life: gameplay mechanics, physics, controls, interfaces and performance on many devices. Teams combine programmers, artists, designers and audio specialists.",
    "The industry is competitive, so a portfolio of small, finished games matters more than anything. Free engines make it possible to start today."
  ],
  dayToDay: "Gameplay programmers implement mechanics, controls, AI behaviours and UI in an engine, fix bugs from playtests, profile frame rates on target devices and work daily with designers and artists who need tools and tweaks. Iteration is constant: features are built, tested by players and reworked.",
  responsibilities: [
    "Program gameplay mechanics and player controls",
    "Implement physics, animation and interfaces",
    "Optimise performance for different devices",
    "Fix bugs found in playtesting",
    "Work with artists and designers to deliver the vision"
  ],
  skills: {
    "core": [
      "C# or C++",
      "A game engine",
      "Vector maths",
      "Game loops and physics",
      "Debugging and profiling",
      "Version control"
    ],
    "professional": [
      "Teamwork with artists",
      "Receiving feedback",
      "Finishing projects"
    ]
  },
  technologies: [
    {
      "group": "Engines",
      "items": [
        "Unity",
        "Unreal Engine",
        "Godot"
      ]
    },
    {
      "group": "Languages",
      "items": [
        "C#",
        "C++",
        "GDScript"
      ]
    },
    {
      "group": "Tooling",
      "items": [
        "Blender",
        "Git LFS",
        "Profilers"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer that can run a game engine (a dedicated GPU helps but is not required)",
    "Secondary-school maths; vectors and trigonometry are taught along the way",
    "Persistence: finishing small games matters more than starting big ones",
    "Interest in how games are designed, not only in playing them"
  ],
  roles: [
    {
      "title": "Junior Gameplay Programmer",
      "level": "Entry"
    },
    {
      "title": "Game Developer",
      "level": "Mid"
    },
    {
      "title": "Engine or Graphics Programmer",
      "level": "Senior"
    },
    {
      "title": "Indie Developer",
      "level": "Entry"
    }
  ],
  industries: [
    "Game studios",
    "Mobile games",
    "Simulation and training",
    "Indie and freelance"
  ],
  goodFit: [
    "You love games and how they work",
    "You enjoy maths and physics",
    "You finish what you start"
  ],
  difficulty: 3,
  duration: {
    "label": "10–14 months",
    "minMonths": 10,
    "maxMonths": 14
  },
  related: [
    "mobile-app-development",
    "frontend-development",
    "ai-machine-learning"
  ],
})

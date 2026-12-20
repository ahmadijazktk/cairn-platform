import { defineProfile } from '../../types.js'

export default defineProfile({
  slug: "mobile-app-development",
  title: "Mobile App Development",
  field: "software",
  tagline: "Build apps that live in people’s pockets.",
  summary: "Create apps for iOS and Android that feel fast, native and reliable on real devices.",
  overview: [
    "Mobile developers build applications for phones and tablets. The work combines interface design, device features like the camera and notifications, and careful handling of slow or missing connections.",
    "You can specialise in one platform (iOS or Android) or use a cross-platform framework to target both from one codebase."
  ],
  dayToDay: "Mobile developers build screens and navigation, wire them to APIs, test on simulators and real phones, and fix bugs that only appear on certain devices or OS versions. They work closely with designers on platform conventions, handle offline and slow-network behaviour, and prepare builds for review in the App Store and Google Play.",
  responsibilities: [
    "Build app screens and navigation from designs",
    "Integrate device features such as camera, location and notifications",
    "Store data locally and sync it with servers",
    "Test on different devices and screen sizes",
    "Publish and update apps in the App Store and Google Play"
  ],
  skills: {
    "core": [
      "A mobile language",
      "UI layout for small screens",
      "State management",
      "Working with APIs",
      "Local storage",
      "App store publishing"
    ],
    "professional": [
      "User empathy",
      "Patience with debugging on devices",
      "Attention to detail"
    ]
  },
  technologies: [
    {
      "group": "Languages",
      "items": [
        "Kotlin",
        "Swift",
        "Dart",
        "TypeScript"
      ]
    },
    {
      "group": "Frameworks",
      "items": [
        "Jetpack Compose",
        "SwiftUI",
        "Flutter",
        "React Native"
      ]
    },
    {
      "group": "Tooling",
      "items": [
        "Android Studio",
        "Xcode",
        "Firebase",
        "Git"
      ]
    }
  ],
  prerequisites: [
    "Comfort with a computer and installing large development tools",
    "A smartphone to test on (Android is cheaper to start with; iOS builds need a Mac)",
    "Logical thinking and patience with debugging",
    "Curiosity about how the apps you use are designed"
  ],
  roles: [
    {
      "title": "Junior Mobile Developer",
      "level": "Entry"
    },
    {
      "title": "iOS or Android Engineer",
      "level": "Mid"
    },
    {
      "title": "Senior Mobile Engineer",
      "level": "Senior"
    },
    {
      "title": "Mobile Tech Lead",
      "level": "Senior"
    }
  ],
  industries: [
    "Consumer apps",
    "Fintech and banking",
    "Health and fitness",
    "Delivery and travel"
  ],
  goodFit: [
    "You love using apps and noticing details",
    "You enjoy visual and interactive work",
    "You like shipping to real users"
  ],
  difficulty: 2,
  duration: {
    "label": "8–12 months",
    "minMonths": 8,
    "maxMonths": 12
  },
  related: [
    "frontend-development",
    "ui-ux-design",
    "game-development"
  ],
})

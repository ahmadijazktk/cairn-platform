import { defineProject, milestone, stages, topics } from './helpers.js'

export const habitTrackerMobile = defineProject({
  slug: 'habit-tracker-mobile-app',
  title: 'Offline habit tracker app',
  summary: 'Build a native or cross-platform mobile app to track daily habits, with local storage, streaks and reminders.',
  overview:
    'A small but complete mobile app: users create habits, check them off each day, see streaks and history, and get a daily reminder notification. Everything works offline using on-device storage. Build it with Kotlin and Jetpack Compose, Swift and SwiftUI, Flutter or React Native.',
  problem: 'People build habits more easily with a quick daily check-in that works anywhere, without accounts or a network connection.',
  career: 'mob',
  difficulty: 'beginner',
  hours: 30,
  skills: ['Mobile UI layouts', 'Lists and navigation', 'Local storage', 'App state', 'Notifications'],
  technologies: ['Kotlin + Jetpack Compose, Swift + SwiftUI, Flutter or React Native', 'Room, SwiftData, SQLite or similar'],
  objectives: [
    'Build screens and navigation that follow platform guidelines',
    'Persist data on the device and survive app restarts',
    'Compute streaks correctly across days and time zones',
    'Schedule local notifications with user permission',
  ],
  features: [
    'Create, edit, archive and delete habits',
    'Today screen to check habits off',
    'Current and longest streak per habit',
    'History view (calendar or list) for each habit',
    'Daily reminder at a time the user chooses',
    'Empty states for first launch',
  ],
  technicalRequirements: [
    'Data stored in an on-device database, not just in memory',
    'Streak logic covered by unit tests, including month boundaries',
    'Notification permission requested only when the user turns reminders on',
    'Works in portrait on small and large phones; supports dynamic text size',
  ],
  stack: ['Jetpack Compose + Room, SwiftUI + SwiftData, or Flutter + sqflite', 'Platform notification APIs'],
  deliverables: ['Repository with build instructions', 'Screenshots or a screen recording', 'README with your architecture choices'],
  acceptanceCriteria: [
    'Force-closing and reopening the app keeps all data',
    'Checking a habit at 23:59 and again at 00:01 counts as two days',
    'Streak unit tests pass',
    'Text remains readable at the largest accessibility text size',
  ],
  prerequisites: ['Programming basics in your chosen platform language', 'Building screens and lists'],
  stages: stages('mob', 'building-screens', 'mobile-projects'),
  topics: topics('mob', 'layouts-ui', 'lists', 'navigation', 'local-storage', 'project-utility-app'),
  resources: ['android-basics-compose', 'android-room', 'swiftui-tutorials', 'flutter-docs', 'apple-hig', 'material-design-3'],
  milestones: [
    milestone('screens', 'Screens and navigation', 'Build the UI with sample data.', [
      'Sketch the three main screens; follow your platform’s navigation patterns.',
    ], [
      ['today-screen', 'Today screen'],
      ['habit-editor', 'Create and edit habit screen'],
      ['history-screen', 'History screen'],
    ]),
    milestone('data', 'Data and streaks', 'Persist data and compute streaks.', [
      'Store completions as dates in the user’s local calendar, not timestamps.',
      'Write streak tests before the implementation.',
    ], [
      ['database', 'On-device database'],
      ['streaks', 'Streak calculation with tests'],
    ]),
    milestone('polish', 'Reminders and polish', 'Notifications, accessibility and release build.', [
      'Ask for notification permission in context, with an explanation.',
    ], [
      ['reminders', 'Daily reminder notifications'],
      ['accessibility', 'Accessibility and text size check'],
      ['readme', 'README with screenshots'],
    ]),
  ],
})

export const connectedMobileApp = defineProject({
  slug: 'connected-recipes-mobile-app',
  title: 'Connected recipe app with offline cache',
  summary: 'Build a mobile app that loads recipes from a public API, caches them for offline use and syncs favourites.',
  overview:
    'A mobile app backed by a real public API (for example TheMealDB). Users search and browse recipes, view details with images, and save favourites. Data is cached so recently viewed recipes and favourites work offline. The focus is on networking, architecture layers and offline behaviour.',
  problem: 'Mobile users move between good and bad connections; apps that only work online frustrate them.',
  career: 'mob',
  difficulty: 'intermediate',
  hours: 40,
  skills: ['Networking', 'Architecture patterns', 'Offline caching', 'Concurrency', 'Image loading'],
  technologies: ['Kotlin + Compose + Retrofit + Room, SwiftUI + URLSession, Flutter + http, or React Native'],
  objectives: [
    'Structure the app into UI, domain and data layers',
    'Fetch and decode API responses with proper error handling',
    'Cache data locally and serve it offline',
    'Keep the UI responsive during network work',
  ],
  features: [
    'Search and browse by category',
    'Recipe detail with image, ingredients and steps',
    'Favourites that persist',
    'Offline mode: favourites and recently viewed recipes open without network',
    'Clear offline and error states with retry',
  ],
  technicalRequirements: [
    'A repository layer decides between network and cache',
    'No network or disk work on the main thread',
    'Images cached and downsampled',
    'Unit tests for the repository with a fake API',
  ],
  stack: ['Platform networking library', 'On-device database for the cache', 'An image loading library (Coil, Kingfisher or equivalent)'],
  deliverables: ['Repository with architecture diagram', 'Screen recording including airplane mode', 'README'],
  acceptanceCriteria: [
    'In airplane mode, favourites and recent recipes open with images',
    'Turning the network back on refreshes data without restarting the app',
    'Scrolling a long list stays smooth',
  ],
  prerequisites: ['A first mobile app', 'Networking basics'],
  stages: stages('mob', 'data-and-devices', 'mobile-projects'),
  topics: topics('mob', 'networking', 'offline-sync', 'architecture-patterns', 'concurrency', 'project-connected-app'),
  resources: ['android-app-architecture', 'kotlin-coroutines', 'android-room', 'hacking-with-swift-100-days', 'flutter-state-management'],
  milestones: [
    milestone('architecture', 'Architecture and networking', 'Layers and API client.', [
      'Define domain models separate from API response models.',
    ], [
      ['layers', 'UI, domain and data layers'],
      ['api-client', 'API client with error handling'],
    ]),
    milestone('features', 'Features', 'Search, detail and favourites.', [
      'Expose screen state as one object with loading, data and error.',
    ], [
      ['search', 'Search and categories'],
      ['detail', 'Recipe detail'],
      ['favourites', 'Favourites'],
    ]),
    milestone('offline', 'Offline', 'Cache and test without network.', [
      'Decide what is cached, for how long, and how stale data is refreshed.',
    ], [
      ['cache', 'Offline cache in the repository'],
      ['repository-tests', 'Repository unit tests'],
      ['airplane-test', 'Airplane mode test and recording'],
    ]),
  ],
})

export const appRedesign = defineProject({
  slug: 'app-redesign-case-study',
  title: 'Research-led app redesign case study',
  summary: 'Research a real app’s usability problems, redesign one key flow, test it with users and present a case study.',
  overview:
    'Pick a widely used public app or website and one important flow (for example booking, checkout or onboarding). Interview and test with real people to find problems, redesign the flow from wireframes to a high-fidelity prototype, test it again and write a case study showing your process and evidence.',
  problem: 'Good design starts from evidence about what users struggle with, not personal taste.',
  career: 'ux',
  difficulty: 'beginner',
  hours: 35,
  skills: ['User research', 'Usability testing', 'Wireframing', 'Prototyping', 'Presenting design'],
  technologies: ['Figma', 'A note-taking or affinity mapping tool'],
  objectives: [
    'Plan and run interviews and usability tests',
    'Synthesise findings into prioritised problems',
    'Redesign a flow and validate it with users',
    'Tell the story of a design decision with evidence',
  ],
  features: [
    'Research plan with goals and questions',
    'At least five usability sessions on the current flow',
    'Affinity map and prioritised problem list',
    'Wireframes and a clickable high-fidelity prototype',
    'At least five sessions testing the redesign',
    'Case study with before/after evidence',
  ],
  technicalRequirements: [
    'Participants consent to notes or recordings; no personal data published',
    'Prototype uses components and auto layout in Figma',
    'Designs meet WCAG AA colour contrast',
  ],
  stack: ['Figma: wireframes and prototypes', 'FigJam or Miro: synthesis'],
  deliverables: ['Research plan and session notes (anonymised)', 'Figma file link', 'Case study (web page or PDF)'],
  acceptanceCriteria: [
    'Each design change is traced to a research finding',
    'The case study reports task success before and after',
    'The prototype is navigable without explanation',
  ],
  prerequisites: ['UX research foundations', 'Figma basics'],
  stages: stages('ux', 'ux-research', 'validation-collaboration', 'design-portfolio'),
  topics: topics('ux', 'user-interviews', 'usability-testing', 'synthesis', 'wireframing', 'prototyping', 'project-redesign'),
  resources: ['nngroup-usability-testing-101', 'nngroup-user-interviews', 'figma-help-center', 'laws-of-ux', 'govuk-user-research'],
  milestones: [
    milestone('research', 'Research the current flow', 'Find the real problems.', [
      'Write tasks that match what people actually come to do.',
      'Observe; do not explain the interface during sessions.',
    ], [
      ['plan', 'Research plan'],
      ['baseline-tests', 'Five usability sessions on the current flow'],
      ['synthesis', 'Affinity map and prioritised problems'],
    ]),
    milestone('design', 'Redesign', 'From sketches to prototype.', [
      'Explore several directions in low fidelity before committing.',
    ], [
      ['wireframes', 'Wireframes'],
      ['prototype', 'High-fidelity prototype'],
    ]),
    milestone('validate', 'Validate and present', 'Test again and tell the story.', [
      'Use the same tasks as the baseline so results compare.',
    ], [
      ['retest', 'Five sessions on the redesign'],
      ['case-study', 'Write the case study'],
    ]),
  ],
})

export const designSystemProject = defineProject({
  slug: 'starter-design-system',
  title: 'Starter design system',
  summary: 'Create a small, documented design system in Figma: tokens, accessible components with variants and usage guidelines.',
  overview:
    'Build the foundations and core components a product team could actually use: colour, type and spacing tokens, then buttons, inputs, selects, checkboxes, alerts, cards and navigation, each with variants and states. Document when and how to use each component, and show the system in use on two sample screens.',
  problem: 'Without shared components, products drift into inconsistent, inaccessible interfaces and designers and developers duplicate work.',
  career: 'ux',
  difficulty: 'intermediate',
  hours: 40,
  skills: ['Design tokens', 'Component design', 'Accessibility', 'Documentation', 'Developer handoff'],
  technologies: ['Figma (variables, components, variants, auto layout)'],
  objectives: [
    'Define tokens and use them everywhere instead of raw values',
    'Build components with variants and interactive states',
    'Meet accessibility requirements for contrast, focus and target size',
    'Document usage so others use components correctly',
  ],
  features: [
    'Colour, typography, spacing and radius tokens (light and dark themes)',
    'At least eight components with variants and states (default, hover, focus, disabled, error)',
    'Usage guidelines with do and don’t examples',
    'Two sample screens built only from the system',
  ],
  technicalRequirements: [
    'All colours come from variables; text contrast meets WCAG AA',
    'Focus states are visible on every interactive component',
    'Components use auto layout and resize correctly',
    'Naming is consistent and ready for handoff',
  ],
  stack: ['Figma variables and components'],
  deliverables: ['Figma file link', 'Documentation pages inside the file or a short site', 'Sample screens'],
  acceptanceCriteria: [
    'Switching themes updates every component without detaching',
    'Every text and background pairing passes AA contrast',
    'A teammate can build a new screen from the components without asking questions',
  ],
  prerequisites: ['Figma components', 'Visual design foundations'],
  stages: stages('ux', 'interface-design', 'design-portfolio'),
  topics: topics('ux', 'figma-components', 'design-systems', 'accessible-design', 'developer-handoff', 'project-design-system'),
  resources: ['govuk-design-system', 'material-design-3', 'figma-help-center', 'wcag-quick-reference', 'refactoring-ui'],
  milestones: [
    milestone('foundations', 'Foundations', 'Tokens before components.', [
      'Name tokens by purpose (surface, text-muted) rather than value (grey-200).',
    ], [
      ['tokens', 'Colour, type and spacing tokens'],
      ['themes', 'Light and dark themes'],
    ]),
    milestone('components', 'Components', 'Core components with states.', [
      'Build the button first and use it to settle your variant conventions.',
    ], [
      ['form-components', 'Form components with states'],
      ['feedback-navigation', 'Feedback and navigation components'],
      ['accessibility-review', 'Accessibility review'],
    ]),
    milestone('document', 'Document and apply', 'Guidelines and sample screens.', [
      'Write guidance from the point of view of someone new to the team.',
    ], [
      ['guidelines', 'Usage guidelines'],
      ['sample-screens', 'Two sample screens'],
    ]),
  ],
})

export const arcadeGame = defineProject({
  slug: '2d-arcade-game',
  title: '2D arcade game',
  summary: 'Design and build a complete short 2D arcade game with a menu, scoring, increasing difficulty and a published build.',
  overview:
    'Create a small but finished 2D game in Unity or Godot, in a genre such as a top-down shooter, endless runner or block breaker. It must have a start menu, core gameplay loop, scoring and high score, difficulty that ramps up, sound, a game-over screen and a playable build published online. Finishing and publishing is the point.',
  problem: 'Most beginner games are never finished. Shipping a complete small game teaches the whole loop from idea to players.',
  career: 'game',
  difficulty: 'beginner',
  hours: 30,
  skills: ['Game loop and input', 'Physics and collisions', 'Game UI', 'Audio', 'Publishing builds'],
  technologies: ['Unity (C#) or Godot (GDScript or C#)', 'itch.io'],
  objectives: [
    'Implement a core loop with responsive controls',
    'Manage game states (menu, playing, paused, game over)',
    'Tune difficulty and feel through playtesting',
    'Export and publish a build',
  ],
  features: [
    'Start menu, pause and game-over screens',
    'Core gameplay with at least two enemy or obstacle types',
    'Score and a saved high score',
    'Difficulty that increases over time',
    'Sound effects and music with a volume setting',
  ],
  technicalRequirements: [
    'Movement is frame-rate independent',
    'Game states handled by a clear state machine or scene flow',
    'High score persisted between sessions',
    'A web or desktop build that runs without the editor',
  ],
  stack: ['Unity or Godot: free engines with 2D tools', 'itch.io: free publishing'],
  deliverables: ['Repository (with Git LFS if needed)', 'Published build on itch.io', 'A short devlog: what you cut and why'],
  acceptanceCriteria: [
    'The game is playable from start to game over without errors',
    'Playing at 30 and 144 frames per second feels the same',
    'Three playtesters can play without instructions beyond the menu',
  ],
  prerequisites: ['Engine basics', 'Programming fundamentals in C# or GDScript'],
  stages: stages('game', 'engine-basics', 'game-projects'),
  topics: topics('game', 'game-loop-input', 'sprites-2d', 'game-ui-audio', 'physics-collisions', 'project-arcade-game'),
  resources: ['godot-first-2d-game', 'unity-learn', 'game-programming-patterns-state', 'itch-io-creators', 'gmtk-youtube'],
  milestones: [
    milestone('prototype', 'Prototype the core loop', 'Make the main mechanic fun with placeholder art.', [
      'Build the smallest version that is playable before adding anything else.',
    ], [
      ['movement', 'Player movement and controls'],
      ['core-mechanic', 'Core mechanic and one obstacle'],
    ]),
    milestone('complete', 'Complete the game', 'States, scoring and difficulty.', [
      'Write the list of everything needed to finish, then cut anything not essential.',
    ], [
      ['states', 'Menu, pause and game-over states'],
      ['scoring', 'Score and saved high score'],
      ['difficulty', 'Difficulty ramp'],
      ['audio', 'Sound and volume setting'],
    ]),
    milestone('ship', 'Playtest and publish', 'Get it in front of players.', [
      'Watch people play without helping; note where they get stuck.',
    ], [
      ['playtest', 'Playtest with three people and fix issues'],
      ['publish', 'Publish on itch.io'],
      ['devlog', 'Write the devlog'],
    ]),
  ],
})

export const verticalSlice = defineProject({
  slug: 'game-vertical-slice',
  title: 'Polished vertical slice',
  summary: 'Build one polished level of a larger game idea with enemy AI, saving, animation and game feel, profiled to run smoothly.',
  overview:
    'A vertical slice shows what a full game would feel like: one complete, polished level with the core systems working together. You will implement enemy behaviour with state machines, animation, a save system, juicy feedback and level design that teaches mechanics, then profile and optimise it.',
  problem: 'Studios and publishers judge game ideas by a polished slice. It is also the best portfolio piece for a game developer.',
  career: 'game',
  difficulty: 'intermediate',
  hours: 60,
  skills: ['State machines and AI', 'Animation', 'Save systems', 'Level design', 'Game feel', 'Profiling'],
  technologies: ['Unity or Godot', 'Git and Git LFS'],
  objectives: [
    'Build enemy behaviour with finite state machines',
    'Design a level that introduces mechanics gradually',
    'Add feedback (animation, particles, screen shake, sound) that makes actions feel good',
    'Profile and fix performance problems',
  ],
  features: [
    'One complete level of 5–10 minutes',
    'At least two enemy types with distinct behaviour',
    'Checkpoints and a save/load system',
    'Animated player and enemies',
    'Settings menu (audio, controls)',
  ],
  technicalRequirements: [
    'Enemy AI implemented as explicit states with transitions',
    'Save data versioned so older saves still load',
    'Holds a steady target frame rate on a mid-range machine, shown with profiler captures',
  ],
  stack: ['Unity or Godot', 'Engine profiler', 'Git LFS for assets'],
  deliverables: ['Repository', 'Playable build', 'Trailer or gameplay video', 'Post-mortem covering design and performance decisions'],
  acceptanceCriteria: [
    'Quitting and reloading restores the last checkpoint',
    'Each enemy type’s states can be explained from the code',
    'Profiler captures before and after optimisation are included',
  ],
  prerequisites: ['A finished small game', 'Game systems basics'],
  stages: stages('game', 'game-systems', 'polish-performance', 'game-projects'),
  topics: topics('game', 'state-machines', 'game-ai', 'save-systems', 'level-design', 'game-feel', 'profiling', 'project-vertical-slice'),
  resources: ['game-programming-patterns', 'level-design-book', 'unity-profiler', 'godot-saving-games', 'red-blob-games-pathfinding'],
  milestones: [
    milestone('systems', 'Core systems', 'Player, enemies and saving.', [
      'Draw each enemy’s state diagram before coding it.',
    ], [
      ['player', 'Player controller and animation'],
      ['enemy-ai', 'Two enemy types with state machines'],
      ['save-system', 'Checkpoints and versioned saves'],
    ]),
    milestone('level', 'Level', 'Design and build the level.', [
      'Introduce each mechanic safely before testing it under pressure.',
    ], [
      ['layout', 'Level layout and pacing'],
      ['playtest', 'Playtest and iterate'],
    ]),
    milestone('polish', 'Polish and performance', 'Feel and frame rate.', [
      'Profile first; optimise only what the profiler shows is slow.',
    ], [
      ['game-feel', 'Feedback and game feel'],
      ['profiling', 'Profile and optimise'],
      ['trailer-postmortem', 'Gameplay video and post-mortem'],
    ]),
  ],
})

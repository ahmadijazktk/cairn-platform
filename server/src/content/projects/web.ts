import { defineProject, milestone, stages, topics } from './helpers.js'

export const responsiveLandingPage = defineProject({
  slug: 'responsive-product-landing-page',
  title: 'Responsive product landing page',
  summary: 'Hand-build an accessible, mobile-first landing page for a fictional product from a written brief, without a framework.',
  overview:
    'You will turn a short product brief into a complete single-page site: hero, feature list, pricing table, testimonials and a sign-up form. Everything is written in semantic HTML and CSS you author yourself, laid out with Flexbox and Grid, and tested on a phone-sized screen first.',
  problem:
    'Small businesses need a fast, trustworthy page that explains a product and collects interest. Many existing pages break on phones, fail keyboard users or load megabytes of unused code.',
  career: 'fe',
  difficulty: 'beginner',
  hours: 14,
  skills: ['Semantic HTML', 'CSS layout', 'Responsive design', 'Accessibility basics'],
  technologies: ['HTML', 'CSS', 'Browser DevTools', 'Git'],
  objectives: [
    'Structure a page with landmarks and a logical heading outline',
    'Build layouts with Flexbox and CSS Grid that adapt from 320px to wide screens',
    'Write an accessible form with labels, input types and built-in validation',
    'Publish a static site and share a working link',
  ],
  features: [
    'Header with the product name and a navigation menu that works on small screens',
    'Hero section with a headline, one-sentence pitch and a primary call to action',
    'Three to six features, each with an icon or image and a short description',
    'Pricing table with at least two plans, readable on a phone without sideways scrolling',
    'Sign-up form (name, email, plan) with client-side validation messages',
    'Footer with contact details and links',
  ],
  technicalRequirements: [
    'No CSS framework or JavaScript library; small vanilla JavaScript is allowed only for the menu toggle',
    'Mobile-first CSS with at least two breakpoints',
    'All images have meaningful alt text (or empty alt when decorative)',
    'Every interactive element is reachable and visible with the keyboard',
    'The HTML passes the W3C validator without errors',
  ],
  stack: ['HTML and CSS: the foundation every framework builds on', 'GitHub Pages or Netlify: free static hosting', 'Lighthouse in Chrome DevTools: checks accessibility and performance'],
  deliverables: ['A public Git repository with a README describing the page and how you built it', 'A live URL', 'Screenshots at phone and desktop widths'],
  acceptanceCriteria: [
    'At 320px wide nothing overflows horizontally and text stays readable',
    'Submitting the form with an empty or invalid email shows a clear message',
    'The page can be used with keyboard alone, with a visible focus outline',
    'Lighthouse accessibility score is 90 or higher',
  ],
  prerequisites: ['HTML fundamentals and semantic HTML', 'CSS fundamentals, Flexbox and Grid'],
  stages: stages('fe', 'web-foundations', 'frontend-projects'),
  topics: topics('fe', 'semantic-html', 'forms-validation', 'flexbox', 'css-grid', 'responsive-design', 'project-landing-page'),
  resources: ['mdn-structuring-content-with-html', 'mdn-css-layout', 'mdn-web-forms', 'web-dev-learn-design', 'a11y-project-checklist'],
  milestones: [
    milestone('plan-structure', 'Plan and structure the content', 'Write the copy and the HTML skeleton before any styling.', [
      'Write the real text for every section first; layout decisions are easier with real content.',
      'Sketch the page at phone width, then at desktop width.',
      'Choose a landmark for each region (header, nav, main, section, footer) and plan one h1 with h2s beneath it.',
    ], [
      ['write-copy', 'Write the copy for every section'],
      ['sketch-layouts', 'Sketch phone and desktop layouts'],
      ['html-skeleton', 'Build the semantic HTML skeleton', 'Unstyled, the page should still read in a sensible order.'],
    ]),
    milestone('style-layout', 'Style and lay out mobile first', 'Add typography, colour and layout, starting at the smallest screen.', [
      'Set base typography and spacing with custom properties so values stay consistent.',
      'Use Flexbox for one-dimensional rows such as the navigation, and Grid for the feature and pricing sections.',
      'Add breakpoints only where the content starts to look stretched.',
    ], [
      ['base-styles', 'Set up typography, colours and spacing variables'],
      ['feature-grid', 'Lay out the features and pricing with Grid'],
      ['responsive-nav', 'Make the navigation work on small screens'],
      ['breakpoints', 'Add breakpoints and check 320px, 768px and 1280px'],
    ]),
    milestone('form-accessibility', 'Form and accessibility', 'Make the sign-up form usable and the page accessible.', [
      'Give every input a visible label and the most specific input type.',
      'Use required and pattern attributes, and make sure error messages are announced.',
      'Tab through the whole page and fix anything you cannot reach or see.',
    ], [
      ['signup-form', 'Build the sign-up form with validation'],
      ['keyboard-check', 'Complete a keyboard-only walkthrough'],
      ['lighthouse', 'Reach a Lighthouse accessibility score of 90+'],
    ]),
    milestone('publish', 'Publish and document', 'Deploy the page and explain your decisions.', [
      'Deploy to a static host and test the live link on a real phone.',
      'In the README, note one layout decision you would make differently next time.',
    ], [
      ['deploy', 'Deploy to a static host'],
      ['readme', 'Write the README with screenshots'],
    ]),
  ],
})

export const interactiveJsApp = defineProject({
  slug: 'budget-tracker-vanilla-js',
  title: 'Budget tracker in vanilla JavaScript',
  summary: 'Build a browser app that records income and expenses, filters them and remembers everything between visits.',
  overview:
    'A single-page budget tracker written with plain JavaScript and the DOM. Users add transactions, see totals update instantly, filter by category and month, and find their data still there when they come back. No framework: you manage state and rendering yourself, which is exactly what frameworks later automate.',
  problem: 'People want a quick, private way to see where their money goes without signing up to a service that stores their data.',
  career: 'fe',
  difficulty: 'intermediate',
  hours: 20,
  skills: ['DOM manipulation', 'Event handling', 'State management', 'Data persistence', 'Debugging'],
  technologies: ['JavaScript', 'HTML', 'CSS', 'localStorage', 'Git'],
  objectives: [
    'Keep application state in one place and render the UI from it',
    'Handle form submission, validation and delegated events',
    'Transform arrays of records with map, filter and reduce',
    'Persist and restore data with localStorage safely',
  ],
  features: [
    'Add a transaction with description, amount, type (income or expense), category and date',
    'Edit and delete existing transactions',
    'Show balance, total income and total expenses, updating immediately',
    'Filter the list by category and by month; the totals follow the filter',
    'Data survives a page reload',
    'An empty state when there are no transactions yet',
  ],
  technicalRequirements: [
    'No frameworks or UI libraries',
    'One state object is the source of truth; the DOM is re-rendered from it',
    'Amounts are validated (positive numbers, at most two decimals) and stored without floating-point rounding errors',
    'Corrupt or missing saved data must not crash the app',
    'Code is split into small functions or modules with clear names',
  ],
  stack: ['JavaScript (ES modules): structure without a build step', 'localStorage: simple persistence in the browser', 'Chrome DevTools: breakpoints and the Application panel'],
  deliverables: ['Repository with a README explaining the state and rendering approach', 'Live URL', 'A short screen recording or screenshots showing add, filter and reload'],
  acceptanceCriteria: [
    'Adding 0.1 and 0.2 shows a total of 0.30, not 0.30000000000000004',
    'Reloading the page keeps every transaction and the active filter resets cleanly',
    'Deleting a transaction updates the totals without a reload',
    'Invalid input shows a message next to the field and nothing is saved',
    'Replacing the saved data with invalid JSON in DevTools and reloading shows an empty, working app',
  ],
  prerequisites: ['JavaScript functions, arrays and objects', 'DOM manipulation and events'],
  stages: stages('fe', 'javascript', 'frontend-projects'),
  topics: topics('fe', 'dom-manipulation', 'events', 'js-arrays-objects', 'debugging-devtools', 'project-interactive-app'),
  resources: ['mdn-dynamic-scripting', 'javascript-info', 'chrome-devtools-docs', 'mdn-javascript-guide'],
  milestones: [
    milestone('data-model', 'Model the data', 'Decide how a transaction and the app state are represented.', [
      'Write down the fields of a transaction and what type each one has.',
      'Decide how to store money so arithmetic is exact (hint: think about the smallest unit).',
      'Write the pure functions that compute totals from a list before touching the DOM.',
    ], [
      ['transaction-shape', 'Define the transaction and state shape'],
      ['totals-functions', 'Write pure functions for balance, income and expenses'],
    ]),
    milestone('render-input', 'Render and add transactions', 'Connect the form and the list to the state.', [
      'Render the whole list from state in one function, and call it after every change.',
      'Validate the form before changing state, and show errors next to the fields.',
      'Use one event listener on the list (event delegation) for edit and delete buttons.',
    ], [
      ['render-list', 'Render the list and totals from state'],
      ['add-form', 'Add transactions through a validated form'],
      ['edit-delete', 'Edit and delete with event delegation'],
    ]),
    milestone('filter-persist', 'Filters and persistence', 'Filter the view and remember the data.', [
      'Keep filters in state too, and derive the visible list from transactions plus filters.',
      'Save after every change; load once at start-up inside a try/catch.',
    ], [
      ['filters', 'Filter by category and month'],
      ['persistence', 'Save and restore with localStorage'],
      ['corrupt-data', 'Recover gracefully from corrupt saved data'],
    ]),
    milestone('ship', 'Polish and publish', 'Finish the details and share it.', [
      'Add an empty state and check the app on a phone.',
      'Explain your state approach in the README in a few sentences.',
    ], [
      ['empty-state', 'Add empty states and responsive layout'],
      ['deploy-readme', 'Deploy and write the README'],
    ]),
  ],
})

export const reactApiApp = defineProject({
  slug: 'react-movie-explorer',
  title: 'React app on a public API: film explorer',
  summary: 'Build a React app that searches a public film API, shows details on their own routes and keeps a watchlist.',
  overview:
    'A multi-page React application that talks to a real public API (for example TMDB or OMDb, using your own free key). Users search, page through results, open a detail route for each title and save titles to a watchlist that persists. The focus is on data fetching with loading and error states, routing and component design.',
  problem: 'Most real frontend work is displaying remote data reliably: slow networks, empty results, errors and shareable URLs all have to be handled.',
  career: 'fe',
  difficulty: 'intermediate',
  hours: 30,
  skills: ['React components and hooks', 'Client-side routing', 'API integration', 'Loading and error states', 'Environment configuration'],
  technologies: ['React', 'React Router', 'Vite', 'Fetch API', 'TypeScript (optional)'],
  objectives: [
    'Split a UI into reusable components with clear props',
    'Fetch data in effects or with a data library, handling loading, empty and error states',
    'Keep search terms and pages in the URL so results can be shared',
    'Keep secrets and configuration out of the source code',
  ],
  features: [
    'Search page with debounced input and paginated results',
    'Detail route (/title/:id) that loads on its own when opened directly',
    'Watchlist: add and remove from both the results and the detail page, persisted locally',
    'Visible loading, empty and error states, with a retry for errors',
    'Responsive layout that works on a phone',
  ],
  technicalRequirements: [
    'React function components and hooks only',
    'The API key is read from an environment variable and not committed',
    'Search query and page are reflected in the URL',
    'Out-of-order responses never overwrite newer results',
    'At least three components are reused in more than one place',
  ],
  stack: ['Vite + React: fast setup and a production build', 'React Router: real URLs for each view', 'TanStack Query (optional): caching and request state'],
  deliverables: ['Repository with setup instructions, including the environment variable', 'Live deployment', 'README section on how you handled loading and errors'],
  acceptanceCriteria: [
    'Opening /title/<id> in a new tab shows that title without visiting search first',
    'Copying the search URL into another tab shows the same results page',
    'Turning the network off in DevTools shows an error with a working retry',
    'The watchlist survives a reload',
    'The repository does not contain the API key',
  ],
  prerequisites: ['JavaScript async and fetch', 'React components, props, state and hooks'],
  stages: stages('fe', 'react', 'frontend-projects'),
  topics: topics('fe', 'react-components', 'hooks', 'react-routing', 'api-integration', 'project-api-app'),
  resources: ['react-learn', 'react-synchronizing-with-effects', 'react-router-docs', 'tanstack-query-docs', 'vite-guide'],
  milestones: [
    milestone('setup', 'Set up the project and API access', 'Create the app and make one successful request.', [
      'Create a Vite React project and add routing.',
      'Register for an API key and load it from an environment variable.',
      'Make one request and log the response shape before designing components.',
    ], [
      ['scaffold', 'Scaffold the app with routing'],
      ['api-key', 'Configure the API key through the environment'],
    ]),
    milestone('search', 'Search and results', 'Build the search experience with every request state.', [
      'Store the query and page in the URL search params and derive the request from them.',
      'Debounce typing so you do not send a request per keystroke.',
      'Ignore or abort responses for queries that are no longer current.',
    ], [
      ['search-input', 'Debounced search synced to the URL'],
      ['results-list', 'Results list with pagination'],
      ['request-states', 'Loading, empty and error states with retry'],
    ]),
    milestone('detail-watchlist', 'Detail pages and watchlist', 'Add the detail route and saved titles.', [
      'Make the detail page fetch by id so it works when opened directly.',
      'Keep the watchlist in one place (context or a small store) and persist it.',
    ], [
      ['detail-route', 'Detail route that loads on its own'],
      ['watchlist', 'Persisted watchlist'],
    ]),
    milestone('release', 'Release', 'Make it production ready and deploy.', [
      'Check the layout on a phone and fix anything that overflows.',
      'Configure your host so deep links do not return 404.',
    ], [
      ['responsive-pass', 'Responsive and accessibility pass'],
      ['deploy', 'Deploy with SPA routing working'],
    ]),
  ],
})

export const fullStackAuthApp = defineProject({
  slug: 'full-stack-auth-notes',
  title: 'Notes app with secure authentication',
  summary: 'Build a full-stack notes app where people register, sign in and only ever see their own notes.',
  overview:
    'A React frontend and a Node/Express API backed by a database. Users register, sign in with a session stored in an HTTP-only cookie, and create, edit and delete private notes. You will design the API, store passwords safely and make sure no request can reach another user’s data.',
  problem: 'Almost every product needs accounts. Getting authentication wrong leaks private data, so it is worth learning carefully on something small.',
  career: 'fs',
  difficulty: 'intermediate',
  hours: 35,
  skills: ['REST API design', 'Authentication', 'Password hashing', 'Authorization checks', 'Connecting frontend and backend'],
  technologies: ['React', 'Node.js', 'Express', 'PostgreSQL or MongoDB', 'bcrypt or argon2'],
  objectives: [
    'Design REST endpoints with correct status codes and validation',
    'Store passwords with a slow, salted hash and keep sessions in HTTP-only cookies',
    'Scope every database query to the signed-in user',
    'Handle authentication state in the frontend, including expired sessions',
  ],
  features: [
    'Register, sign in and sign out',
    'Create, list, edit and delete notes (title and body)',
    'Notes are private: users only see their own',
    'Clear form errors (email taken, wrong password, invalid input)',
    'Signed-out users are sent to the sign-in page and back afterwards',
  ],
  technicalRequirements: [
    'Passwords hashed with bcrypt or argon2; never logged or returned',
    'Session or token stored in an HTTP-only, SameSite cookie, not localStorage',
    'Server-side validation of every request body',
    'Requests for another user’s note return 404',
    'Rate limiting on the sign-in endpoint',
    'Configuration and secrets come from environment variables with an .env.example',
  ],
  stack: ['React + Vite: the client', 'Express: a small, explicit API', 'PostgreSQL with Prisma, or MongoDB with Mongoose: persistence', 'zod (or similar): request validation'],
  deliverables: ['Repository with client and server, setup instructions and .env.example', 'Live deployment of both parts', 'API documentation (a table of endpoints or an OpenAPI file)'],
  acceptanceCriteria: [
    'A second account cannot read, edit or delete the first account’s notes, even by changing ids in requests',
    'The password column/field contains only hashes',
    'The session cookie is HttpOnly and is not readable from document.cookie',
    'Ten failed sign-ins in a row are rate limited',
    'Invalid request bodies return 400 with field messages',
  ],
  prerequisites: ['React state and forms', 'Express basics', 'A database course or tutorial'],
  stages: stages('fs', 'backend-node', 'fullstack-projects'),
  topics: topics('fs', 'express-server', 'authentication', 'connecting-the-stack', 'web-security', 'project-crud-app'),
  resources: ['express-guide', 'owasp-authentication-cheat-sheet', 'owasp-session-management-cheat-sheet', 'mdn-web-security', 'full-stack-open'],
  milestones: [
    milestone('api-design', 'Design the API and data', 'Plan endpoints and models before writing them.', [
      'List every endpoint with its method, path, body and possible responses.',
      'Design the user and note models, including which fields are unique and indexed.',
    ], [
      ['endpoint-table', 'Write the endpoint table'],
      ['models', 'Create the user and note models'],
    ]),
    milestone('auth', 'Authentication', 'Register, sign in and sessions on the server.', [
      'Hash passwords on registration and compare hashes on sign-in.',
      'Issue a session in an HTTP-only cookie and write middleware that rejects unauthenticated requests.',
      'Add rate limiting to sign-in.',
    ], [
      ['register-login', 'Register and sign-in endpoints with hashing'],
      ['session-middleware', 'Session cookie and auth middleware'],
      ['rate-limit', 'Rate-limit sign-in'],
    ]),
    milestone('notes-api', 'Notes API', 'CRUD endpoints that only touch the caller’s data.', [
      'Include the user id in every query filter, not just in a later check.',
      'Validate bodies and return consistent error shapes.',
    ], [
      ['notes-crud', 'Notes CRUD endpoints scoped to the user'],
      ['ownership-test', 'Test cross-user access returns 404'],
    ]),
    milestone('client', 'Client', 'Connect the React app to the API.', [
      'Send requests with credentials included, and handle 401 by returning to sign-in.',
      'Show server field errors next to the right inputs.',
    ], [
      ['auth-screens', 'Sign-in and registration screens'],
      ['notes-ui', 'Notes list and editor'],
      ['session-expiry', 'Handle expired sessions'],
    ]),
    milestone('deploy', 'Deploy', 'Run both parts in production.', [
      'Configure CORS and cookie settings for your production domains.',
      'Document setup and endpoints in the README.',
    ], [
      ['deploy-both', 'Deploy the client and API'],
      ['docs', 'Write the README and API docs'],
    ]),
  ],
})

export const fullStackTaskManager = defineProject({
  slug: 'team-task-board',
  title: 'Full-stack team task board',
  summary: 'Build a production-style task board for small teams: projects, members, tasks with status, assignees and due dates.',
  overview:
    'A complete web application in the shape of real products: teams create projects, invite members by email address, and move tasks across To do, In progress and Done. You will handle relational data, role-based permissions, filtering and pagination, automated tests and a CI pipeline. Work through it milestone by milestone; each one leaves the app working.',
  problem: 'Small teams need a simple shared place to agree who is doing what by when, without the complexity of enterprise tools.',
  career: 'fs',
  difficulty: 'advanced',
  hours: 70,
  skills: ['Relational data modelling', 'Role-based authorization', 'Testing across the stack', 'CI/CD', 'Performance and pagination'],
  technologies: ['React or Next.js', 'Node.js', 'PostgreSQL', 'Prisma', 'Playwright', 'GitHub Actions', 'Docker'],
  objectives: [
    'Model many-to-many relationships (users, teams, projects) with constraints',
    'Enforce owner, member and viewer permissions on the server',
    'Write unit, integration and end-to-end tests',
    'Ship through an automated pipeline to a production host',
  ],
  features: [
    'Accounts with sign-in (reuse your auth knowledge)',
    'Teams with owner, member and viewer roles; owners add and remove members',
    'Projects within a team, each with a board of tasks',
    'Tasks: title, description, status, assignee, due date and priority',
    'Board view with drag-and-drop or buttons to change status',
    'Filter tasks by assignee, status and due date; paginated list view',
    'Activity history on each task (who changed what, when)',
  ],
  technicalRequirements: [
    'Permissions checked on the server for every write; viewers cannot change anything',
    'Database constraints and indexes for common queries (tasks by project and status)',
    'Pagination on list endpoints; no endpoint returns unbounded data',
    'At least 20 automated tests, including one end-to-end flow',
    'CI runs lint, tests and build on every push',
    'Runs locally with one command (for example docker compose up)',
  ],
  stack: ['Next.js or React + Express: client and API', 'PostgreSQL + Prisma: relational data and migrations', 'Playwright: end-to-end tests', 'GitHub Actions: CI', 'Docker Compose: local environment'],
  deliverables: ['Repository with migrations, seed data and setup instructions', 'Live deployment with a demo account', 'Architecture notes: data model diagram and permission rules', 'CI badge or link to passing runs'],
  acceptanceCriteria: [
    'A viewer’s attempt to edit a task returns 403, both in the UI and through direct API calls',
    'Removing a member immediately revokes their access',
    'Task lists with 1,000 tasks still load a page in under a second locally',
    'The end-to-end test creates a team, a project and a task, and moves it to Done',
    'A failing test blocks the pipeline',
  ],
  prerequisites: ['A full-stack app with authentication', 'SQL and data modelling', 'Basic testing'],
  stages: stages('fs', 'delivery', 'fullstack-projects'),
  topics: topics('fs', 'data-modelling', 'sql-databases', 'testing-across-stack', 'ci-cd', 'docker-deployment', 'project-saas'),
  resources: ['prisma-docs', 'postgresql-tutorial', 'playwright-docs', 'github-actions-docs', 'owasp-cheat-sheets', 'docker-get-started'],
  milestones: [
    milestone('model', 'Data model and permissions', 'Design the schema and write the permission rules down first.', [
      'Draw the entities and relationships; decide which deletes cascade.',
      'Write a permission table: for each role, which actions are allowed.',
      'Create migrations and a seed script with realistic data.',
    ], [
      ['erd', 'Draw the data model'],
      ['permission-table', 'Write the permission rules'],
      ['migrations-seed', 'Migrations and seed data'],
    ]),
    milestone('core-api', 'Teams, projects and tasks API', 'Build the server with permissions enforced.', [
      'Centralise permission checks in one function or middleware so no route forgets them.',
      'Add pagination and filtering to task listing, backed by indexes.',
      'Record an activity entry in the same transaction as each task change.',
    ], [
      ['teams-members', 'Teams and membership endpoints'],
      ['tasks-api', 'Projects and tasks endpoints with filters and pagination'],
      ['activity-log', 'Task activity history'],
      ['permission-tests', 'Integration tests for each role'],
    ]),
    milestone('client', 'Board and list UI', 'Build the interface on top of the API.', [
      'Show only the actions the current user’s role allows, but never rely on that for security.',
      'Update the board optimistically and roll back if the server refuses.',
    ], [
      ['board-view', 'Board view with status changes'],
      ['list-filters', 'List view with filters and pagination'],
      ['member-management', 'Member management for owners'],
    ]),
    milestone('quality-delivery', 'Quality and delivery', 'Automate checks and deploy.', [
      'Write the end-to-end test for the main flow first; it protects the rest.',
      'Run lint, tests and build in CI; deploy only from the main branch.',
      'Seed a demo account in production and document it.',
    ], [
      ['e2e-test', 'End-to-end test of the main flow'],
      ['ci-pipeline', 'CI pipeline for lint, tests and build'],
      ['production-deploy', 'Production deployment with a demo account'],
      ['architecture-notes', 'Architecture notes in the README'],
    ]),
  ],
})

export const fullStackRealtimeChat = defineProject({
  slug: 'realtime-support-chat',
  title: 'Real-time support chat',
  summary: 'Build a small customer-support chat with live messages, typing indicators and an agent inbox.',
  overview:
    'Visitors open a chat widget and talk to support agents in real time. Agents see an inbox of conversations, claim one and reply. Messages are stored, delivered live over WebSockets and survive reloads. You will learn how real-time systems differ from request/response APIs.',
  problem: 'Support teams need to answer customers quickly, and customers expect replies to appear instantly without refreshing.',
  career: 'fs',
  difficulty: 'advanced',
  hours: 55,
  skills: ['WebSockets', 'Event-driven design', 'Persistence', 'Authorization for real-time channels', 'Reconnection handling'],
  technologies: ['React', 'Node.js', 'Socket.IO or ws', 'PostgreSQL or MongoDB'],
  objectives: [
    'Design events and payloads for a real-time protocol',
    'Authorize socket connections and room membership on the server',
    'Store messages and load history consistently with live delivery',
    'Handle disconnects, reconnects and duplicate delivery',
  ],
  features: [
    'Visitor chat widget that starts a conversation',
    'Agent sign-in and an inbox of open conversations, newest activity first',
    'Agents claim conversations; claimed conversations show the agent’s name',
    'Live messages in both directions with typing indicators',
    'History loads on reload; messages sent while offline are delivered on reconnect',
    'Agents can close a conversation',
  ],
  technicalRequirements: [
    'Socket connections are authenticated; a visitor can only join their own conversation',
    'Each message has a client-generated id so retries do not create duplicates',
    'Messages are persisted before being acknowledged to the sender',
    'Input length and rate limits on messages',
  ],
  stack: ['Socket.IO: rooms, acknowledgements and reconnection', 'Express: REST for history and auth', 'PostgreSQL or MongoDB: conversations and messages'],
  deliverables: ['Repository with setup instructions', 'Live deployment', 'A protocol document listing every event and its payload'],
  acceptanceCriteria: [
    'Two browsers see each other’s messages in under a second',
    'Killing the network for 10 seconds and restoring it delivers queued messages exactly once',
    'A visitor cannot read another visitor’s conversation by guessing ids',
    'Reloading the agent inbox shows the same state as before',
  ],
  prerequisites: ['A full-stack app with authentication', 'Async JavaScript'],
  stages: stages('fs', 'delivery', 'fullstack-projects'),
  topics: topics('fs', 'connecting-the-stack', 'web-security', 'project-realtime'),
  resources: ['nodejs-learn', 'express-guide', 'owasp-cheat-sheets', 'mdn-web-security'],
  milestones: [
    milestone('protocol', 'Protocol and data', 'Decide events, payloads and storage.', [
      'List every event (join, message, typing, claim, close) with its payload and who may send it.',
      'Design conversation and message models with the indexes history queries need.',
    ], [
      ['protocol-doc', 'Write the protocol document'],
      ['models', 'Conversation and message models'],
    ]),
    milestone('server', 'Real-time server', 'Authenticated sockets, rooms and persistence.', [
      'Authenticate during the socket handshake and refuse unknown users.',
      'Persist, then broadcast, then acknowledge; dedupe by client message id.',
    ], [
      ['socket-auth', 'Authenticated socket connections'],
      ['rooms', 'Conversation rooms with membership checks'],
      ['persist-ack', 'Persist and acknowledge messages without duplicates'],
    ]),
    milestone('clients', 'Visitor widget and agent inbox', 'Build both interfaces.', [
      'Queue outgoing messages locally while disconnected and resend on reconnect.',
      'Show delivery state for each message (sending, sent, failed).',
    ], [
      ['visitor-widget', 'Visitor chat widget'],
      ['agent-inbox', 'Agent inbox with claim and close'],
      ['typing', 'Typing indicators'],
    ]),
    milestone('resilience', 'Resilience and release', 'Prove it survives bad networks, then deploy.', [
      'Test with DevTools offline mode and throttling.',
      'Make sure your host supports WebSockets and configure sticky sessions if you run more than one instance.',
    ], [
      ['offline-test', 'Offline and reconnect testing'],
      ['deploy', 'Deploy and document'],
    ]),
  ],
})

export const crudRestApi = defineProject({
  slug: 'library-rest-api',
  title: 'Library management REST API',
  summary: 'Design and build a documented REST API for a small library: books, members and loans, with validation and tests.',
  overview:
    'A backend-only project: an HTTP API that a library’s front desk could use. It manages books and copies, members, and loans with due dates and returns. You will design resources and status codes, validate input, model relational data and document the API so another developer could use it without asking you.',
  problem: 'Front-end apps, mobile apps and other services all need a reliable, well-documented API to work with shared data.',
  career: 'be',
  difficulty: 'beginner',
  hours: 25,
  skills: ['REST design', 'Input validation', 'Relational modelling', 'Error handling', 'API documentation', 'Testing'],
  technologies: ['Node.js + Express or Python + FastAPI', 'PostgreSQL', 'OpenAPI', 'Postman'],
  objectives: [
    'Design resource URLs, methods and status codes consistently',
    'Validate every input and return helpful errors',
    'Model one-to-many relationships with foreign keys and constraints',
    'Document the API with OpenAPI',
  ],
  features: [
    'CRUD for books (title, author, ISBN, year) and members',
    'Copies: a book can have several physical copies',
    'Borrow a copy (creates a loan with a due date) and return it',
    'List overdue loans',
    'Search books by title or author with pagination',
  ],
  technicalRequirements: [
    'A copy cannot be borrowed while it is on loan (enforced in the database or in a transaction)',
    'ISBNs are validated and unique',
    'Errors use one JSON shape with a code and message',
    'Pagination on all list endpoints',
    'At least 15 automated tests covering success and failure cases',
  ],
  stack: ['Express or FastAPI: a small HTTP framework', 'PostgreSQL: relational data with constraints', 'OpenAPI: documentation that tools understand', 'Postman: exploring and sharing requests'],
  deliverables: ['Repository with migrations and setup instructions', 'OpenAPI document (served at /docs or included as a file)', 'Test suite that runs with one command'],
  acceptanceCriteria: [
    'Borrowing a copy that is already on loan returns 409',
    'Creating a book with an invalid ISBN returns 400 with a field message',
    'Unknown ids return 404, not 500',
    'GET /loans?overdue=true returns only loans past their due date and not returned',
    'All tests pass from a clean checkout',
  ],
  prerequisites: ['One programming language', 'HTTP fundamentals', 'Basic SQL'],
  stages: stages('be', 'web-and-apis', 'backend-projects'),
  topics: topics('be', 'rest-api-design', 'input-validation', 'api-documentation', 'sql-fundamentals', 'data-modelling', 'project-crud-api'),
  resources: ['azure-api-design', 'openapi-learn', 'express-guide', 'fastapi-tutorial', 'postgresql-tutorial', 'owasp-input-validation-cheat-sheet'],
  milestones: [
    milestone('design', 'Design the API', 'Resources, routes and data model on paper first.', [
      'Name resources as nouns and decide which actions are sub-resources (for example returning a loan).',
      'Pick status codes for every success and failure case.',
      'Design tables and constraints, including what prevents double borrowing.',
    ], [
      ['resource-design', 'Design resources and routes'],
      ['schema', 'Design the database schema'],
    ]),
    milestone('build', 'Build the endpoints', 'Implement CRUD, loans and search.', [
      'Start with books and members, then copies, then loans.',
      'Validate at the edge of the system before any database call.',
    ], [
      ['books-members', 'Books and members endpoints'],
      ['loans', 'Borrow and return with conflict handling'],
      ['search-pagination', 'Search and pagination'],
    ]),
    milestone('document-test', 'Document and test', 'Make the API usable by someone else.', [
      'Write tests for each failure case you listed in the design.',
      'Generate or write the OpenAPI document and check it against real responses.',
    ], [
      ['tests', 'Automated tests for success and failure'],
      ['openapi', 'OpenAPI documentation'],
    ]),
  ],
})

export const productionApi = defineProject({
  slug: 'url-shortener-production-api',
  title: 'Production-ready URL shortener',
  summary: 'Build a URL shortener with accounts, analytics, caching, rate limits, containers and monitoring.',
  overview:
    'A small service with the concerns of a real production backend. Users create short links, see click counts over time and manage their links. Redirects must be fast, so you will cache them. The service runs in containers, logs structured events, exposes health checks and metrics, and deploys automatically.',
  problem: 'Shorteners look simple but have the problems every popular API faces: hot read paths, abuse, analytics at volume and staying up.',
  career: 'be',
  difficulty: 'advanced',
  hours: 60,
  skills: ['Caching', 'Rate limiting', 'Background processing', 'Containerisation', 'Observability', 'CI/CD'],
  technologies: ['Node.js or Python or Go', 'PostgreSQL', 'Redis', 'Docker', 'GitHub Actions', 'OpenTelemetry or Prometheus'],
  objectives: [
    'Separate a hot read path (redirects) from write paths and cache it',
    'Record analytics without slowing redirects down',
    'Protect the service from abuse with validation and rate limits',
    'Run, observe and deploy the service like a production system',
  ],
  features: [
    'Accounts and API keys for creating links',
    'Create short links with optional custom alias and expiry date',
    'Redirect endpoint returning 301 or 302 as you decide and justify',
    'Click analytics per link: total and per day',
    'Disable or delete links',
    'Health and metrics endpoints',
  ],
  technicalRequirements: [
    'Redirect lookups served from Redis when cached; cache invalidated when a link changes',
    'Click events recorded asynchronously (queue or batched writes)',
    'Destination URLs validated; reject non-http(s) schemes',
    'Rate limits per API key on link creation',
    'Structured JSON logs with a request id',
    'Docker image and docker compose for local development; CI builds and tests on every push',
  ],
  stack: ['PostgreSQL: links and aggregated analytics', 'Redis: cache and rate limit counters', 'Docker: consistent environments', 'GitHub Actions: CI/CD', 'OpenTelemetry or Prometheus: metrics'],
  deliverables: ['Repository with docker compose, migrations and setup instructions', 'Live deployment', 'Design notes covering caching, analytics and trade-offs', 'Load test results for the redirect endpoint'],
  acceptanceCriteria: [
    'Redirect p95 latency is lower with the cache warm than cold, shown in your load test results',
    'Editing a link’s destination takes effect on the next redirect',
    'A javascript: URL is rejected with 400',
    'Exceeding the creation rate limit returns 429 with a Retry-After header',
    'The health endpoint reports unhealthy when the database is unreachable',
  ],
  prerequisites: ['A REST API with a database', 'Authentication', 'Basic Docker'],
  stages: stages('be', 'production-backend', 'architecture-and-delivery', 'backend-projects'),
  topics: topics('be', 'caching', 'docker-basics', 'logging-monitoring', 'background-jobs', 'ci-cd', 'project-production-api'),
  resources: ['redis-docs', 'docker-build-best-practices', 'opentelemetry-docs', 'github-actions-docs', 'twelve-factor-app', 'system-design-primer'],
  milestones: [
    milestone('core', 'Core service', 'Links, accounts and redirects without caching.', [
      'Decide how short codes are generated and how collisions are avoided.',
      'Choose between 301 and 302 and write down why (think about analytics).',
    ], [
      ['code-generation', 'Short code generation without collisions'],
      ['links-api', 'Link creation and management API'],
      ['redirect', 'Redirect endpoint'],
    ]),
    milestone('performance', 'Caching and analytics', 'Make redirects fast and count clicks off the hot path.', [
      'Cache lookups with a TTL and invalidate on change.',
      'Push click events to a queue or buffer and aggregate them in the background.',
      'Measure before and after with a simple load test.',
    ], [
      ['redis-cache', 'Redis cache with invalidation'],
      ['async-analytics', 'Asynchronous click analytics'],
      ['load-test', 'Load test and record results'],
    ]),
    milestone('protection', 'Abuse protection', 'Validation and limits.', [
      'Validate destinations strictly and consider blocking known-bad domains.',
      'Rate limit by API key using Redis counters.',
    ], [
      ['url-validation', 'Strict destination validation'],
      ['rate-limits', 'Per-key rate limits'],
    ]),
    milestone('operations', 'Operations and delivery', 'Containers, observability and automated deploys.', [
      'Write a small, non-root production image with a multi-stage build.',
      'Add request ids to logs and expose metrics for request counts and latency.',
      'Run tests and build in CI and deploy from main.',
    ], [
      ['docker', 'Production Docker image and compose file'],
      ['observability', 'Structured logs, health check and metrics'],
      ['ci-cd', 'CI/CD pipeline'],
      ['design-notes', 'Design notes and trade-offs'],
    ]),
  ],
})

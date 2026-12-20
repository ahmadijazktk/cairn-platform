/**
 * Courses. CAIRN hosts none of this material: every lesson links to the
 * provider's own page. `arrangedBy: 'provider'` means the modules follow the
 * provider's published structure; `'cairn'` means CAIRN arranged the
 * provider's pages into a study order.
 */
import { career, defineCourse, on } from './helpers.js'
import type { CourseContent } from './types.js'

const mdn = 'https://developer.mozilla.org/en-US/docs/Learn_web_development'
const py = 'https://docs.python.org/3/tutorial'
const jsinfo = 'https://javascript.info'
const pg = 'https://www.postgresql.org/docs/current'
const git = 'https://git-scm.com/book/en/v2'
const fso = 'https://fullstackopen.com/en'
const k8s = 'https://kubernetes.io/docs/tutorials/kubernetes-basics'
const mlcc = 'https://developers.google.com/machine-learning/crash-course'
const pw = 'https://playwright.dev/docs'
const psa = 'https://portswigger.net/web-security'
const godot = 'https://docs.godotengine.org/en/stable/getting_started/first_2d_game'
const compose = 'https://developer.android.com/courses/android-basics-compose'

export const courseContent: CourseContent[] = [
  defineCourse({
    slug: 'web-foundations-with-mdn',
    title: 'Web foundations with MDN',
    provider: 'MDN Web Docs',
    arrangedBy: 'cairn',
    url: `${mdn}`,
    description:
      'A study plan through MDN’s free learning area: how the web works, then HTML, CSS, layout and forms, in the order they build on each other.',
    objectives: [
      'Explain what happens when a browser loads a page',
      'Write well-structured, semantic HTML',
      'Style pages with the cascade, the box model and modern layout',
      'Build accessible forms with built-in validation',
    ],
    careers: [career('fe'), career('fs'), career('ux')],
    technologies: ['HTML', 'CSS'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'getting-started',
        title: 'How the web works',
        lessons: [
          { key: 'how-the-web-works', title: 'How the web works', url: `${mdn}/Getting_started/Web_standards/How_the_web_works`, topics: [...on('fe', 'how-the-web-works'), ...on('fs', 'how-the-web-works')] },
        ],
      },
      {
        key: 'html',
        title: 'Structuring content with HTML',
        lessons: [
          { key: 'basic-html-syntax', title: 'Basic HTML syntax', url: `${mdn}/Core/Structuring_content/Basic_HTML_syntax`, topics: on('fe', 'html-fundamentals') },
          { key: 'headings-and-paragraphs', title: 'Headings and paragraphs', url: `${mdn}/Core/Structuring_content/Headings_and_paragraphs`, topics: on('fe', 'html-fundamentals') },
          { key: 'lists', title: 'Lists', url: `${mdn}/Core/Structuring_content/Lists`, topics: on('fe', 'html-fundamentals') },
          { key: 'structuring-documents', title: 'Structuring documents', url: `${mdn}/Core/Structuring_content/Structuring_documents`, topics: on('fe', 'semantic-html') },
          { key: 'creating-links', title: 'Creating links', url: `${mdn}/Core/Structuring_content/Creating_links`, topics: on('fe', 'html-fundamentals') },
          { key: 'html-images', title: 'Images in HTML', url: `${mdn}/Core/Structuring_content/HTML_images`, topics: on('fe', 'html-fundamentals') },
          { key: 'html-tables', title: 'HTML table basics', url: `${mdn}/Core/Structuring_content/HTML_table_basics`, topics: on('fe', 'html-fundamentals') },
        ],
      },
      {
        key: 'css',
        title: 'CSS styling basics',
        lessons: [
          { key: 'what-is-css', title: 'What is CSS?', url: `${mdn}/Core/Styling_basics/What_is_CSS`, topics: on('fe', 'css-fundamentals') },
          { key: 'basic-selectors', title: 'Basic CSS selectors', url: `${mdn}/Core/Styling_basics/Basic_selectors`, topics: on('fe', 'css-fundamentals') },
          { key: 'box-model', title: 'The box model', url: `${mdn}/Core/Styling_basics/Box_model`, topics: on('fe', 'css-fundamentals') },
          { key: 'cascade', title: 'Handling conflicts', url: `${mdn}/Core/Styling_basics/Handling_conflicts`, topics: on('fe', 'css-fundamentals') },
          { key: 'values-and-units', title: 'Values and units', url: `${mdn}/Core/Styling_basics/Values_and_units`, topics: on('fe', 'css-fundamentals') },
        ],
      },
      {
        key: 'layout',
        title: 'CSS layout',
        lessons: [
          { key: 'flexbox', title: 'Flexbox', url: `${mdn}/Core/CSS_layout/Flexbox`, topics: on('fe', 'flexbox') },
          { key: 'grids', title: 'Grids', url: `${mdn}/Core/CSS_layout/Grids`, topics: on('fe', 'css-grid') },
          { key: 'responsive-design', title: 'Responsive design', url: `${mdn}/Core/CSS_layout/Responsive_Design`, topics: [...on('fe', 'responsive-design'), ...on('fs', 'responsive-design')] },
        ],
      },
      {
        key: 'forms',
        title: 'Web forms',
        lessons: [
          { key: 'your-first-form', title: 'Your first form', url: `${mdn}/Extensions/Forms/Your_first_form`, topics: on('fe', 'forms-validation') },
          { key: 'form-validation', title: 'Client-side form validation', url: `${mdn}/Extensions/Forms/Form_validation`, topics: on('fe', 'forms-validation') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'javascript-fundamentals',
    title: 'JavaScript fundamentals',
    provider: 'javascript.info',
    arrangedBy: 'cairn',
    url: `${jsinfo}/`,
    description:
      'A focused path through The Modern JavaScript Tutorial: the language basics, objects and arrays, closures, asynchronous code and the DOM.',
    objectives: [
      'Write programs with variables, conditions, loops and functions',
      'Work confidently with objects, arrays and destructuring',
      'Understand closures and how functions capture scope',
      'Handle asynchronous work with promises and async/await',
      'Change a page in response to user events',
    ],
    careers: [career('fe'), career('fs')],
    technologies: ['JavaScript', 'DOM'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'basics',
        title: 'Language basics',
        lessons: [
          { key: 'variables', title: 'Variables', url: `${jsinfo}/variables`, topics: on('fe', 'js-variables-types') },
          { key: 'data-types', title: 'Data types', url: `${jsinfo}/types`, topics: on('fe', 'js-variables-types') },
          { key: 'conditionals', title: 'Conditional branching', url: `${jsinfo}/ifelse`, topics: on('fe', 'js-variables-types') },
          { key: 'loops', title: 'Loops: while and for', url: `${jsinfo}/while-for`, topics: on('fe', 'js-variables-types') },
          { key: 'functions', title: 'Functions', url: `${jsinfo}/function-basics`, topics: on('fe', 'js-functions') },
          { key: 'arrow-functions', title: 'Arrow functions, the basics', url: `${jsinfo}/arrow-functions-basics`, topics: on('fe', 'js-functions') },
        ],
      },
      {
        key: 'objects-arrays',
        title: 'Objects and arrays',
        lessons: [
          { key: 'objects', title: 'Objects', url: `${jsinfo}/object`, topics: on('fe', 'js-arrays-objects') },
          { key: 'arrays', title: 'Arrays', url: `${jsinfo}/array`, topics: on('fe', 'js-arrays-objects') },
          { key: 'array-methods', title: 'Array methods', url: `${jsinfo}/array-methods`, topics: on('fe', 'js-arrays-objects') },
          { key: 'destructuring', title: 'Destructuring assignment', url: `${jsinfo}/destructuring-assignment`, topics: on('fe', 'es6-plus') },
        ],
      },
      {
        key: 'functions-in-depth',
        title: 'Functions in depth',
        lessons: [
          { key: 'closures', title: 'Variable scope and closures', url: `${jsinfo}/closure`, topics: on('fe', 'js-functions') },
        ],
      },
      {
        key: 'async',
        title: 'Asynchronous JavaScript',
        lessons: [
          { key: 'callbacks', title: 'Introduction: callbacks', url: `${jsinfo}/callbacks`, topics: [...on('fe', 'async-javascript'), ...on('fs', 'async-javascript')] },
          { key: 'promises', title: 'Promise', url: `${jsinfo}/promise-basics`, topics: on('fe', 'promises-async-await') },
          { key: 'async-await', title: 'Async/await', url: `${jsinfo}/async-await`, topics: on('fe', 'promises-async-await') },
        ],
      },
      {
        key: 'browser',
        title: 'The browser',
        lessons: [
          { key: 'dom-tree', title: 'DOM tree', url: `${jsinfo}/dom-nodes`, topics: [...on('fe', 'dom-manipulation'), ...on('fs', 'dom-events')] },
          { key: 'browser-events', title: 'Introduction to browser events', url: `${jsinfo}/introduction-browser-events`, topics: [...on('fe', 'events'), ...on('fs', 'dom-events')] },
          { key: 'fetch', title: 'Fetch', url: `${jsinfo}/fetch`, topics: [...on('fe', 'fetch-api'), ...on('fs', 'fetch-and-json')] },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'full-stack-open',
    title: 'Full Stack open',
    provider: 'University of Helsinki',
    arrangedBy: 'provider',
    url: `${fso}/`,
    description:
      'The University of Helsinki’s free course on modern web development with React, Node.js, Express and MongoDB. Each lesson is one part of the course.',
    objectives: [
      'Build single-page apps with React',
      'Write REST APIs with Node.js and Express backed by MongoDB',
      'Test the backend and the frontend',
      'Manage state, routing and types in larger React apps',
    ],
    careers: [career('fs'), career('fe'), career('be')],
    technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'TypeScript'],
    difficulty: 'intermediate',
    pricing: 'free',
    modules: [
      {
        key: 'core',
        title: 'Core parts',
        lessons: [
          { key: 'part-0', title: 'Part 0: Fundamentals of web apps', url: `${fso}/part0`, topics: on('fs', 'how-the-web-works') },
          { key: 'part-1', title: 'Part 1: Introduction to React', url: `${fso}/part1`, topics: [...on('fs', 'react-fundamentals'), ...on('fe', 'react-components')] },
          { key: 'part-2', title: 'Part 2: Communicating with the server', url: `${fso}/part2`, topics: on('fs', 'react-data-fetching') },
          { key: 'part-3', title: 'Part 3: Programming a server with Node.js and Express', url: `${fso}/part3`, topics: [...on('fs', 'express-server'), ...on('be', 'building-a-server')] },
          { key: 'part-4', title: 'Part 4: Testing Express servers, user administration', url: `${fso}/part4`, topics: [...on('fs', 'authentication', 'testing-across-stack'), ...on('be', 'backend-testing')] },
          { key: 'part-5', title: 'Part 5: Testing React apps', url: `${fso}/part5`, topics: on('fs', 'testing-across-stack') },
          { key: 'part-6', title: 'Part 6: Advanced state management', url: `${fso}/part6`, topics: on('fe', 'state-management') },
          { key: 'part-7', title: 'Part 7: React Router, custom hooks and styling', url: `${fso}/part7`, topics: on('fs', 'react-routing') },
        ],
      },
      {
        key: 'extensions',
        title: 'Selected later parts',
        lessons: [
          { key: 'part-9', title: 'Part 9: TypeScript', url: `${fso}/part9`, topics: on('fs', 'typescript') },
          { key: 'part-11', title: 'Part 11: CI/CD', url: `${fso}/part11`, topics: on('fs', 'ci-cd') },
          { key: 'part-12', title: 'Part 12: Containers', url: `${fso}/part12`, topics: on('fs', 'docker-deployment') },
          { key: 'part-13', title: 'Part 13: Using relational databases', url: `${fso}/part13`, topics: on('fs', 'sql-databases') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'python-official-tutorial',
    title: 'Python foundations: the official tutorial',
    provider: 'Python Software Foundation',
    arrangedBy: 'provider',
    url: `${py}/`,
    description: 'The chapters of the official Python tutorial, one lesson each, from your first expressions to classes and the standard library.',
    objectives: [
      'Use Python’s built-in types, control flow and functions',
      'Choose the right data structure for a problem',
      'Organise code into modules and handle errors',
      'Write simple classes and use the standard library',
    ],
    careers: [career('ai'), career('ds'), career('de'), career('be'), career('qa')],
    technologies: ['Python'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'first-steps',
        title: 'First steps',
        lessons: [
          { key: 'interpreter', title: 'Using the Python interpreter', url: `${py}/interpreter.html` },
          { key: 'introduction', title: 'An informal introduction to Python', url: `${py}/introduction.html`, topics: [...on('ai', 'python-basics'), ...on('ds', 'python-basics')] },
          { key: 'control-flow', title: 'More control flow tools', url: `${py}/controlflow.html`, topics: [...on('ai', 'python-basics'), ...on('be', 'programming-basics')] },
        ],
      },
      {
        key: 'working-with-data',
        title: 'Working with data',
        lessons: [
          { key: 'data-structures', title: 'Data structures', url: `${py}/datastructures.html`, topics: [...on('ai', 'python-data-structures'), ...on('ds', 'python-data-structures')] },
          { key: 'input-output', title: 'Input and output', url: `${py}/inputoutput.html`, topics: on('de', 'python-data-scripting') },
        ],
      },
      {
        key: 'structuring-programs',
        title: 'Structuring programs',
        lessons: [
          { key: 'modules', title: 'Modules', url: `${py}/modules.html`, topics: [...on('ai', 'python-oop-modules'), ...on('be', 'functions-modules')] },
          { key: 'errors', title: 'Errors and exceptions', url: `${py}/errors.html`, topics: on('be', 'error-handling') },
          { key: 'classes', title: 'Classes', url: `${py}/classes.html`, topics: [...on('ai', 'python-oop-modules'), ...on('be', 'oop-basics')] },
        ],
      },
      {
        key: 'standard-library',
        title: 'The standard library and environments',
        lessons: [
          { key: 'stdlib', title: 'Brief tour of the standard library', url: `${py}/stdlib.html` },
          { key: 'venv', title: 'Virtual environments and packages', url: `${py}/venv.html`, topics: on('ai', 'tools-git-notebooks') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'sql-with-postgresql',
    title: 'SQL with the PostgreSQL tutorial',
    provider: 'PostgreSQL',
    arrangedBy: 'provider',
    url: `${pg}/tutorial.html`,
    description: 'The official PostgreSQL tutorial, lesson by lesson: creating tables, querying, joins, aggregates, transactions and window functions.',
    objectives: [
      'Create tables and load data',
      'Query, filter, join and aggregate data with SQL',
      'Update and delete rows safely',
      'Use views, foreign keys, transactions and window functions',
    ],
    careers: [career('be'), career('ds'), career('de'), career('fs'), career('qa')],
    technologies: ['SQL', 'PostgreSQL'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'the-sql-language',
        title: 'The SQL language',
        lessons: [
          { key: 'concepts', title: 'Concepts', url: `${pg}/tutorial-concepts.html`, topics: on('be', 'sql-fundamentals') },
          { key: 'creating-a-table', title: 'Creating a new table', url: `${pg}/tutorial-table.html`, topics: on('be', 'sql-fundamentals') },
          { key: 'populating-a-table', title: 'Populating a table with rows', url: `${pg}/tutorial-populate.html`, topics: on('be', 'sql-fundamentals') },
          { key: 'querying-a-table', title: 'Querying a table', url: `${pg}/tutorial-select.html`, topics: [...on('be', 'sql-fundamentals'), ...on('ds', 'sql-fundamentals'), ...on('de', 'sql-fundamentals')] },
          { key: 'joins', title: 'Joins between tables', url: `${pg}/tutorial-join.html`, topics: [...on('ds', 'sql-fundamentals'), ...on('qa', 'sql-for-testers')] },
          { key: 'aggregate-functions', title: 'Aggregate functions', url: `${pg}/tutorial-agg.html`, topics: on('ds', 'sql-analytics') },
          { key: 'updates', title: 'Updates', url: `${pg}/tutorial-update.html`, topics: on('be', 'sql-fundamentals') },
          { key: 'deletions', title: 'Deletions', url: `${pg}/tutorial-delete.html`, topics: on('be', 'sql-fundamentals') },
        ],
      },
      {
        key: 'advanced-features',
        title: 'Advanced features',
        lessons: [
          { key: 'views', title: 'Views', url: `${pg}/tutorial-views.html` },
          { key: 'foreign-keys', title: 'Foreign keys', url: `${pg}/tutorial-fk.html`, topics: on('be', 'data-modelling') },
          { key: 'transactions', title: 'Transactions', url: `${pg}/tutorial-transactions.html`, topics: on('be', 'transactions') },
          { key: 'window-functions', title: 'Window functions', url: `${pg}/tutorial-window.html`, topics: [...on('ds', 'sql-analytics'), ...on('de', 'advanced-sql')] },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'git-essentials-pro-git',
    title: 'Git essentials with Pro Git',
    provider: 'Git',
    arrangedBy: 'cairn',
    url: `${git}`,
    description: 'The sections of the official Pro Git book that every developer needs, in order: repositories, commits, history, remotes and branching.',
    objectives: [
      'Explain what version control does and how Git stores history',
      'Record, inspect and undo changes',
      'Work with remote repositories',
      'Branch, merge and rebase with confidence',
    ],
    careers: [career('fe'), career('be'), career('fs'), career('ops'), career('game')],
    technologies: ['Git', 'GitHub'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'getting-started',
        title: 'Getting started',
        lessons: [
          { key: 'about-version-control', title: 'About version control', url: `${git}/Getting-Started-About-Version-Control` },
          { key: 'what-is-git', title: 'What is Git?', url: `${git}/Getting-Started-What-is-Git%3F` },
        ],
      },
      {
        key: 'basics',
        title: 'Git basics',
        lessons: [
          { key: 'getting-a-repository', title: 'Getting a Git repository', url: `${git}/Git-Basics-Getting-a-Git-Repository`, topics: on('fe', 'git-github') },
          { key: 'recording-changes', title: 'Recording changes to the repository', url: `${git}/Git-Basics-Recording-Changes-to-the-Repository`, topics: [...on('fe', 'git-github'), ...on('be', 'git-version-control')] },
          { key: 'viewing-history', title: 'Viewing the commit history', url: `${git}/Git-Basics-Viewing-the-Commit-History` },
          { key: 'undoing-things', title: 'Undoing things', url: `${git}/Git-Basics-Undoing-Things` },
          { key: 'working-with-remotes', title: 'Working with remotes', url: `${git}/Git-Basics-Working-with-Remotes`, topics: on('fe', 'git-github') },
        ],
      },
      {
        key: 'branching',
        title: 'Branching',
        lessons: [
          { key: 'branches-in-a-nutshell', title: 'Branches in a nutshell', url: `${git}/Git-Branching-Branches-in-a-Nutshell`, topics: on('ops', 'git-workflows') },
          { key: 'branching-and-merging', title: 'Basic branching and merging', url: `${git}/Git-Branching-Basic-Branching-and-Merging`, topics: on('ops', 'git-workflows') },
          { key: 'rebasing', title: 'Rebasing', url: `${git}/Git-Branching-Rebasing`, topics: on('ops', 'git-workflows') },
        ],
      },
      {
        key: 'collaboration',
        title: 'Collaborating',
        lessons: [
          { key: 'contributing-on-github', title: 'Contributing to a project on GitHub', url: `${git}/GitHub-Contributing-to-a-Project`, topics: on('fe', 'git-github') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'kubernetes-basics',
    title: 'Learn Kubernetes basics',
    provider: 'Kubernetes',
    arrangedBy: 'provider',
    url: `${k8s}/`,
    description: 'The official Kubernetes basics tutorial in its six modules, from creating a cluster to rolling updates.',
    objectives: [
      'Create a cluster and deploy an application to it',
      'Inspect Pods and Nodes and troubleshoot with kubectl',
      'Expose an app with a Service',
      'Scale an app and perform a rolling update',
    ],
    careers: [career('ops'), career('cloud')],
    technologies: ['Kubernetes', 'kubectl'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'tutorial',
        title: 'The six modules',
        lessons: [
          { key: 'create-cluster', title: 'Create a cluster', url: `${k8s}/create-cluster/cluster-intro/`, topics: on('ops', 'kubernetes-fundamentals') },
          { key: 'deploy-app', title: 'Deploy an app', url: `${k8s}/deploy-app/deploy-intro/`, topics: on('ops', 'kubernetes-fundamentals') },
          { key: 'explore', title: 'Explore your app', url: `${k8s}/explore/explore-intro/`, topics: on('ops', 'kubernetes-operations') },
          { key: 'expose', title: 'Expose your app publicly', url: `${k8s}/expose/expose-intro/`, topics: on('ops', 'kubernetes-fundamentals') },
          { key: 'scale', title: 'Scale your app', url: `${k8s}/scale/scale-intro/`, topics: [...on('ops', 'kubernetes-operations'), ...on('cloud', 'container-services')] },
          { key: 'update', title: 'Update your app', url: `${k8s}/update/update-intro/`, topics: on('ops', 'deployment-strategies') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'google-machine-learning-crash-course',
    title: 'Machine Learning Crash Course',
    provider: 'Google for Developers',
    arrangedBy: 'provider',
    url: `${mlcc}`,
    description: 'Google’s free introduction to machine learning, with one lesson per module: from regression to neural networks, embeddings and responsible ML.',
    objectives: [
      'Train and evaluate linear and logistic regression models',
      'Prepare numerical and categorical data for models',
      'Recognise overfitting and choose evaluation metrics',
      'Explain how neural networks, embeddings and language models work',
    ],
    careers: [career('ai'), career('ds')],
    technologies: ['Machine learning', 'Python', 'Keras'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'ml-models',
        title: 'ML models',
        lessons: [
          { key: 'linear-regression', title: 'Linear regression', url: `${mlcc}/linear-regression`, topics: [...on('ai', 'regression'), ...on('ds', 'regression-analysis')] },
          { key: 'logistic-regression', title: 'Logistic regression', url: `${mlcc}/logistic-regression`, topics: on('ai', 'classification') },
          { key: 'classification', title: 'Classification', url: `${mlcc}/classification`, topics: [...on('ai', 'classification', 'model-evaluation'), ...on('ds', 'model-evaluation')] },
        ],
      },
      {
        key: 'data',
        title: 'Data',
        lessons: [
          { key: 'numerical-data', title: 'Working with numerical data', url: `${mlcc}/numerical-data`, topics: on('ai', 'feature-engineering') },
          { key: 'categorical-data', title: 'Working with categorical data', url: `${mlcc}/categorical-data`, topics: on('ai', 'feature-engineering') },
          { key: 'overfitting', title: 'Datasets, generalization and overfitting', url: `${mlcc}/overfitting`, topics: [...on('ai', 'model-evaluation'), ...on('ds', 'model-evaluation')] },
        ],
      },
      {
        key: 'advanced-models',
        title: 'Advanced models',
        lessons: [
          { key: 'neural-networks', title: 'Neural networks', url: `${mlcc}/neural-networks`, topics: on('ai', 'neural-networks') },
          { key: 'embeddings', title: 'Embeddings', url: `${mlcc}/embeddings`, topics: on('ai', 'embeddings-rag') },
          { key: 'llm', title: 'Introduction to large language models', url: `${mlcc}/llm`, topics: on('ai', 'llm-fundamentals') },
        ],
      },
      {
        key: 'real-world-ml',
        title: 'Real-world ML',
        lessons: [
          { key: 'production-ml-systems', title: 'Production ML systems', url: `${mlcc}/production-ml-systems`, topics: on('ai', 'mlops') },
          { key: 'fairness', title: 'Fairness', url: `${mlcc}/fairness`, topics: [...on('ai', 'responsible-ai'), ...on('ds', 'data-ethics')] },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'playwright-test-automation',
    title: 'Test automation with Playwright',
    provider: 'Playwright',
    arrangedBy: 'cairn',
    url: `${pw}/intro`,
    description: 'A study order through the Playwright documentation for testers moving into automation: writing, running and debugging tests, then structuring suites and running them in CI.',
    objectives: [
      'Install Playwright and write your first end-to-end tests',
      'Use resilient locators and web-first assertions',
      'Debug failures with the trace viewer',
      'Organise tests with page objects and run them in CI',
      'Test HTTP APIs directly',
    ],
    careers: [career('qa'), career('fe')],
    technologies: ['Playwright', 'TypeScript'],
    difficulty: 'intermediate',
    pricing: 'free',
    modules: [
      {
        key: 'first-tests',
        title: 'First tests',
        lessons: [
          { key: 'installation', title: 'Installation', url: `${pw}/intro`, topics: on('qa', 'ui-automation') },
          { key: 'writing-tests', title: 'Writing tests', url: `${pw}/writing-tests`, topics: on('qa', 'ui-automation') },
          { key: 'codegen', title: 'Generating tests', url: `${pw}/codegen-intro` },
          { key: 'running-tests', title: 'Running and debugging tests', url: `${pw}/running-tests` },
          { key: 'trace-viewer', title: 'Trace viewer', url: `${pw}/trace-viewer-intro`, topics: on('qa', 'test-data-flakiness') },
        ],
      },
      {
        key: 'robust-suites',
        title: 'Robust suites',
        lessons: [
          { key: 'locators', title: 'Locators', url: `${pw}/locators`, topics: on('qa', 'ui-automation') },
          { key: 'assertions', title: 'Assertions', url: `${pw}/test-assertions`, topics: on('qa', 'ui-automation') },
          { key: 'page-object-models', title: 'Page object models', url: `${pw}/pom`, topics: on('qa', 'test-architecture') },
          { key: 'api-testing', title: 'API testing', url: `${pw}/api-testing`, topics: on('qa', 'api-automation') },
          { key: 'ci', title: 'Setting up CI', url: `${pw}/ci-intro`, topics: on('qa', 'ci-integration') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'web-security-essentials',
    title: 'Web security essentials',
    provider: 'PortSwigger',
    arrangedBy: 'cairn',
    url: `${psa}`,
    description: 'A study order through the most important topics of PortSwigger’s free Web Security Academy, each with hands-on labs.',
    objectives: [
      'Explain and exploit common server-side vulnerabilities in a lab',
      'Recognise client-side vulnerabilities such as XSS and CSRF',
      'Describe how to prevent each vulnerability in code',
    ],
    careers: [career('sec'), career('be'), career('qa')],
    technologies: ['Web security', 'Burp Suite'],
    difficulty: 'intermediate',
    pricing: 'free',
    modules: [
      {
        key: 'server-side',
        title: 'Server-side vulnerabilities',
        lessons: [
          { key: 'sql-injection', title: 'SQL injection', url: `${psa}/sql-injection`, topics: [...on('sec', 'web-app-security'), ...on('be', 'web-security')] },
          { key: 'authentication', title: 'Authentication vulnerabilities', url: `${psa}/authentication`, topics: [...on('sec', 'web-app-security'), ...on('be', 'authentication')] },
          { key: 'access-control', title: 'Access control vulnerabilities', url: `${psa}/access-control`, topics: [...on('sec', 'web-app-security'), ...on('be', 'authorization')] },
          { key: 'ssrf', title: 'Server-side request forgery (SSRF)', url: `${psa}/ssrf`, topics: on('sec', 'web-app-security') },
        ],
      },
      {
        key: 'client-side',
        title: 'Client-side vulnerabilities',
        lessons: [
          { key: 'xss', title: 'Cross-site scripting (XSS)', url: `${psa}/cross-site-scripting`, topics: [...on('sec', 'web-app-security'), ...on('fs', 'web-security')] },
          { key: 'csrf', title: 'Cross-site request forgery (CSRF)', url: `${psa}/csrf`, topics: [...on('sec', 'web-app-security'), ...on('fs', 'web-security')] },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'godot-your-first-2d-game',
    title: 'Your first 2D game in Godot',
    provider: 'Godot Engine',
    arrangedBy: 'provider',
    url: `${godot}/index.html`,
    description: 'The official Godot tutorial for building a complete small game, one lesson per step: player, enemies, the main scene and a HUD.',
    objectives: [
      'Set up a Godot project and organise scenes',
      'Script player movement and input',
      'Spawn enemies and handle collisions',
      'Add a heads-up display and finish a playable game',
    ],
    careers: [career('game')],
    technologies: ['Godot', 'GDScript'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'tutorial',
        title: 'Building the game',
        lessons: [
          { key: 'project-setup', title: 'Setting up the project', url: `${godot}/01.project_setup.html`, topics: on('game', 'editor-scenes') },
          { key: 'player-scene', title: 'Creating the player scene', url: `${godot}/02.player_scene.html`, topics: on('game', 'sprites-2d') },
          { key: 'coding-the-player', title: 'Coding the player', url: `${godot}/03.coding_the_player.html`, topics: on('game', 'game-loop-input', 'components-scripting') },
          { key: 'creating-the-enemy', title: 'Creating the enemy', url: `${godot}/04.creating_the_enemy.html`, topics: on('game', 'physics-collisions') },
          { key: 'main-game-scene', title: 'The main game scene', url: `${godot}/05.the_main_game_scene.html`, topics: on('game', 'editor-scenes') },
          { key: 'heads-up-display', title: 'Heads up display', url: `${godot}/06.heads_up_display.html`, topics: on('game', 'game-ui-audio') },
          { key: 'finishing-up', title: 'Finishing up', url: `${godot}/07.finishing-up.html`, topics: on('game', 'project-arcade-game') },
        ],
      },
    ],
  }),

  defineCourse({
    slug: 'android-basics-with-compose',
    title: 'Android Basics with Compose',
    provider: 'Android Developers',
    arrangedBy: 'provider',
    url: `${compose}/course`,
    description: 'Google’s free course for building Android apps with Kotlin and Jetpack Compose, one lesson per unit.',
    objectives: [
      'Write Kotlin and build your first Compose layouts',
      'Add interactivity, state and navigation',
      'Load data from the internet and store it locally',
    ],
    careers: [career('mob')],
    technologies: ['Kotlin', 'Jetpack Compose', 'Android'],
    difficulty: 'beginner',
    pricing: 'free',
    modules: [
      {
        key: 'units',
        title: 'Units',
        lessons: [
          { key: 'unit-1', title: 'Unit 1: Your first Android app', url: `${compose}/unit-1`, topics: on('mob', 'dev-environment', 'programming-basics') },
          { key: 'unit-2', title: 'Unit 2: Building app UI', url: `${compose}/unit-2`, topics: on('mob', 'layouts-ui', 'state-management') },
          { key: 'unit-3', title: 'Unit 3: Display lists and use Material Design', url: `${compose}/unit-3`, topics: on('mob', 'lists', 'platform-guidelines') },
          { key: 'unit-4', title: 'Unit 4: Navigation and app architecture', url: `${compose}/unit-4`, topics: on('mob', 'navigation', 'architecture-patterns') },
          { key: 'unit-5', title: 'Unit 5: Connect to the internet', url: `${compose}/unit-5`, topics: on('mob', 'networking', 'concurrency') },
          { key: 'unit-6', title: 'Unit 6: Data persistence', url: `${compose}/unit-6`, topics: on('mob', 'local-storage') },
          { key: 'unit-7', title: 'Unit 7: WorkManager', url: `${compose}/unit-7`, topics: on('mob', 'offline-sync') },
        ],
      },
    ],
  }),
]

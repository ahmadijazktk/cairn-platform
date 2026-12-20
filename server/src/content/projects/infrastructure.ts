import { defineProject, milestone, stages, topics } from './helpers.js'

export const securityHomeLab = defineProject({
  slug: 'security-home-lab',
  title: 'Security monitoring home lab',
  summary: 'Build an isolated virtual lab, collect logs centrally and detect a simulated attack you run against it.',
  overview:
    'Using free tools on your own machine, you will set up a small network of virtual machines, forward their logs to a central system (for example Wazuh or Splunk Free), run safe simulated attack activity against your own lab and write detections that catch it. Everything stays inside the lab you own.',
  problem: 'Defenders learn by seeing what attacks look like in logs. A lab gives you a safe, legal place to practise detection.',
  career: 'sec',
  difficulty: 'beginner',
  hours: 25,
  skills: ['Virtualisation', 'Linux and Windows administration', 'Log collection', 'Detection engineering', 'Documentation'],
  technologies: ['VirtualBox or VMware', 'Linux', 'Windows (evaluation)', 'Wazuh or Splunk Free', 'Sysmon'],
  objectives: [
    'Build an isolated lab network',
    'Collect and search logs from several hosts in one place',
    'Recognise authentication and process events that indicate attacks',
    'Document a lab so someone else could rebuild it',
  ],
  features: [
    'At least three VMs: a log server, a Linux host and a Windows host',
    'Host-only or internal network isolated from your home network',
    'Logs from every host searchable in one place',
    'Three detections, such as repeated failed logins, a new local admin account and a suspicious PowerShell command',
    'A write-up of each simulated activity and the alert it produced',
  ],
  technicalRequirements: [
    'Only attack systems you own inside the lab; document the network isolation',
    'Sysmon or auditd configured for process creation events',
    'Each detection has a description, the query or rule, and a tested example',
  ],
  stack: ['VirtualBox: free virtualisation', 'Wazuh or Splunk Free: log collection and search', 'Sysmon: detailed Windows event logging'],
  deliverables: ['Lab diagram', 'Build guide (README)', 'Detection rules and screenshots of them firing', 'Lessons learned'],
  acceptanceCriteria: [
    'The diagram shows how the lab is isolated',
    'Each detection fires on the simulated activity and not on normal use you tested',
    'The build guide lists versions and steps in order',
  ],
  prerequisites: ['Networking fundamentals', 'Basic Linux and Windows administration'],
  stages: stages('sec', 'defensive-security', 'security-projects'),
  topics: topics('sec', 'logging', 'siem', 'endpoint-security', 'project-home-lab'),
  resources: ['splunk-free-training', 'mitre-attack', 'sigma-rules', 'tryhackme'],
  milestones: [
    milestone('build-lab', 'Build the lab', 'Isolated network and hosts.', [
      'Draw the network first, then create it.',
      'Take snapshots of clean VMs so you can reset after each exercise.',
    ], [
      ['diagram', 'Lab network diagram'],
      ['vms', 'Create and isolate the VMs'],
    ]),
    milestone('logging', 'Centralise logs', 'Get every host reporting.', [
      'Install agents or forwarders and confirm events arrive from each host.',
      'Enable process-creation logging.',
    ], [
      ['forwarders', 'Forward logs from every host'],
      ['process-logging', 'Process creation logging'],
    ]),
    milestone('detect', 'Simulate and detect', 'Generate activity and catch it.', [
      'Map each simulated activity to a MITRE ATT&CK technique.',
      'Write the detection, run the activity, and record what fired.',
    ], [
      ['simulations', 'Run three simulated activities'],
      ['detections', 'Write and test three detections'],
      ['write-up', 'Write-up and lessons learned'],
    ]),
  ],
})

export const webVulnAssessment = defineProject({
  slug: 'web-app-vulnerability-assessment',
  title: 'Web application vulnerability assessment',
  summary: 'Assess a deliberately vulnerable web app, verify findings and write a professional report with remediation advice.',
  overview:
    'Run an authorised assessment of an intentionally vulnerable application you host yourself (such as OWASP Juice Shop). Follow a methodology, find and confirm vulnerabilities, rate them, and write a report that a development team could act on.',
  problem: 'Organisations need someone to find weaknesses before attackers do, and to explain them clearly enough that developers can fix them.',
  career: 'sec',
  difficulty: 'intermediate',
  hours: 30,
  skills: ['Web application security testing', 'OWASP Top 10', 'Risk rating', 'Report writing', 'Ethics and scope'],
  technologies: ['OWASP Juice Shop', 'Burp Suite Community', 'Docker', 'Browser DevTools'],
  objectives: [
    'Work within a defined scope and rules of engagement',
    'Find and confirm vulnerabilities from several OWASP Top 10 categories',
    'Rate severity consistently',
    'Recommend fixes developers can implement',
  ],
  features: [
    'Rules of engagement and scope document',
    'At least six confirmed findings across at least four categories',
    'Each finding: description, steps to reproduce, impact, severity and remediation',
    'Executive summary for non-technical readers',
  ],
  technicalRequirements: [
    'Test only the application you run locally',
    'Severity follows one stated method (for example CVSS or a simple likelihood × impact matrix)',
    'Remediation references OWASP cheat sheets or equivalent guidance',
  ],
  stack: ['OWASP Juice Shop in Docker: a legal target', 'Burp Suite Community: intercepting proxy', 'OWASP WSTG: methodology'],
  deliverables: ['Assessment report (PDF)', 'Scope document', 'Evidence screenshots'],
  acceptanceCriteria: [
    'Every finding can be reproduced from its steps',
    'The executive summary fits on one page and states overall risk',
    'Each remediation addresses the root cause, not just the symptom',
  ],
  prerequisites: ['Web application security fundamentals', 'HTTP basics'],
  stages: stages('sec', 'offensive-appsec', 'security-projects'),
  topics: topics('sec', 'ethics-law', 'web-app-security', 'vulnerability-management', 'project-vulnerability-assessment'),
  resources: ['owasp-wstg', 'owasp-top-ten', 'portswigger-web-security-academy', 'owasp-cheat-sheets'],
  milestones: [
    milestone('scope', 'Scope and setup', 'Define what you will test and how.', [
      'Write the scope, out-of-scope items and testing window.',
      'Run the target in Docker and configure your proxy.',
    ], [
      ['rules', 'Rules of engagement'],
      ['setup', 'Target and proxy setup'],
    ]),
    milestone('test', 'Test', 'Methodical discovery and confirmation.', [
      'Map the application first: pages, inputs, roles and API calls.',
      'Work through categories systematically and record evidence as you go.',
    ], [
      ['mapping', 'Map the application'],
      ['findings', 'Confirm at least six findings'],
    ]),
    milestone('report', 'Report', 'Rate and explain.', [
      'Rate each finding with your chosen method.',
      'Write remediation for developers and a summary for managers.',
    ], [
      ['rating', 'Severity ratings'],
      ['report', 'Full report with executive summary'],
    ]),
  ],
})

export const staticSiteAws = defineProject({
  slug: 'cloud-static-site-cdn',
  title: 'Static website on cloud storage with a CDN',
  summary: 'Host a static site on object storage behind a CDN with HTTPS, a custom domain and least-privilege access, all defined as code.',
  overview:
    'Deploy a static website (your own or a template) to cloud object storage, serve it through a CDN with HTTPS, and define every resource with Terraform. Access is locked down so the bucket is private and only the CDN can read it. Add a visitor counter with a serverless function and database if you want to extend it.',
  problem: 'Static hosting is the cheapest, most reliable way to publish a site, but misconfigured buckets are a common cause of data leaks.',
  career: 'cloud',
  difficulty: 'beginner',
  hours: 18,
  skills: ['Object storage', 'CDN and HTTPS', 'IAM least privilege', 'Infrastructure as code', 'Cost awareness'],
  technologies: ['AWS (S3, CloudFront, ACM) or equivalent', 'Terraform', 'GitHub Actions'],
  objectives: [
    'Serve a site through a CDN with HTTPS',
    'Keep storage private and grant only the access needed',
    'Describe infrastructure as code and apply it repeatably',
    'Deploy content automatically on push',
  ],
  features: [
    'Private bucket; content served only through the CDN',
    'HTTPS with a valid certificate (custom domain optional)',
    'Terraform for every resource',
    'CI workflow that uploads content and invalidates the cache',
  ],
  technicalRequirements: [
    'Bucket blocks public access; CDN uses origin access control',
    'CI credentials use short-lived tokens (OIDC) or a minimal IAM role',
    'A budget alert is configured',
    'terraform destroy removes everything cleanly',
  ],
  stack: ['S3 + CloudFront: storage and CDN', 'Terraform: infrastructure as code', 'GitHub Actions: deploys'],
  deliverables: ['Repository with Terraform and the workflow', 'Architecture diagram', 'Live HTTPS URL'],
  acceptanceCriteria: [
    'Requesting a file directly from the bucket URL is denied',
    'A push to main updates the live site within a few minutes',
    'terraform plan on an unchanged stack shows no changes',
  ],
  prerequisites: ['Cloud fundamentals', 'IAM basics'],
  stages: stages('cloud', 'cloud-core', 'cloud-projects'),
  topics: topics('cloud', 'storage', 'iam', 'terraform', 'cost-management', 'project-static-site'),
  resources: ['aws-s3-user-guide', 'aws-iam-user-guide', 'terraform-tutorials', 'cloud-resume-challenge', 'github-actions-docs'],
  milestones: [
    milestone('manual', 'Understand it by hand', 'Create it once in the console to see the pieces.', [
      'Create a private bucket and a CDN distribution; confirm the site loads over HTTPS.',
      'Write down each resource and setting you needed.',
    ], [
      ['console-build', 'Build it in the console'],
      ['budget', 'Set a budget alert'],
    ]),
    milestone('code', 'Rebuild with Terraform', 'Same infrastructure, as code.', [
      'Delete the manual build and recreate it with Terraform.',
      'Store state safely and never commit secrets.',
    ], [
      ['terraform', 'Terraform for all resources'],
      ['least-privilege', 'Least-privilege access review'],
    ]),
    milestone('automate', 'Automate deploys', 'Ship on every push.', [
      'Use OIDC so CI does not need long-lived keys.',
    ], [
      ['ci-deploy', 'CI deploy with cache invalidation'],
      ['diagram', 'Architecture diagram and README'],
    ]),
  ],
})

export const threeTierCloud = defineProject({
  slug: 'highly-available-three-tier-app',
  title: 'Highly available three-tier application',
  summary: 'Deploy a web app across availability zones with a load balancer, auto scaling, a managed database and monitoring.',
  overview:
    'Take a simple web application (your own or a sample) and deploy it in a production-shaped architecture: a VPC with public and private subnets across two availability zones, a load balancer, instances or containers that scale, a managed database in private subnets, and monitoring with alarms. Then prove it survives an instance failure.',
  problem: 'Real services must stay up when individual machines fail, and must not expose databases to the internet.',
  career: 'cloud',
  difficulty: 'intermediate',
  hours: 35,
  skills: ['Network design', 'High availability', 'Auto scaling', 'Managed databases', 'Monitoring and alarms'],
  technologies: ['AWS (VPC, ALB, EC2 or ECS, RDS, CloudWatch) or equivalent', 'Terraform'],
  objectives: [
    'Design a VPC with public and private subnets',
    'Spread the application across availability zones behind a load balancer',
    'Keep the database private and backed up',
    'Monitor health and alert on problems',
  ],
  features: [
    'VPC across two availability zones',
    'Load balancer with health checks',
    'Auto scaling group or service with at least two instances/tasks',
    'Managed database in private subnets with automated backups',
    'Dashboard and alarms for errors, latency and CPU',
  ],
  technicalRequirements: [
    'Security groups allow only the traffic each tier needs',
    'Database credentials stored in a secrets manager',
    'All infrastructure in Terraform',
    'Estimated monthly cost documented, and resources torn down after testing',
  ],
  stack: ['VPC + ALB + EC2/ECS: compute and networking', 'RDS: managed database', 'CloudWatch: monitoring', 'Terraform: infrastructure as code'],
  deliverables: ['Terraform repository', 'Architecture diagram', 'Failure test write-up with screenshots', 'Cost estimate'],
  acceptanceCriteria: [
    'Terminating one instance does not make the site unavailable',
    'The database has no public endpoint',
    'An alarm fires when you force errors',
  ],
  prerequisites: ['Static site project or equivalent cloud basics', 'Networking basics'],
  stages: stages('cloud', 'architecture', 'cloud-projects'),
  topics: topics('cloud', 'cloud-networking', 'high-availability', 'managed-databases', 'monitoring', 'project-three-tier'),
  resources: ['aws-vpc-user-guide', 'aws-rds-user-guide', 'aws-cloudwatch', 'aws-well-architected', 'terraform-tutorials'],
  milestones: [
    milestone('network', 'Network', 'Design and build the VPC.', [
      'Plan CIDR ranges and which tier lives in which subnet.',
    ], [
      ['vpc-design', 'VPC design and diagram'],
      ['vpc-build', 'Build the VPC with Terraform'],
    ]),
    milestone('tiers', 'Application and data tiers', 'Load balancer, compute and database.', [
      'Allow traffic only from the tier directly in front of each one.',
    ], [
      ['alb-compute', 'Load balancer and scaling compute'],
      ['database', 'Private managed database with backups'],
    ]),
    milestone('operate', 'Monitor and test failure', 'Prove resilience.', [
      'Create alarms first, then cause the failures that should trigger them.',
    ], [
      ['monitoring', 'Dashboard and alarms'],
      ['failure-test', 'Instance failure test'],
      ['cost', 'Cost estimate and teardown'],
    ]),
  ],
})

export const cicdPipeline = defineProject({
  slug: 'ci-cd-pipeline-containers',
  title: 'CI/CD pipeline for a containerised app',
  summary: 'Automate testing, building, scanning and deploying a small app with containers and a pipeline defined as code.',
  overview:
    'Take a small web application with tests and build a complete delivery pipeline: lint and test on every pull request, build and scan a container image, publish it to a registry with a version tag, and deploy to a staging environment automatically and to production with an approval.',
  problem: 'Manual releases are slow and error-prone. A pipeline makes every change tested and deployable in the same way.',
  career: 'ops',
  difficulty: 'beginner',
  hours: 22,
  skills: ['CI concepts', 'Pipelines as code', 'Docker', 'Image security', 'Deployment strategies'],
  technologies: ['GitHub Actions or GitLab CI', 'Docker', 'A container registry', 'Trivy'],
  objectives: [
    'Run checks automatically on every change',
    'Build small, secure, versioned container images',
    'Promote the same artifact through environments',
    'Gate production deploys',
  ],
  features: [
    'Pull request workflow: lint, unit tests, build',
    'Main branch workflow: build image, scan, push with commit SHA tag',
    'Automatic deploy to staging; manual approval for production',
    'Rollback by redeploying a previous tag',
  ],
  technicalRequirements: [
    'Multi-stage Dockerfile; final image runs as a non-root user',
    'Pipeline fails on critical vulnerabilities',
    'Secrets stored in the CI secret store, never in the repository',
    'Dependency caching to keep runs fast',
  ],
  stack: ['GitHub Actions: pipelines as code', 'Docker: packaging', 'Trivy: vulnerability scanning', 'GHCR or Docker Hub: registry'],
  deliverables: ['Repository with workflows and Dockerfile', 'Diagram of the pipeline', 'README on how to release and roll back'],
  acceptanceCriteria: [
    'A pull request with a failing test cannot be merged',
    'The production deploy waits for approval',
    'Rolling back to the previous tag takes one action',
  ],
  prerequisites: ['Git workflows', 'Basic Docker'],
  stages: stages('ops', 'continuous-delivery', 'devops-projects'),
  topics: topics('ops', 'ci-concepts', 'pipelines-as-code', 'artifacts', 'deployment-strategies', 'project-pipeline'),
  resources: ['github-actions-docs', 'docker-build-best-practices', 'trivy', 'fowler-continuous-integration', 'github-packages-docs'],
  milestones: [
    milestone('ci', 'Continuous integration', 'Checks on every pull request.', [
      'Start with a workflow that only runs tests, then add lint and build.',
    ], [
      ['pr-workflow', 'Pull request workflow'],
      ['branch-protection', 'Branch protection requiring checks'],
    ]),
    milestone('artifact', 'Build the artifact', 'A small, scanned, versioned image.', [
      'Use a multi-stage build and a minimal base image.',
    ], [
      ['dockerfile', 'Multi-stage, non-root Dockerfile'],
      ['scan-push', 'Scan and push with version tags'],
    ]),
    milestone('cd', 'Continuous delivery', 'Staging and production.', [
      'Deploy the exact image that passed checks; never rebuild for production.',
    ], [
      ['staging', 'Automatic staging deploy'],
      ['production', 'Approved production deploy and rollback'],
    ]),
  ],
})

export const kubernetesDeployment = defineProject({
  slug: 'kubernetes-app-with-observability',
  title: 'Kubernetes deployment with observability',
  summary: 'Deploy a multi-service app to Kubernetes with Helm, health checks, autoscaling, metrics, dashboards and alerts.',
  overview:
    'Run a small application made of at least two services and a database on a Kubernetes cluster (a local kind or minikube cluster is fine). Package it with Helm, add probes, resource limits and autoscaling, then install Prometheus and Grafana to observe it and create alerts. Finish by running an incident drill.',
  problem: 'Teams run many services on shared clusters; without health checks, limits and observability, failures are slow to notice and fix.',
  career: 'ops',
  difficulty: 'intermediate',
  hours: 40,
  skills: ['Kubernetes', 'Helm', 'Monitoring', 'Alerting', 'Incident response'],
  technologies: ['Kubernetes (kind or minikube)', 'Helm', 'Prometheus', 'Grafana', 'Docker'],
  objectives: [
    'Deploy and configure workloads with Deployments, Services and ConfigMaps',
    'Package an application with Helm values per environment',
    'Collect metrics and build useful dashboards',
    'Alert on symptoms and respond to an incident',
  ],
  features: [
    'Two or more services and a database running in the cluster',
    'Helm chart with values for dev and prod',
    'Readiness and liveness probes, resource requests and limits',
    'Horizontal pod autoscaler on one service',
    'Grafana dashboard for request rate, errors and latency',
    'At least two alerts and a runbook for each',
  ],
  technicalRequirements: [
    'Secrets not stored in plain text in the chart',
    'Pods run as non-root',
    'The whole setup can be recreated from the repository with documented commands',
  ],
  stack: ['kind or minikube: a free local cluster', 'Helm: packaging', 'kube-prometheus-stack: metrics, dashboards and alerts'],
  deliverables: ['Repository with manifests or charts', 'Dashboard screenshots', 'Runbooks', 'Incident drill write-up'],
  acceptanceCriteria: [
    'Killing a pod does not cause failed requests (thanks to readiness and multiple replicas)',
    'Load increases the replica count automatically',
    'An alert fires during the drill and the runbook leads to the fix',
  ],
  prerequisites: ['Docker', 'Kubernetes fundamentals'],
  stages: stages('ops', 'containers-orchestration', 'reliability', 'devops-projects'),
  topics: topics('ops', 'kubernetes-fundamentals', 'helm', 'metrics-monitoring', 'incident-management', 'project-kubernetes'),
  resources: ['kubernetes-basics', 'helm-quickstart', 'prometheus-overview', 'grafana-tutorials', 'google-sre-workbook'],
  milestones: [
    milestone('deploy', 'Deploy to the cluster', 'Workloads running with health checks.', [
      'Write plain manifests first; convert to Helm once they work.',
    ], [
      ['cluster', 'Local cluster and images'],
      ['manifests', 'Deployments, services and probes'],
      ['helm', 'Helm chart with environment values'],
    ]),
    milestone('scale', 'Limits and scaling', 'Resource management.', [
      'Set requests from observed usage, not guesses.',
    ], [
      ['limits', 'Requests and limits'],
      ['hpa', 'Autoscaling under load'],
    ]),
    milestone('observe', 'Observe and respond', 'Metrics, alerts and a drill.', [
      'Alert on user-facing symptoms (errors, latency) before causes.',
    ], [
      ['monitoring-stack', 'Install monitoring and build a dashboard'],
      ['alerts-runbooks', 'Alerts with runbooks'],
      ['drill', 'Incident drill and write-up'],
    ]),
  ],
})

export const testPlanProject = defineProject({
  slug: 'test-plan-and-bug-reports',
  title: 'Test plan and bug reports for a real web app',
  summary: 'Plan and run manual testing of a public demo application and write test cases and bug reports to professional standards.',
  overview:
    'Choose a public demo web app made for testing practice (for example a demo shop). Write a risk-based test plan, design test cases with boundary values and equivalence partitions, run them, explore beyond the script and report bugs clearly.',
  problem: 'Teams rely on testers to find what breaks before users do, and to describe it so it can be fixed quickly.',
  career: 'qa',
  difficulty: 'beginner',
  hours: 16,
  skills: ['Test planning', 'Test design techniques', 'Exploratory testing', 'Bug reporting'],
  technologies: ['A spreadsheet or test management tool', 'Browser DevTools', 'Issue tracker (GitHub Issues)'],
  objectives: [
    'Decide what to test based on risk',
    'Design test cases with boundary value analysis and equivalence partitioning',
    'Run exploratory sessions with charters',
    'Write reproducible, well-prioritised bug reports',
  ],
  features: [
    'Test plan: scope, risks, approach, environments and exit criteria',
    'At least 30 test cases across three features',
    'Two exploratory session notes with charters',
    'At least five bug reports (or improvement reports if bugs are scarce)',
    'A short test summary report',
  ],
  technicalRequirements: [
    'Each test case has preconditions, steps, data and expected results',
    'Each bug report has steps, expected and actual results, environment and evidence',
  ],
  stack: ['Spreadsheet or TestRail-style tool: test cases', 'GitHub Issues: bug tracking', 'DevTools: evidence from console and network'],
  deliverables: ['Test plan', 'Test cases with results', 'Bug reports', 'Test summary report'],
  acceptanceCriteria: [
    'Another person can run any test case without asking questions',
    'Every bug reproduces from its steps',
    'The summary states what was not tested and why',
  ],
  prerequisites: ['Testing foundations', 'Test design techniques'],
  stages: stages('qa', 'testing-foundations', 'qa-projects'),
  topics: topics('qa', 'test-design', 'test-documentation', 'bug-reporting', 'exploratory-testing', 'project-test-plan'),
  resources: ['istqb-foundation-level', 'ministry-of-testing', 'mozilla-bug-writing-guidelines', 'chrome-devtools-docs'],
  milestones: [
    milestone('plan', 'Plan', 'Decide what matters most.', [
      'List features and rank them by risk (likelihood × impact).',
    ], [
      ['risk-analysis', 'Risk analysis'],
      ['test-plan', 'Test plan document'],
    ]),
    milestone('design-run', 'Design and run', 'Test cases and exploration.', [
      'Apply boundary values and partitions to every input you test.',
    ], [
      ['test-cases', 'Design 30+ test cases'],
      ['execution', 'Run test cases and record results'],
      ['exploratory', 'Two exploratory sessions'],
    ]),
    milestone('report', 'Report', 'Bugs and summary.', [
      'Write one bug per report, with the smallest steps that reproduce it.',
    ], [
      ['bug-reports', 'Bug reports'],
      ['summary', 'Test summary report'],
    ]),
  ],
})

export const uiAutomationSuite = defineProject({
  slug: 'ui-and-api-automation-suite',
  title: 'UI and API automation suite',
  summary: 'Automate key flows of a demo web app with Playwright, add API tests, and run everything in CI with reports.',
  overview:
    'Build a maintainable automated test suite for a public demo application: end-to-end UI tests using page objects, API tests for the backing service, test data handling and a CI pipeline that runs on every push and publishes a report.',
  problem: 'Manual regression testing does not scale. A reliable automated suite catches regressions on every change.',
  career: 'qa',
  difficulty: 'intermediate',
  hours: 30,
  skills: ['UI automation', 'API automation', 'Test architecture', 'Flakiness control', 'CI integration'],
  technologies: ['Playwright', 'TypeScript or JavaScript', 'GitHub Actions'],
  objectives: [
    'Structure tests with page objects or fixtures',
    'Write stable locators and avoid fixed waits',
    'Test APIs directly for speed and coverage',
    'Run tests in CI with reports and traces',
  ],
  features: [
    'At least 10 UI tests covering sign-in, search and checkout-style flows',
    'At least 8 API tests including negative cases',
    'Shared fixtures for test data and authentication',
    'HTML report and traces for failures published from CI',
  ],
  technicalRequirements: [
    'No hard-coded sleeps',
    'Tests independent of each other and runnable in parallel',
    'Credentials from environment variables',
    'The suite runs green three times in a row in CI',
  ],
  stack: ['Playwright: UI and API testing in one tool', 'GitHub Actions: CI with artifacts'],
  deliverables: ['Repository with the suite and README', 'CI workflow with published reports', 'A note on how you handled flakiness'],
  acceptanceCriteria: [
    'The suite passes from a clean checkout with one command',
    'Breaking a selector in the app makes exactly the related tests fail with clear messages',
    'Failed runs include a trace you can open',
  ],
  prerequisites: ['Programming basics', 'Testing foundations'],
  stages: stages('qa', 'test-automation', 'qa-projects'),
  topics: topics('qa', 'ui-automation', 'api-automation', 'test-architecture', 'test-data-flakiness', 'project-ui-suite'),
  resources: ['playwright-docs', 'fowler-page-object', 'google-flaky-tests', 'postman-learning-center', 'github-actions-docs'],
  milestones: [
    milestone('framework', 'Framework', 'Project structure and first test.', [
      'Decide on page objects or fixtures and stick to one pattern.',
    ], [
      ['setup', 'Project setup and first passing test'],
      ['page-objects', 'Page objects or fixtures'],
    ]),
    milestone('coverage', 'Coverage', 'UI and API tests.', [
      'Use the API to set up data for UI tests instead of clicking through setup.',
    ], [
      ['ui-tests', 'UI tests for key flows'],
      ['api-tests', 'API tests with negative cases'],
    ]),
    milestone('ci', 'CI and reliability', 'Run it automatically and reliably.', [
      'Run the suite repeatedly to find flaky tests before others do.',
    ], [
      ['ci-workflow', 'CI workflow with reports'],
      ['flakiness', 'Flakiness review and fixes'],
    ]),
  ],
})

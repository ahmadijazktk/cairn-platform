import { defineProject, milestone, stages, topics } from './helpers.js'

export const housePricePredictor = defineProject({
  slug: 'tabular-price-prediction',
  title: 'Predict prices from tabular data',
  summary: 'Train, evaluate and explain a model that predicts house prices from a public dataset, with an honest baseline.',
  overview:
    'An end-to-end classical machine learning project on a public tabular dataset (for example the Ames Housing data on Kaggle). You will explore and clean the data, build a baseline, engineer features, compare models with cross-validation and report what the model gets wrong. The notebook should read like a report someone else can follow.',
  problem: 'Estimating a fair price from property features helps buyers, sellers and lenders, and the same workflow applies to most prediction problems on business data.',
  career: 'ai',
  difficulty: 'beginner',
  hours: 25,
  skills: ['Exploratory data analysis', 'Data cleaning', 'Feature engineering', 'Regression', 'Model evaluation'],
  technologies: ['Python', 'pandas', 'scikit-learn', 'Jupyter', 'matplotlib or seaborn'],
  objectives: [
    'Explore a dataset and document data quality issues',
    'Build preprocessing inside a scikit-learn Pipeline to avoid leakage',
    'Compare models against a simple baseline with cross-validation',
    'Interpret errors and feature importance honestly',
  ],
  features: [
    'Exploratory analysis with at least five meaningful charts and written observations',
    'Handling of missing values and categorical variables, justified in text',
    'A baseline (for example the median price) and at least two models',
    'Cross-validated comparison table with RMSE or MAE',
    'Error analysis: where and why the best model is wrong',
  ],
  technicalRequirements: [
    'All preprocessing is fitted on training folds only (use Pipeline and ColumnTransformer)',
    'A held-out test set is used exactly once, at the end',
    'Random seeds fixed so results are reproducible',
    'Dependencies listed in requirements.txt or environment.yml',
  ],
  stack: ['pandas: loading and cleaning', 'scikit-learn: pipelines, models and cross-validation', 'Jupyter: a readable, runnable report'],
  deliverables: ['Repository with the notebook, data download instructions and requirements', 'A short written summary (README) of results and limitations'],
  acceptanceCriteria: [
    'Running the notebook top to bottom in a fresh environment reproduces the reported scores',
    'The best model beats the baseline on the test set, and the README states by how much',
    'No step uses test data before the final evaluation',
    'The README names at least two limitations of the model',
  ],
  prerequisites: ['Python basics', 'pandas', 'Introductory machine learning concepts'],
  stages: stages('ai', 'classical-ml', 'ml-projects'),
  topics: topics('ai', 'data-cleaning-eda', 'regression', 'model-evaluation', 'feature-engineering', 'project-tabular'),
  resources: ['kaggle-learn-intro-to-ml', 'kaggle-learn-feature-engineering', 'scikit-learn-user-guide', 'pandas-getting-started', 'introduction-to-statistical-learning'],
  milestones: [
    milestone('explore', 'Explore and clean', 'Understand the data before modelling.', [
      'Look at the target distribution first; decide whether a transform (such as log) makes sense.',
      'List every column with missing values and decide how to treat each, in writing.',
    ], [
      ['eda', 'Exploratory analysis with written observations'],
      ['cleaning-plan', 'Cleaning decisions documented'],
    ]),
    milestone('model', 'Baseline and models', 'Build a leakage-free pipeline and compare models.', [
      'Split off a test set and do not look at it again until the end.',
      'Put imputation, encoding and scaling in a Pipeline so cross-validation stays honest.',
      'Start with a baseline, then a linear model, then a tree ensemble.',
    ], [
      ['split', 'Train/test split and baseline'],
      ['pipeline', 'Preprocessing pipeline'],
      ['compare-models', 'Cross-validated model comparison'],
    ]),
    milestone('report', 'Evaluate and report', 'Final test score, error analysis and write-up.', [
      'Plot residuals and look at the largest errors; what do they have in common?',
      'Summarise results, limitations and next steps in the README.',
    ], [
      ['error-analysis', 'Error analysis on the best model'],
      ['final-test', 'Final evaluation on the test set'],
      ['write-up', 'README summary with limitations'],
    ]),
  ],
})

export const ragAssistant = defineProject({
  slug: 'document-qa-rag-assistant',
  title: 'Document Q&A assistant with retrieval',
  summary: 'Build a retrieval-augmented assistant that answers questions about a document set, cites its sources and is evaluated on a test set.',
  overview:
    'Pick a document collection you are allowed to use (for example a project’s public documentation). Split it into chunks, embed them, retrieve relevant chunks for a question and have a language model answer only from them, with citations. Then measure it: build a small evaluation set and track retrieval and answer quality as you change the system.',
  problem: 'Teams want answers from their own documents, but language models alone invent facts. Retrieval with citations and evaluation makes answers checkable.',
  career: 'ai',
  difficulty: 'intermediate',
  hours: 35,
  skills: ['Embeddings', 'Retrieval', 'Prompt design', 'LLM evaluation', 'API integration'],
  technologies: ['Python', 'An embeddings model', 'A vector index (FAISS, pgvector or similar)', 'An LLM API or local model', 'FastAPI or Streamlit'],
  objectives: [
    'Chunk and embed documents, and retrieve by similarity',
    'Constrain answers to retrieved context and cite sources',
    'Build an evaluation set and measure retrieval and answer quality',
    'Handle questions the documents cannot answer',
  ],
  features: [
    'Ingestion script that loads, chunks and indexes the documents',
    'Question answering with numbered citations linking to source chunks',
    'An explicit “I could not find this in the documents” response when retrieval finds nothing relevant',
    'Simple web interface or API endpoint',
    'Evaluation script producing retrieval hit rate and an answer quality score',
  ],
  technicalRequirements: [
    'API keys read from environment variables, never committed',
    'Evaluation set of at least 25 questions with expected source passages',
    'Results of at least two configurations compared (for example chunk size or top-k)',
    'Costs or latency per question recorded',
  ],
  stack: ['Hugging Face sentence-transformers or a hosted embeddings API', 'FAISS or pgvector: vector search', 'FastAPI or Streamlit: a usable interface'],
  deliverables: ['Repository with ingestion, app and evaluation code', 'Evaluation results table and what you changed because of it', 'Demo screenshots or a short recording'],
  acceptanceCriteria: [
    'Every answer includes at least one citation that points to a real chunk',
    'Out-of-scope questions get the “not found” response rather than an invented answer in most evaluation cases',
    'The evaluation script runs with one command and prints the metrics',
    'No secret appears in the repository history',
  ],
  prerequisites: ['Python', 'Working with an API', 'LLM fundamentals'],
  stages: stages('ai', 'applied-ai-production', 'ml-projects'),
  topics: topics('ai', 'embeddings-rag', 'llm-fundamentals', 'llm-evaluation', 'project-ai-application'),
  resources: ['hugging-face-advanced-rag', 'hugging-face-evaluation-guidebook', 'hugging-face-llm-course', 'deeplearning-ai-short-courses', 'fastapi-tutorial'],
  milestones: [
    milestone('ingest', 'Ingest and index', 'Turn documents into searchable chunks.', [
      'Choose a chunk size and overlap; keep the source and position with each chunk.',
      'Embed chunks and build an index; check a few searches by hand.',
    ], [
      ['chunking', 'Chunk documents with source metadata'],
      ['index', 'Embed and index chunks'],
    ]),
    milestone('answer', 'Answer with citations', 'Retrieve, prompt and cite.', [
      'Write a prompt that tells the model to answer only from the provided chunks and cite them by number.',
      'Decide a relevance threshold below which you return the not-found message.',
    ], [
      ['retrieve-answer', 'Retrieval and grounded answers'],
      ['not-found', 'Not-found handling'],
      ['interface', 'Web interface or API'],
    ]),
    milestone('evaluate', 'Evaluate and improve', 'Measure, change one thing, measure again.', [
      'Write questions with the passage that should answer them.',
      'Measure retrieval hit rate separately from answer quality.',
    ], [
      ['eval-set', 'Build the evaluation set'],
      ['eval-script', 'Evaluation script and baseline results'],
      ['iteration', 'Compare a second configuration and document it'],
    ]),
  ],
})

export const salesAnalysis = defineProject({
  slug: 'retail-sales-analysis',
  title: 'Retail sales analysis report',
  summary: 'Answer real business questions about an online retailer’s sales with SQL and Python, and present findings to a non-technical audience.',
  overview:
    'Using a public e-commerce dataset (for example the Online Retail dataset from the UCI repository), you will load the data into a database, clean it, answer a set of business questions with SQL and pandas, and present the findings in a short report with clear charts and recommendations.',
  problem: 'Managers need to know which products, customers and periods drive revenue, and analysts must turn raw transactions into decisions.',
  career: 'ds',
  difficulty: 'beginner',
  hours: 20,
  skills: ['SQL analysis', 'Data cleaning', 'Exploratory analysis', 'Visualisation', 'Data storytelling'],
  technologies: ['SQL (PostgreSQL or SQLite)', 'Python', 'pandas', 'Jupyter', 'seaborn or matplotlib'],
  objectives: [
    'Load and clean raw transactional data, documenting each decision',
    'Answer questions with SQL aggregations and window functions',
    'Choose charts that fit the question and label them properly',
    'Write recommendations a manager can act on',
  ],
  features: [
    'Answers to at least six questions, such as monthly revenue trend, top products, repeat-customer rate and revenue by country',
    'A cohort or retention view of customers',
    'Handling of returns, cancellations and missing customer ids',
    'A two-page report or slide deck with charts and three recommendations',
  ],
  technicalRequirements: [
    'At least four questions answered in SQL, including one using a window function',
    'Every chart has a title, labelled axes and a one-sentence takeaway',
    'Cleaning steps are reproducible from the raw file',
  ],
  stack: ['PostgreSQL or SQLite: querying', 'pandas: cleaning and reshaping', 'seaborn: clear static charts'],
  deliverables: ['Repository with SQL files and the notebook', 'The final report (PDF or slides)'],
  acceptanceCriteria: [
    'Revenue totals reconcile with the raw data after documented exclusions',
    'Each recommendation cites the evidence behind it',
    'Someone without your code can understand the report on its own',
  ],
  prerequisites: ['SQL fundamentals', 'Python and pandas basics'],
  stages: stages('ds', 'analysis-visualisation', 'data-science-projects'),
  topics: topics('ds', 'sql-analytics', 'data-cleaning', 'exploratory-analysis', 'visualisation', 'data-storytelling', 'project-analysis'),
  resources: ['select-star-sql', 'postgresql-window-functions', 'kaggle-learn-pandas', 'storytelling-with-data', 'seaborn-tutorial'],
  milestones: [
    milestone('load-clean', 'Load and clean', 'Get trustworthy data into a database.', [
      'Inspect the raw file for duplicates, negative quantities and missing ids.',
      'Write each cleaning rule down with the number of rows it affects.',
    ], [
      ['load', 'Load the raw data into a database'],
      ['clean', 'Clean and document exclusions'],
    ]),
    milestone('analyse', 'Answer the questions', 'Queries and analysis.', [
      'Write each question as a sentence first, then the query.',
      'Check results by computing one number in two different ways.',
    ], [
      ['sql-questions', 'Answer questions with SQL'],
      ['cohorts', 'Customer cohort or retention analysis'],
      ['charts', 'Charts for each finding'],
    ]),
    milestone('present', 'Present', 'Turn findings into recommendations.', [
      'Lead with the conclusion, then show the evidence.',
      'Cut any chart that does not support a recommendation.',
    ], [
      ['report', 'Write the report'],
      ['recommendations', 'Three evidence-based recommendations'],
    ]),
  ],
})

export const abTestAnalysis = defineProject({
  slug: 'ab-test-evaluation',
  title: 'Design and evaluate an A/B test',
  summary: 'Plan an experiment, analyse a public A/B test dataset correctly and decide whether to ship the change.',
  overview:
    'You will write an experiment plan (hypothesis, metric, sample size), then analyse a public A/B testing dataset such as a landing-page conversion test. You will check the data for problems, run the right statistical test, report confidence intervals and make a ship / don’t-ship recommendation with its risks.',
  problem: 'Companies change products based on experiments. Misreading a test ships changes that hurt users or misses real improvements.',
  career: 'ds',
  difficulty: 'intermediate',
  hours: 18,
  skills: ['Experiment design', 'Hypothesis testing', 'Confidence intervals', 'Power analysis', 'Communicating uncertainty'],
  technologies: ['Python', 'pandas', 'SciPy or statsmodels', 'Jupyter'],
  objectives: [
    'Write a testable hypothesis with a primary metric and guardrails',
    'Calculate the sample size needed to detect a given effect',
    'Check randomisation and data quality before testing',
    'Report effect size with uncertainty, not just a p-value',
  ],
  features: [
    'Experiment plan document written before the analysis',
    'Data checks: duplicates, users in both groups, sample ratio mismatch',
    'Statistical test of the primary metric with confidence interval',
    'A segment analysis with a note on multiple comparisons',
    'A one-page decision memo',
  ],
  technicalRequirements: [
    'Sample size calculation shown with its assumptions',
    'Test choice justified (for example two-proportion z-test)',
    'Results reproducible from the raw data',
  ],
  stack: ['statsmodels: tests and power analysis', 'pandas: data checks', 'Jupyter: transparent analysis'],
  deliverables: ['Experiment plan', 'Analysis notebook', 'Decision memo'],
  acceptanceCriteria: [
    'Users assigned to both groups are found and handled explicitly',
    'The memo states the effect size with a confidence interval and the recommendation',
    'Any segment finding is labelled as exploratory',
  ],
  prerequisites: ['Probability and descriptive statistics', 'pandas'],
  stages: stages('ds', 'statistics', 'data-science-projects'),
  topics: topics('ds', 'experiment-design', 'sampling-inference', 'project-experiment'),
  resources: ['evan-miller-ab-testing', 'khan-academy-statistics', 'openintro-statistics', 'seeing-theory'],
  milestones: [
    milestone('plan', 'Plan the experiment', 'Hypothesis, metric and sample size before looking at results.', [
      'Choose one primary metric and one or two guardrail metrics.',
      'Pick a minimum detectable effect and compute the required sample size.',
    ], [
      ['hypothesis', 'Hypothesis and metrics'],
      ['sample-size', 'Sample size calculation'],
    ]),
    milestone('analyse', 'Check and analyse', 'Trust the data, then test.', [
      'Check that group sizes match the planned split before anything else.',
      'Run the test and compute the confidence interval for the difference.',
    ], [
      ['data-checks', 'Data quality and randomisation checks'],
      ['test', 'Statistical test with confidence interval'],
      ['segments', 'Exploratory segment analysis'],
    ]),
    milestone('decide', 'Decide', 'Write the recommendation.', [
      'State what you would do and what risk remains.',
    ], [['memo', 'Decision memo']]),
  ],
})

export const batchPipeline = defineProject({
  slug: 'batch-etl-pipeline',
  title: 'Batch ETL pipeline for public data',
  summary: 'Build a scheduled pipeline that extracts a public dataset daily, validates it and loads it into a warehouse-style schema.',
  overview:
    'Choose a public data source that updates regularly (for example a city open-data portal or a public weather API). Write a pipeline that extracts new data, stores the raw files, transforms them into clean tables, checks quality and loads them so analysts can query them. Run it on a schedule with an orchestrator and make reruns safe.',
  problem: 'Analysts need fresh, reliable data in one place. Manual downloads break and quietly go stale.',
  career: 'de',
  difficulty: 'beginner',
  hours: 30,
  skills: ['ETL design', 'Python scripting', 'SQL modelling', 'Data quality', 'Orchestration', 'Docker'],
  technologies: ['Python', 'PostgreSQL or DuckDB', 'Airflow, Prefect or cron', 'Docker', 'Parquet'],
  objectives: [
    'Separate raw, staging and modelled data',
    'Make loads idempotent so reruns do not duplicate data',
    'Add automated data quality checks',
    'Schedule and monitor a pipeline',
  ],
  features: [
    'Daily extraction of new or changed records',
    'Raw data stored unchanged (for example as Parquet files by date)',
    'Transformations into at least one fact and one dimension table',
    'Quality checks: row counts, nulls in key columns, uniqueness, freshness',
    'A backfill command for a date range',
  ],
  technicalRequirements: [
    'Rerunning the same day produces the same tables (no duplicates)',
    'Failures are logged and make the run fail visibly',
    'Everything runs locally with docker compose',
    'Credentials come from environment variables',
  ],
  stack: ['Python + requests: extraction', 'Parquet: raw storage', 'PostgreSQL or DuckDB: the warehouse', 'Airflow or Prefect: scheduling'],
  deliverables: ['Repository with pipeline code, docker compose and setup instructions', 'Data model diagram', 'A README describing how to backfill and how failures surface'],
  acceptanceCriteria: [
    'Running the pipeline twice for one day leaves identical row counts',
    'A deliberately broken record makes a quality check fail',
    'Backfilling seven days works with one command',
  ],
  prerequisites: ['SQL fundamentals', 'Python scripting', 'Basic Docker'],
  stages: stages('de', 'pipelines', 'data-engineering-projects'),
  topics: topics('de', 'etl-elt', 'orchestration', 'data-quality', 'docker-for-data', 'storage-formats', 'project-batch-pipeline'),
  resources: ['data-engineering-zoomcamp', 'airflow-tutorial', 'parquet-docs', 'great-expectations-docs', 'docker-get-started'],
  milestones: [
    milestone('extract', 'Extract and store raw data', 'Get data in reliably.', [
      'Find out how the source tells you what changed (dates, ids, pagination).',
      'Store raw responses untouched, partitioned by date.',
    ], [
      ['extractor', 'Extraction script for one day'],
      ['raw-storage', 'Raw storage by date'],
    ]),
    milestone('transform-load', 'Transform and load', 'Clean tables that are safe to rerun.', [
      'Design fact and dimension tables for the questions analysts will ask.',
      'Use upserts or delete-then-insert per partition so reruns are idempotent.',
    ], [
      ['model', 'Fact and dimension tables'],
      ['idempotent-load', 'Idempotent loading'],
      ['quality-checks', 'Automated quality checks'],
    ]),
    milestone('orchestrate', 'Schedule and operate', 'Run it every day without you.', [
      'Define the pipeline as tasks with dependencies and retries.',
      'Add a backfill command and document it.',
    ], [
      ['schedule', 'Scheduled pipeline with retries'],
      ['backfill', 'Backfill for a date range'],
      ['docs', 'README and data model diagram'],
    ]),
  ],
})

export const analyticsWarehouse = defineProject({
  slug: 'dbt-analytics-warehouse',
  title: 'Analytics warehouse with dbt',
  summary: 'Model raw e-commerce data into a tested, documented star schema with dbt, ready for dashboards.',
  overview:
    'Starting from raw tables (for example a public sample e-commerce dataset), build a dbt project with staging, intermediate and mart layers. You will implement a star schema with orders, customers and products, add tests and documentation, and handle slowly changing customer attributes.',
  problem: 'Without a modelled warehouse, every analyst writes their own version of “revenue”, and numbers disagree across reports.',
  career: 'de',
  difficulty: 'intermediate',
  hours: 30,
  skills: ['Dimensional modelling', 'dbt', 'SQL', 'Data testing', 'Documentation'],
  technologies: ['dbt', 'PostgreSQL, DuckDB or BigQuery', 'SQL', 'Git'],
  objectives: [
    'Layer transformations into staging, intermediate and marts',
    'Design facts and dimensions with clear grain',
    'Test and document models so others can trust them',
    'Track history for changing attributes',
  ],
  features: [
    'Staging models with consistent naming and types',
    'fct_orders and fct_order_items at stated grains; dim_customers and dim_products',
    'A snapshot for customer attribute changes',
    'Tests: unique, not null, relationships and at least two custom tests',
    'Generated documentation with descriptions for every mart column',
  ],
  technicalRequirements: [
    'Every model has a documented grain',
    'Revenue is defined once and reused',
    'dbt build passes from a clean database',
  ],
  stack: ['dbt Core: transformations and tests', 'DuckDB or PostgreSQL: a free local warehouse'],
  deliverables: ['dbt project repository', 'Generated docs site or screenshots of the lineage graph', 'A short note explaining modelling decisions'],
  acceptanceCriteria: [
    'dbt build completes with all tests passing',
    'Total revenue from the mart matches a direct query on raw data after documented exclusions',
    'Changing a customer’s city in raw data creates a new snapshot row',
  ],
  prerequisites: ['Advanced SQL', 'Relational and dimensional modelling basics'],
  stages: stages('de', 'data-modelling', 'pipelines', 'data-engineering-projects'),
  topics: topics('de', 'dimensional-modelling', 'dbt', 'data-quality', 'project-analytics-warehouse'),
  resources: ['dbt-learn', 'dbt-docs', 'kimball-dimensional-modeling', 'kaggle-learn-advanced-sql'],
  milestones: [
    milestone('staging', 'Staging layer', 'Clean, typed views of the raw data.', [
      'One staging model per source table; rename and cast only.',
    ], [
      ['sources', 'Declare sources'],
      ['staging-models', 'Staging models with tests'],
    ]),
    milestone('marts', 'Facts and dimensions', 'Model the star schema.', [
      'Write down the grain of each fact table before writing SQL.',
      'Use a snapshot for customer attributes that change.',
    ], [
      ['facts', 'Fact tables at stated grain'],
      ['dimensions', 'Dimension tables'],
      ['snapshot', 'Customer snapshot'],
    ]),
    milestone('trust', 'Tests and docs', 'Make the warehouse trustworthy.', [
      'Add relationship tests between facts and dimensions.',
      'Describe every mart column in YAML and generate docs.',
    ], [
      ['tests', 'Generic and custom tests'],
      ['documentation', 'Documentation and lineage'],
      ['reconciliation', 'Reconcile revenue with raw data'],
    ]),
  ],
})

// ─────────────────────────────────────────────────────────────
//  Everything the portfolio says lives here. Edit this file to
//  update your story: the 3D world and the Recruiter view both read it.
// ─────────────────────────────────────────────────────────────
export const ME = {
  name: 'Saumya Sanjeeva Poojari',
  short: 'Saumya Poojari',
  role: 'AI Engineer and Data Analyst',
  location: 'New Jersey, USA',
  summary: 'AI Engineer and Data Analyst with an M.S. in Information Technology & Analytics from Rutgers Business School (December 2026), experience in supply chain analytics, ETL and AI/ML, and projects in LLMs, RAG, AI agents, and computer vision using Python and SQL.',
  email: 'saumyas.poojari@gmail.com',
  site: 'https://ssaumz.vercel.app',
  resume: 'Saumya-Poojari-Resume.pdf', // in public/
  links: [
    ['LinkedIn', 'https://linkedin.com/in/ssaumz'],
    ['GitHub', 'https://github.com/ssaumz'],
  ],
};

// The portfolio page's own wording. Every statement comes from the résumé and the entries below.
export const INTRO = 'I build LLM applications, AI agents and data pipelines in Python and SQL. I completed my M.S. in Information Technology & Analytics at Rutgers Business School in December 2026.';
// One measured result from the résumé (CMS Computers), drawn as a ring at the top of the page
export const RESULT = { value: '90%', part: .9, title: 'Insurance risk models', text: 'Classification accuracy, CMS Computers' };
export const ABOUT = [
  'I studied computer engineering at the University of Mumbai, with honors in cyber security, then moved to New Jersey and completed an M.S. in Information Technology & Analytics at Rutgers Business School in December 2026.',
  'My work sits between data analytics and AI. I have built ETL pipelines for insurance risk data, prepared health data for digital-twin simulations, and set up inventory metrics and purchasing processes at Case Medical.',
  'My AI projects share one idea: output should be checkable. They compare SQL against independent results, tie explanations to quoted sources, and measure retrieval and citation quality.',
];
// Taken from the résumé: degree dates, title and the work described below.
export const AVAILABILITY = ['M.S. completed December 2026', 'AI Engineer and Data Analyst roles'];
export const FOCUS = ['LLM applications and RAG', 'AI agents', 'Supply chain analytics', 'ETL and data quality', 'Machine learning', 'Computer vision'];

export const SKILLS = [
  ['Programming Languages', ['Python', 'SQL', 'R', 'JavaScript', 'TypeScript', 'C']],
  ['AI & LLMs', ['Generative AI', 'Large Language Models', 'Retrieval-Augmented Generation (RAG)', 'AI Agents', 'Tool Calling', 'Prompt Engineering', 'LLM Evaluation', 'FAISS', 'BM25']],
  ['Machine Learning', ['Scikit-learn', 'TensorFlow', 'Keras', 'LightGBM', 'Predictive Modeling', 'Feature Engineering', 'Computer Vision', 'YOLOv8']],
  ['Data Analytics', ['Pandas', 'NumPy', 'Exploratory Data Analysis', 'Data Cleaning', 'Statistical Analysis', 'ETL', 'Business Intelligence', 'KPI Reporting', 'Inventory Optimization', 'Microsoft Excel']],
  ['Data Visualization', ['Power BI', 'Tableau', 'Matplotlib', 'Dashboards']],
  ['Databases & Cloud', ['MySQL', 'DuckDB', 'DynamoDB', 'Firebase', 'AWS EC2', 'AWS S3', 'AWS Lambda']],
  ['Frameworks & Tools', ['FastAPI', 'REST APIs', 'React', 'Next.js', 'Django', 'Streamlit', 'Git', 'GitHub Actions', 'pytest']],
];

// The three Manhattan screens: a short, readable pick from the lists above
export const BILLBOARDS = [
  ['AI & LLMs', ['Generative AI', 'RAG', 'AI Agents', 'Tool Calling', 'LLM Evaluation', 'FAISS']],
  ['Data Analytics', ['SQL', 'Pandas', 'Power BI', 'Tableau', 'ETL', 'Dashboards']],
  ['Machine Learning', ['Python', 'Scikit-learn', 'TensorFlow', 'LightGBM', 'YOLOv8', 'FastAPI']],
];

export const EDUCATION = {
  rutgers: { school: 'Rutgers Business School', short: 'Rutgers', place: 'New Jersey, USA', when: 'September 2025 – December 2026', degree: 'M.S. in Information Technology & Analytics', grade: 'CGPA 3.6/4', courses: ['Machine Learning', 'Business Intelligence', 'Data Visualization', 'LLMs', 'Project Management'] },
  mumbai: { school: 'University of Mumbai', short: 'Univ. of Mumbai', place: 'Mumbai, India', when: 'July 2021 – May 2025', degree: 'Bachelor of Engineering in Computer Engineering, Honors in Cyber Security', grade: 'CGPA 3.4/4', extra: 'Vice Chairperson, CSI SFIT (St. Francis Institute of Technology)' },
};

export const EXPERIENCE = {
  case: { company: 'Case Medical Inc.', short: 'Case Medical', note: 'Rutgers Business School Practicum', role: 'Data Analyst, Supply Chain', when: 'September 2026 – December 2026', place: 'New Jersey, USA', tech: ['Dashboards', 'KPI Reporting', 'Inventory Optimization'], points: [
    'Analyzed supplier performance, purchase order history, and inventory levels; built dashboards tracking inventory metrics.',
    'Authored a procurement and MRO SOP with an 8-step purchasing workflow and a 5-point purchase order validation check.',
    'Designed a 12-category MRO classification and 3-tier priority model mapped to Kanban, blanket PO, and manual ordering.',
    'Defined reorder point and safety stock formulas, a 7-metric nitrogen scorecard, and KPIs such as inventory turnover.'] },
  balanx: { company: 'BalanX Bio', short: 'BalanX Bio', role: 'AI Intern', when: 'August 2026 – September 2026', place: 'Remote, USA', tech: ['Python'], points: [
    'Built Python workflows generating synthetic health data and patient profiles from physiological biomarkers.',
    'Structured patient baseline data to support personalized health analysis and digital-twin simulations.',
    'Prepared and integrated data on wearable signals, contextual health indicators, and stress analysis.'] },
  cms: { company: 'CMS Computers India Pvt. Ltd.', short: 'CMS Computers', role: 'Data Engineer Trainee', when: 'June 2024 – July 2024', place: 'Mumbai, India', tech: ['Python', 'SQL', 'ETL', 'Exploratory Data Analysis', 'Feature Engineering'], points: [
    'Developed Python and SQL ETL pipelines to clean and transform insurance risk datasets.',
    'Built machine learning models for insurance risk assessment, achieving 90% classification accuracy.',
    'Performed EDA and feature engineering to improve data quality and support model development.'] },
};

// In display order. The first two are marked as featured on the Recruiter view.
// world: the city whose street this project stands on. This is the only place that is decided.
// what, did, proof, flow: the short version on the portfolio page. flow is the small diagram on cards without a screenshot. points and can: the card in the 3D world.
export const PROJECTS = [
  { id: 'twoanswers', world: 'newyork', name: 'TwoAnswers', kind: 'AI-Assisted SQL Verification', tech: ['Python', 'FastAPI', 'DuckDB', 'SQL', 'LLMs', 'Next.js', 'TypeScript'],
    what: 'Checks AI-generated SQL against business rules. It computes the expected result independently and shows where the two disagree.',
    did: 'Engineered LLM drafting of SQL and rules with human approval, a deterministic DuckDB engine, and CSV data profiling.',
    points: ['Built a tool that verifies AI-generated SQL against business rules by independently computing expected results and identifying mismatches.', 'Engineered LLM drafting of SQL and rules with human approval, a deterministic DuckDB engine, and CSV data profiling.'],
    can: ['AI-assisted SQL generation', 'Deterministic verification', 'Business-rule validation', 'Data profiling'],
    links: [['Live demo', 'https://two-answers.vercel.app/'], ['GitHub', 'https://github.com/Shashankdotio/two-answers']] },
  { id: 'radar', world: 'jersey', name: 'Package Health Radar', kind: 'Dependency Risk Monitor', tech: ['Python', 'FastAPI', 'React', 'LightGBM', 'AI Agents'],
    what: 'A full-stack app that scores the maintenance risk of Python dependencies from 0 to 100, using signals from PyPI and GitHub.',
    did: 'Developed an LLM agent with source-checked quotes, an evaluation harness, and a LightGBM benchmark on 2,400+ records.',
    points: ['Built a full-stack application scoring Python dependency maintenance risk (0–100) using PyPI and GitHub signals.', 'Developed an LLM agent with source-checked quotes, an evaluation harness, and a LightGBM benchmark on 2,400+ records.'],
    can: ['Predictive risk scoring', 'AI agent explanations grounded in source evidence', 'Machine learning evaluation harness'],
    links: [['Live demo', 'https://package-health-radar.vercel.app/'], ['GitHub', 'https://github.com/ssaumz/package-health-radar']] },
  { id: 'ruassist', world: 'jersey', name: 'RU Student Assistant', kind: 'Rutgers Business School', tech: ['Python', 'RAG', 'LLMs', 'FAISS', 'BM25', 'Streamlit'], label: 'RAG Application', org: 'Rutgers Business School',
    what: 'An end-to-end RAG application that answers student questions from Rutgers academic resources.',
    did: 'Engineered hybrid retrieval (FAISS, BM25, Reciprocal Rank Fusion) with intent routing and structured JSON extraction. Evaluated retrieval accuracy, citation quality and hallucination rates.',
    flow: [['FAISS', 'BM25'], ['Rank fusion'], ['JSON answer']],
    points: ['Built a RAG-based application answering Rutgers student questions using hybrid retrieval, intent routing, and structured responses.', 'Combined FAISS and BM25 with Reciprocal Rank Fusion, and extracted answers as structured JSON.', 'Evaluated retrieval accuracy, citation quality, and hallucination rates.'],
    can: ['Hybrid retrieval', 'Retrieval evaluation', 'Citation correctness', 'Hallucination control'],
    links: [['Live demo', 'https://llmprojectgroup3.streamlit.app/']] },
  { id: 'instasecure', world: 'mumbai', name: 'InstaSecure', kind: 'PPE Compliance Detection', tech: ['Python', 'YOLOv8', 'Ultralytics', 'Computer Vision'], org: 'MerkleBits Pvt. Ltd.',
    what: 'Real-time monitoring that uses computer vision to check whether people are wearing the required protective equipment (PPE).',
    did: 'Built real-time PPE violation detection on video, cutting manual monitoring by over 90%.', proof: 'Published in an IEEE-indexed paper',
    flow: [['Video'], ['YOLOv8'], ['PPE violation']],
    points: ['Developed a real-time PPE compliance monitoring system using computer vision.', 'Detected PPE violations on video, cutting manual monitoring by over 90%.', 'Published findings in an IEEE-indexed conference paper.'],
    can: ['Real-time PPE violation detection', 'IEEE-indexed conference paper'],
    links: [['IEEE paper', 'https://ieeexplore.ieee.org/document/11069488']] },
  { id: 'trado', world: 'mumbai', name: 'TradoCompanion', kind: 'B2B E-Commerce Platform', tech: ['Django', 'MySQL', 'Order Management'],
    what: 'A B2B e-commerce platform where vendors and buyers trade and manage their orders.',
    did: 'Developed the full-stack platform for vendor-buyer transactions, with database-driven order management.', proof: '2nd Prize Winner',
    flow: [['Vendors', 'Buyers'], ['Orders'], ['MySQL']],
    points: ['Built a B2B e-commerce platform for vendor-buyer transactions and order management.', 'Recognized as a 2nd Prize Winner.'],
    can: ['Vendor-buyer transactions', 'Order management', '2nd Prize Winner'],
    // The repository (github.com/ssaumz/TradoCompanion2) is not public. Add ['GitHub', '…'] back here once it is.
    links: [['Research paper', 'https://drive.google.com/file/d/1ttbQVem9sl2ogXFuzNHzYytUx136nZJ9/view']] },
];

export const ACHIEVEMENTS = [
  { title: 'IEEE-indexed publication', text: 'Published the InstaSecure findings on PPE violation detection in an IEEE-indexed paper.', link: ['Read the paper', 'https://ieeexplore.ieee.org/document/11069488'] },
  { title: '2nd Prize Winner', text: 'TradoCompanion, a B2B e-commerce platform for vendor-buyer transactions and order management.', link: ['Read the paper', 'https://drive.google.com/file/d/1ttbQVem9sl2ogXFuzNHzYytUx136nZJ9/view'] },
];

export const CERTS = [
  { name: 'Project Management', by: 'NPTEL', when: 'April 2024', img: 'images/journey/nptel.jpg' },
  { name: 'Google Data Analytics', by: 'Google, Coursera', when: '2023', img: 'images/journey/google.jpg', url: 'https://www.coursera.org/account/accomplishments/specialization/MCY9RHTNGKZ5' },
  { name: 'Business Analytics Foundations', by: 'LinkedIn Learning', when: 'May 2024', img: 'images/journey/linkedin.jpg', url: 'https://www.linkedin.com/learning/certificates/3c937e1b1a69c8956586699f9228e714b4a9bd17ef1d2473f437327bb191b248' },
  { name: 'Python and Django Full Stack Web Developer Bootcamp', by: 'Udemy', when: 'March 2024', img: 'images/journey/udemy.jpg' },
  { name: 'Introduction to Generative AI', by: 'AWS Educate', when: 'June 2024', img: 'images/journey/aws_generative_ai.jpg', url: 'https://www.credly.com/badges/17e6f55f-f0c1-4da8-a08f-d7d90dfadb6d' },
  { name: 'AWS Cloud Practitioner Essentials', by: 'Amazon Web Services', when: 'May 2024', img: 'images/journey/aws_cloud.jpg' },
];

// ── the walk ────────────────────────────────────────────────
// world: which chapter · s: distance along the street · kind: what its card offers
const project = (id, at) => { const p = PROJECTS.find(q => q.id === id); return { id, world: p.world, kind: 'project', stamp: p.name, place: 'Project', title: p.name, sub: p.kind, text: p.points, can: p.can, tags: p.tech, links: p.links, ...at }; };
const job = (id, at) => { const e = EXPERIENCE[id]; return { id, kind: 'experience', stamp: e.company, place: e.place, when: e.when, title: e.company, sub: e.role + (e.note ? ` · ${e.note}` : ''), list: e.points, text: [], ...at }; };

export const STOPS = [
  // Mumbai: where it starts
  { id: 'home', world: 'mumbai', s: 5, stamp: 'Home', place: 'Mumbai, India', title: 'Hi, I’m Saumya', kind: 'about',
    text: ['This street is my story. It starts here in Mumbai and ends across an ocean in New Jersey.', ME.summary] },
  { id: 'school', world: 'mumbai', s: 29, stamp: 'St. Anne’s', place: 'Mumbai, India', when: '2014 – 2019', title: 'St. Anne’s High School', sub: 'Basketball team captain · 83%', kind: 'education', img: 'images/journey/school.jpg', pos: '50% 38%', alt: 'A shot going up on the St. Anne’s basketball court',
    text: ['School is where my competitive side took shape. As basketball captain I learned to lead by example, trust my teammates and keep pushing through challenges.', 'I played in the Adidas league and as a Junior NBA player in India.'],
    tags: ['Team captain', 'Teamwork', 'Discipline'], tip: 'The ball on the court is real. Go and give it a paw.' },
  { id: 'sfit', world: 'mumbai', s: 58, stamp: 'SFIT', place: EDUCATION.mumbai.place, when: EDUCATION.mumbai.when, title: EDUCATION.mumbai.school, sub: `${EDUCATION.mumbai.degree} · ${EDUCATION.mumbai.grade}`, kind: 'education', img: 'images/journey/sfit.jpg', pos: '50% 62%', alt: 'Magazine page introducing Saumya Poojari as Vice Chairperson',
    text: ['I studied at St. Francis Institute of Technology. At CSI SFIT I grew from Public Relations Executive to Vice Chairperson, leading teams and running technical events.'],
    tags: ['Computer engineering', 'Cyber security', 'Leadership'], links: [['CSI SFIT', 'https://www.linkedin.com/company/69175506/']] },
  project('trado', { s: 83, tip: 'The wholesale market is where vendors and buyers meet. The cup on the plinth is the 2nd prize.' }),
  { id: 'cafe', world: 'mumbai', s: 121, stamp: 'Interests', place: 'An Irani café, Mumbai', title: 'Beyond the code', kind: 'about', sub: 'Interests',
    text: ['I’m always up for good coffee, cozy cafés and great conversations. I’m usually hunting for the perfect playlist too.', 'And I still think like a team captain, on and off the court.'],
    tags: ['Coffee', 'Music', 'Basketball'] },
  project('instasecure', { s: 136.5, tip: 'The camera on the pole is checking everyone for a helmet. Even you.' }),
  job('cms', { world: 'mumbai', s: 160, stamp: 'CMS Computers' }),
  { id: 'certs', world: 'mumbai', s: 251, stamp: 'Certificates', place: 'Mumbai local', title: 'Certificates', sub: 'Six, pinned up on the platform', kind: 'certs', text: [] },
  { id: 'airport', world: 'mumbai', s: 325, stamp: 'BOM → EWR', place: 'Departures', title: 'Time to go', kind: 'gate',
    text: ['Moving from India to New Jersey for my master’s has been one of the biggest steps in my journey. It pushed me outside my comfort zone and helped me grow independently.'] },

  // New Jersey: graduate school, two projects and work
  { id: 'rutgers', world: 'jersey', s: 16, stamp: 'Rutgers', place: EDUCATION.rutgers.place, when: EDUCATION.rutgers.when, title: EDUCATION.rutgers.school, sub: `${EDUCATION.rutgers.degree} · ${EDUCATION.rutgers.grade}`, kind: 'education', img: 'images/journey/rutgers.jpg', alt: 'Saumya looking out at the Statue of Liberty from a boat',
    text: ['New country, new weather, new scarf. Relevant coursework:'], tags: EDUCATION.rutgers.courses },
  project('ruassist', { s: 53, stamp: 'RU Assistant' }),
  project('radar', { s: 65.2, stamp: 'Health Radar' }),
  job('balanx', { world: 'jersey', s: 77, tip: 'That hologram is your digital twin. Walk around and watch it copy you.' }),
  job('case', { world: 'jersey', s: 116, stamp: 'Case Medical' }),
  { id: 'path', world: 'jersey', s: 173, stamp: 'PATH', place: 'Exchange Place, Jersey City', title: 'Under the Hudson', kind: 'path',
    text: ['Manhattan is right there across the water, and one short train ride away. TwoAnswers, my skills and my résumé are on the other side.'] },

  // New York: TwoAnswers, skills, résumé, contact
  project('twoanswers', { s: 63 }),
  { id: 'skills', world: 'newyork', s: 106, stamp: 'Skills', place: 'Manhattan', title: 'Technical skills', sub: 'Up in lights', kind: 'skills', text: [] },
  { id: 'resume', world: 'newyork', s: 136, stamp: 'Résumé', place: 'The library, Manhattan', title: 'My résumé', sub: 'All of it on one page', kind: 'resume',
    text: ['If you have sixty seconds instead of sixty minutes, this is the page for you.'] },
  { id: 'contact', world: 'newyork', s: 192, side: -1, stamp: 'Say hello', place: 'The window', title: 'The next stop is yours', kind: 'contact',
    text: ['That’s New Jersey across the river, and Mumbai is a long way behind it. Thanks for walking all this way with me. If you’d like to talk about analytics, AI or a chance to work together, I’d love to hear from you.'] },
];

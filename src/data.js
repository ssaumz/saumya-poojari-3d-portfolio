// ─────────────────────────────────────────────────────────────
//  Everything the portfolio says lives here. Edit this file to
//  update your story: the 3D world and the résumé both read it.
// ─────────────────────────────────────────────────────────────
export const ME = {
  name: 'Saumya Poojari',
  role: 'Data Analytics, AI & Data Engineering',
  line: 'I turn messy data into clear insights and build AI-powered tools that solve real problems.',
  email: 'saumyas.poojari@gmail.com',
  links: [
    ['LinkedIn', 'https://www.linkedin.com/in/ssaumz'],
    ['GitHub', 'https://github.com/ssaumz'],
    ['Pinterest', 'https://pin.it/gRCNYe1sv'],
  ],
};

export const SKILLS = [
  ['Languages & data', ['Python', 'SQL', 'R', 'JavaScript', 'Pandas', 'NumPy']],
  ['AI & engineering', ['Scikit-learn', 'LLMs / RAG', 'FAISS + BM25', 'Streamlit', 'Django', 'Git / GitHub']],
  ['Analytics & platforms', ['Power BI', 'Tableau', 'EDA', 'MySQL', 'AWS', 'ETL / Pipelines']],
];

export const CERTS = [
  { name: 'Project Management', by: 'NPTEL', when: 'April 2024', img: 'images/journey/nptel.jpg' },
  { name: 'Google Data Analytics', by: 'Google, Coursera', when: '2023', img: 'images/journey/google.jpg', url: 'https://www.coursera.org/account/accomplishments/specialization/MCY9RHTNGKZ5' },
  { name: 'Business Analytics Foundations', by: 'LinkedIn Learning', when: 'May 2024', img: 'images/journey/linkedin.jpg', url: 'https://www.linkedin.com/learning/certificates/3c937e1b1a69c8956586699f9228e714b4a9bd17ef1d2473f437327bb191b248' },
  { name: 'Python and Django Full Stack Web Developer Bootcamp', by: 'Udemy', when: 'March 2024', img: 'images/journey/udemy.jpg' },
  { name: 'Introduction to Generative AI', by: 'AWS Educate', when: 'June 2024', img: 'images/journey/aws_generative_ai.jpg', url: 'https://www.credly.com/badges/17e6f55f-f0c1-4da8-a08f-d7d90dfadb6d' },
  { name: 'AWS Cloud Practitioner Essentials', by: 'Amazon Web Services', when: 'May 2024', img: 'images/journey/aws_cloud.jpg' },
];

// cv: optional plainer wording for the résumé view
// world: which chapter · s: distance along the street · kind: where it shows in the résumé
export const STOPS = [
  // Mumbai: who I am, school, interests, early work
  { id: 'home', world: 'mumbai', s: 5, stamp: 'Home', place: 'Mumbai, India', title: 'Hi, I’m Saumya', kind: 'about',
    text: ['This street is my story. It starts here in Mumbai and ends across an ocean in New Jersey, where I’m finishing my M.S. in Information Technology & Analytics at Rutgers Business School.',
      'I’m interested in data analytics, business intelligence, data engineering and AI-powered products. I like turning messy data into clear insights that help teams make better decisions.'] },
  { id: 'school', world: 'mumbai', s: 29, stamp: 'St. Anne’s', place: 'Mumbai, India', when: '2014 – 2019', title: 'St. Anne’s High School', sub: 'Basketball team captain · 83%', kind: 'education', img: 'images/journey/school.jpg', pos: '50% 38%', alt: 'A shot going up on the St. Anne’s basketball court',
    text: ['School is where my competitive side took shape. As basketball captain I learned to lead by example, trust my teammates and keep pushing through challenges.', 'I played in the Adidas league and as a Junior NBA player in India.'],
    tags: ['Team captain', 'Teamwork', 'Discipline'], tip: 'The ball on the court is real. Go and give it a paw.' },
  { id: 'sfit', world: 'mumbai', s: 54, stamp: 'SFIT', place: 'Mumbai, India', when: 'Graduated May 2025', title: 'St. Francis Institute of Technology', sub: 'B.E. in Computer Engineering, Honors in Cyber Security · GPA 3.4/4.0', kind: 'education', img: 'images/journey/sfit.jpg', pos: '50% 62%', alt: 'Magazine page introducing Saumya Poojari as Vice Chairperson',
    text: ['Undergrad was about more than engineering. At CSI SFIT I grew from Public Relations Executive to Vice Chairperson, leading teams, running technical events and building a stronger student community.', 'I was also Social Media Head for the Student Council.'],
    tags: ['Engineering', 'Cybersecurity', 'Leadership', 'Event management'], links: [['CSI SFIT', 'https://www.linkedin.com/company/69175506/']] },
  { id: 'aro', world: 'mumbai', s: 78, stamp: 'ARO Logistics', place: 'Mumbai, India', when: 'Summer 2023', title: 'ARO Logistics', sub: 'Web Developer', kind: 'experience',
    text: ['Developed and maintained responsive web interfaces, improving the site’s usability, functionality and cross-device compatibility.'],
    tags: ['HTML', 'CSS', 'JavaScript', 'Bootstrap', 'Responsive design'] },
  { id: 'cafe', world: 'mumbai', s: 101, stamp: 'Interests', place: 'An Irani café, Mumbai', title: 'Beyond the code', kind: 'about', sub: 'Interests',
    text: ['I’m always up for good coffee, cozy cafés and great conversations. I’m usually hunting for the perfect playlist too.', 'And I still think like a team captain, on and off the court.'],
    tags: ['Coffee', 'Music', 'Basketball'] },
  { id: 'cms', world: 'mumbai', s: 131, stamp: 'CMS Computers', place: 'Mumbai, India', when: 'Summer 2024', title: 'CMS Computers', sub: 'Data Engineer Trainee', kind: 'experience',
    text: ['Analyzed structured datasets with Python, SQL and exploratory data analysis to identify patterns and support insurance risk analysis.'],
    tags: ['Python', 'SQL', 'EDA'] },
  { id: 'certs', world: 'mumbai', s: 210, stamp: 'Certificates', place: 'Mumbai local', title: 'Certificates', sub: 'Six, pinned up on the platform', kind: 'certs', text: [] },
  { id: 'airport', world: 'mumbai', s: 284, stamp: 'BOM → EWR', place: 'Departures', title: 'Time to go', kind: 'gate',
    text: ['Moving from India to New Jersey for my master’s has been one of the biggest steps in my journey. It pushed me outside my comfort zone and helped me grow independently.', 'I packed light: one scarf, and every skill I had. Catch them on the way over.'] },

  { id: 'flight', world: 'flight', stamp: 'In the air', place: 'Somewhere over the ocean', title: 'The crossing', kind: 'flight',
    text: ['Every kite you caught is a skill that came along in the suitcase. You’ll see them again, a little larger, in Manhattan.'] },

  // New Jersey: graduate school and work
  { id: 'rutgers', world: 'jersey', s: 16, stamp: 'Rutgers', place: 'New Jersey, USA', when: 'Expected December 2026', title: 'Rutgers Business School', sub: 'M.S. in Information Technology & Analytics · GPA 3.6/4.0', kind: 'education', img: 'images/journey/rutgers.jpg', alt: 'Saumya looking out at the Statue of Liberty from a boat',
    cv: ['My master’s gives me the opportunity to connect technology with business.'], text: ['New country, new weather, new scarf. My master’s gave me the opportunity to connect technology with business.'],
    tags: ['Analytics', 'Business', 'AI'] },
  { id: 'ruassist', world: 'jersey', s: 40, stamp: 'RU Assistant', place: 'Project', title: 'RU Student Assistant', sub: 'An AI helper for Rutgers students', kind: 'project',
    text: ['Ask it a question about the university and it finds the answer in real Rutgers resources. It uses hybrid retrieval, pairing FAISS vector search with BM25 keyword search, behind a Streamlit interface.'],
    tags: ['Python', 'RAG', 'FAISS + BM25', 'Streamlit'], links: [['Try the assistant', 'https://llmprojectgroup3.streamlit.app/']] },
  { id: 'balanx', world: 'jersey', s: 64, stamp: 'BalanX Bio', place: 'Remote, USA', when: 'Aug – Sept 2026', title: 'BalanX Bio', sub: 'AI Intern, Genethra Team', kind: 'experience',
    text: ['Analyzed wearable and biomarker data workflows for an AI-driven digital twin platform.'],
    tags: ['AI', 'Python', 'Research'], tip: 'That hologram is your digital twin. Walk around and watch it copy you.' },
  { id: 'case', world: 'jersey', s: 90, stamp: 'Case Medical', place: 'New Jersey, USA', when: 'Sept 2026 – Present', title: 'Case Medical Inc.', sub: 'Data & Supply Chain Analyst', kind: 'experience',
    text: ['An industry client project analyzing purchasing patterns, order frequency and inventory behavior to find ways to improve procurement decisions.'],
    tags: ['Data analysis', 'Inventory optimization', 'Procurement analysis'] },
  { id: 'path', world: 'jersey', s: 134, stamp: 'PATH', place: 'Exchange Place, Jersey City', title: 'Under the Hudson', kind: 'path',
    text: ['Manhattan is right there across the water, and one short train ride away. Projects, skills and my résumé are on the other side.'] },

  // New York: projects, skills, résumé, contact
  { id: 'instasecure', world: 'newyork', s: 22, stamp: 'InstaSecure', place: 'Project', title: 'InstaSecure', sub: 'Computer vision for workplace safety', kind: 'project',
    text: ['A computer-vision system that uses YOLOv8 to detect personal protective equipment and support more efficient workplace safety monitoring.'],
    tags: ['Python', 'YOLOv8', 'Computer vision'], links: [['Read the research paper', 'https://drive.google.com/file/d/1ttbQVem9sl2ogXFuzNHzYytUx136nZJ9/view']], tip: 'The site camera is checking everyone for a helmet. Even you.' },
  { id: 'trado', world: 'newyork', s: 48, stamp: 'TradoCompanion', place: 'Project', title: 'TradoCompanion', sub: 'B2B marketplace · Second prize', kind: 'project',
    text: ['A B2B e-commerce and order-management platform built with Django and MySQL. It won second prize, and the research paper is on IEEE Xplore.'],
    tags: ['Django', 'MySQL', 'B2B'], links: [['Read the IEEE paper', 'https://ieeexplore.ieee.org/document/11069488'], ['View the code', 'https://github.com/ssaumz/TradoCompanion2']] },
  { id: 'skills', world: 'newyork', s: 78, stamp: 'Skills', place: 'Manhattan', title: 'Technical skills', sub: 'Up in lights', kind: 'skills', text: [] },
  { id: 'resume', world: 'newyork', s: 108, stamp: 'Résumé', place: 'The library, Manhattan', title: 'My résumé', sub: 'All of it on one page', kind: 'resume',
    text: ['If you have sixty seconds instead of sixty minutes, this is the page for you. Read it here, print it or save it as a PDF.'] },
  { id: 'contact', world: 'newyork', s: 150, side: -1, stamp: 'Say hello', place: 'The window', title: 'The next stop is yours', kind: 'contact',
    text: ['That’s New Jersey across the river, and Mumbai is a long way behind it. Thanks for walking all this way with me. If you’d like to talk about analytics, AI or a chance to work together, I’d love to hear from you.'] },
];

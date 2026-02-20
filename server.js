const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT       = 3000;
const QUIZZES_DIR = path.join(__dirname, 'quizzes');

// ── Seed quizzes directory ──────────────────────────────────────────────────
if (!fs.existsSync(QUIZZES_DIR)) {
  fs.mkdirSync(QUIZZES_DIR, { recursive: true });

  const sample = {
    id: 'sample',
    title: 'Sample Quiz',
    description: 'Demonstrates all four question types',
    questions: [
      {
        id: 'q1',
        type: 'multiple_choice',
        question: 'What is the capital of Japan?',
        options: ['Beijing', 'Seoul', 'Tokyo', 'Bangkok'],
        correct: 2,
        explanation: 'Tokyo has been the capital of Japan since 1869.'
      },
      {
        id: 'q2',
        type: 'true_false',
        question: 'The speed of light in a vacuum is approximately 300,000 km/s.',
        correct: true,
        explanation: 'More precisely it is 299,792,458 m/s.'
      },
      {
        id: 'q3',
        type: 'short_answer',
        question: 'What element has the chemical symbol "Au"?',
        correct: ['gold', 'au'],
        caseSensitive: false,
        explanation: '"Au" comes from the Latin word "Aurum", meaning gold.'
      },
      {
        id: 'q4',
        type: 'image',
        question: 'What country does this flag belong to?',
        image: 'https://upload.wikimedia.org/wikipedia/en/9/9e/Flag_of_Japan.svg',
        imageAlt: 'White flag with a red circle in the center',
        options: ['China', 'Japan', 'South Korea', 'Taiwan'],
        correct: 1,
        explanation: 'The Japanese flag (Hinomaru) features a red disc on white.'
      },
      {
        id: 'q5',
        type: 'multiple_choice',
        question: 'Which planet has the most known moons?',
        options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
        correct: 1,
        explanation: 'Saturn holds the record with over 140 confirmed moons.'
      },
      {
        id: 'q6',
        type: 'short_answer',
        question: 'In what year did the Berlin Wall fall?',
        correct: ['1989'],
        caseSensitive: false,
        explanation: 'The Berlin Wall fell on November 9, 1989.'
      }
    ]
  };

  fs.writeFileSync(
    path.join(QUIZZES_DIR, 'sample.json'),
    JSON.stringify(sample, null, 2)
  );

  console.log('✔ Created quizzes/sample.json');
}

// ── Helpers ─────────────────────────────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.css':  'text/css',
  '.json': 'application/json',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.ico':  'image/x-icon',
  '.webp': 'image/webp',
};

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function json(res, status, data) {
  cors(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

// ── Request handler ──────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const url  = new URL(req.url, `http://localhost:${PORT}`);
  const pname = url.pathname;

  // Preflight
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); res.end(); return; }

  // Root → index.html
  if (pname === '/' || pname === '/index.html')
    return serveFile(res, path.join(__dirname, 'index.html'));

  // GET /api/quizzes  →  list (metadata only, no questions)
  if (pname === '/api/quizzes') {
    fs.readdir(QUIZZES_DIR, (err, files) => {
      if (err) return json(res, 500, { error: 'Cannot read quizzes directory' });
      const list = [];
      for (const f of files.filter(f => f.endsWith('.json'))) {
        try {
          const q = JSON.parse(fs.readFileSync(path.join(QUIZZES_DIR, f), 'utf8'));
          list.push({
            id:            q.id || path.basename(f, '.json'),
            title:         q.title         || 'Untitled',
            description:   q.description   || '',
            questionCount: (q.questions || []).length,
            types:         [...new Set((q.questions || []).map(q => q.type))],
          });
        } catch (e) { console.warn(`Skipping ${f}: ${e.message}`); }
      }
      json(res, 200, list);
    });
    return;
  }

  // GET /api/quizzes/:id  →  full quiz
  const m = pname.match(/^\/api\/quizzes\/([a-zA-Z0-9_-]+)$/);
  if (m) {
    const fp = path.join(QUIZZES_DIR, `${m[1]}.json`);
    if (!fs.existsSync(fp)) return json(res, 404, { error: 'Quiz not found' });
    try { json(res, 200, JSON.parse(fs.readFileSync(fp, 'utf8'))); }
    catch (e) { json(res, 500, { error: e.message }); }
    return;
  }

  // Fallback static files from project root
  if (!pname.includes('..')) {
    const sp = path.join(__dirname, pname);
    if (fs.existsSync(sp) && fs.statSync(sp).isFile()) return serveFile(res, sp);
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`\n┌──────────────────────────────────┐`);
  console.log(`│  QuizForge  ·  localhost:${PORT}     │`);
  console.log(`├──────────────────────────────────┤`);
  console.log(`│  http://localhost:${PORT}            │`);
  console.log(`│  Quizzes folder: ./quizzes/      │`);
  console.log(`│  Ctrl+C to stop                  │`);
  console.log(`└──────────────────────────────────┘\n`);
  console.log('Add quizzes by dropping .json files into quizzes/');
  console.log('See quizzes/sample.json for the schema.\n');
});
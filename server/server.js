const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Simple sqlite DB in file
const dbFile = path.join(__dirname, 'assessment.db');
const db = new sqlite3.Database(dbFile);

// Initialize tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY,
    title TEXT,
    description TEXT,
    duration_minutes INTEGER
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS artifacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant_id INTEGER,
    task_id INTEGER,
    draft TEXT,
    submitted BOOLEAN DEFAULT 0,
    submitted_at DATETIME,
    saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(participant_id) REFERENCES participants(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS rubric_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant_id INTEGER,
    task_id INTEGER,
    domain1 INTEGER, domain2 INTEGER, domain3 INTEGER, domain4 INTEGER, domain5 INTEGER, domain6 INTEGER,
    placement_score INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(participant_id) REFERENCES participants(id)
  )`);

  // seed tasks if empty
  db.get("SELECT COUNT(*) as c FROM tasks", (err, row) => {
    if (err) console.error(err);
    if (row.c === 0) {
      const tasks = [
        [1, 'Prompt Challenge', 'Rescue a weak prompt on a live ADHA housing scenario', 15],
        [2, 'Judgment & Governance', 'Find the three flaws: accuracy, privacy, escalation', 10],
        [3, 'Guided Mini-Build', 'Configure the Tenant FAQ Helper from a spec card', 20]
      ];
      const stmt = db.prepare("INSERT INTO tasks(id,title,description,duration_minutes) VALUES (?,?,?,?)");
      tasks.forEach(t => stmt.run(t));
      stmt.finalize();
    }
  });
});

// API: tasks
app.get('/api/tasks', (req, res) => {
  db.all("SELECT * FROM tasks ORDER BY id", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API: create participant (or find existing by email)
app.post('/api/participants', (req, res) => {
  const { name, email } = req.body;
  const stmt = db.prepare("INSERT INTO participants (name,email) VALUES (?,?)");
  stmt.run([name,email], function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, name, email });
  });
});

// API: save draft / submit artifact
app.post('/api/participants/:pid/tasks/:tid/artifact', (req,res) => {
  const participant_id = parseInt(req.params.pid);
  const task_id = parseInt(req.params.tid);
  const { draft, submit } = req.body;
  if (submit) {
    const stmt = db.prepare(`INSERT INTO artifacts (participant_id, task_id, draft, submitted, submitted_at) VALUES (?,?,?,?,datetime('now'))`);
    stmt.run([participant_id, task_id, draft, 1], function(err){
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, submitted: true });
    });
  } else {
    const stmt = db.prepare(`INSERT INTO artifacts (participant_id, task_id, draft, submitted) VALUES (?,?,?,0)`);
    stmt.run([participant_id, task_id, draft], function(err){
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, saved: true });
    });
  }
});

// API: list participants with aggregated placement score (if rubric exists)
app.get('/api/participants', (req,res) => {
  const sql = `
    SELECT p.id, p.name, p.email,
      r.placement_score,
      (CASE WHEN r.placement_score IS NULL THEN 0 ELSE 1 END) as scored
    FROM participants p
    LEFT JOIN (
      SELECT participant_id, AVG(placement_score) as placement_score
      FROM rubric_scores
      GROUP BY participant_id
    ) r ON r.participant_id = p.id
    ORDER BY placement_score DESC NULLS LAST
  `;
  db.all(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API: get artifacts by participant
app.get('/api/participants/:pid/artifacts', (req,res) => {
  db.all("SELECT * FROM artifacts WHERE participant_id = ? ORDER BY task_id", [req.params.pid], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API: admin set rubric scores for a participant+task
app.post('/api/participants/:pid/tasks/:tid/rubric', (req,res) => {
  const pid = parseInt(req.params.pid);
  const tid = parseInt(req.params.tid);
  const d = req.body; // domain1..domain6
  const domainSum = [d.domain1,d.domain2,d.domain3,d.domain4,d.domain5,d.domain6].reduce((a,b)=>a+(b||0),0);
  const placement_score = Math.round(domainSum / 6);
  const stmt = db.prepare(`INSERT INTO rubric_scores (participant_id,task_id,domain1,domain2,domain3,domain4,domain5,domain6,placement_score) VALUES (?,?,?,?,?,?,?,?,?)`);
  stmt.run([pid, tid, d.domain1||0, d.domain2||0, d.domain3||0, d.domain4||0, d.domain5||0, d.domain6||0, placement_score], function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ok: true, placement_score });
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log('Server listening on', PORT));

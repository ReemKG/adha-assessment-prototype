# ADHA Assessment Prototype

This repository contains a minimal demo for the Knowledge Group | ADHA Practical Pre-Assessment.

Structure
- server/: Express + SQLite backend with API endpoints for tasks, participants, artifacts, and rubric scoring.
- public/: Static frontend (HTML/JS/CSS) implementing Participant and Admin views for demo purposes.

Run locally
1. Start backend
   cd server
   npm install
   npm start

2. Open the frontend
   Open public/index.html in a browser (or serve it from a static host such as Vercel/GitHub Pages).

Demo admin password: admin-demo

Notes
- This is a demo/prototype with synthetic scenarios and a simple equal-weight six-domain rubric.
- To deploy backend: Render, Heroku or similar. To deploy frontend: Vercel or GitHub Pages (point to the public/ folder or the repo root).

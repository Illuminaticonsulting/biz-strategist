/**
 * Biz Strategist — AI-Powered Business Strategy Agent
 *
 * Express server that serves the frontend and provides API endpoints
 * for AI-powered business strategy tools.
 */

require('dotenv').config();
const express = require('express');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const { strategyChat, runTool } = require('./ai-engine');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Data Directory ────────────────────────────────────
const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ─── Middleware ─────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// ─── Sessions Store (in-memory + file persistence) ─────
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
let sessions = {};

function loadSessions() {
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      sessions = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading sessions:', e.message);
    sessions = {};
  }
}

function saveSessions() {
  try {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
  } catch (e) {
    console.error('Error saving sessions:', e.message);
  }
}

loadSessions();

// ─── API: Create new session ───────────────────────────
app.post('/api/sessions', (req, res) => {
  const id = uuidv4();
  const { title } = req.body;
  sessions[id] = {
    id,
    title: title || 'New Strategy Session',
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveSessions();
  res.json(sessions[id]);
});

// ─── API: List sessions ────────────────────────────────
app.get('/api/sessions', (req, res) => {
  const list = Object.values(sessions)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map(s => ({
      id: s.id,
      title: s.title,
      messageCount: s.messages.length,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt
    }));
  res.json(list);
});

// ─── API: Get session ──────────────────────────────────
app.get('/api/sessions/:id', (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

// ─── API: Delete session ───────────────────────────────
app.delete('/api/sessions/:id', (req, res) => {
  if (!sessions[req.params.id]) return res.status(404).json({ error: 'Session not found' });
  delete sessions[req.params.id];
  saveSessions();
  res.json({ ok: true });
});

// ─── API: Rename session ───────────────────────────────
app.patch('/api/sessions/:id', (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (req.body.title) session.title = req.body.title;
  session.updatedAt = new Date().toISOString();
  saveSessions();
  res.json(session);
});

// ─── API: Chat (send message, get AI response) ────────
app.post('/api/sessions/:id/chat', async (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const { message } = req.body;
  if (!message || !message.trim()) return res.status(400).json({ error: 'Message required' });

  // Add user message
  session.messages.push({
    role: 'user',
    content: message.trim(),
    timestamp: new Date().toISOString()
  });

  try {
    // Get AI response
    const aiResponse = await strategyChat(session.messages);

    // Add assistant message
    session.messages.push({
      role: 'assistant',
      content: aiResponse,
      timestamp: new Date().toISOString()
    });

    session.updatedAt = new Date().toISOString();

    // Auto-title the session from first message
    if (session.messages.length === 2 && session.title === 'New Strategy Session') {
      const firstMsg = message.trim();
      session.title = firstMsg.length > 60 ? firstMsg.substring(0, 57) + '...' : firstMsg;
    }

    saveSessions();
    res.json({ response: aiResponse });
  } catch (err) {
    console.error('AI Error:', err.message);
    res.status(500).json({ error: 'AI engine error: ' + err.message });
  }
});

// ─── API: Run Strategy Tool ────────────────────────────
app.post('/api/tools/:tool', async (req, res) => {
  const { tool } = req.params;
  const { input, sessionId } = req.body;

  if (!input || !input.trim()) return res.status(400).json({ error: 'Input required' });

  try {
    const result = await runTool(tool, input.trim());

    // If a session is provided, add the tool result to it
    if (sessionId && sessions[sessionId]) {
      const session = sessions[sessionId];
      session.messages.push({
        role: 'user',
        content: `[Tool: ${tool}] ${input.trim()}`,
        timestamp: new Date().toISOString()
      });
      session.messages.push({
        role: 'assistant',
        content: result,
        timestamp: new Date().toISOString()
      });
      session.updatedAt = new Date().toISOString();
      saveSessions();
    }

    res.json({ result });
  } catch (err) {
    console.error('Tool Error:', err.message);
    res.status(500).json({ error: 'Tool error: ' + err.message });
  }
});

// ─── API: Health Check ─────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    apiConfigured: !!process.env.OPENAI_API_KEY,
    model: process.env.AI_MODEL || 'gpt-4o',
    sessions: Object.keys(sessions).length
  });
});

// ─── Catch-all: serve index.html ───────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ─── Start Server ──────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  🧠 Biz Strategist AI Agent`);
  console.log(`  ─────────────────────────`);
  console.log(`  Running at: http://localhost:${PORT}`);
  console.log(`  API Key:    ${process.env.OPENAI_API_KEY ? '✓ Configured' : '✗ Missing (set OPENAI_API_KEY in .env)'}`);
  console.log(`  Model:      ${process.env.AI_MODEL || 'gpt-4o'}`);
  console.log('');
});

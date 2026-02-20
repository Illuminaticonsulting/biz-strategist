/**
 * Biz Strategist — Frontend Application
 *
 * Handles chat interface, session management, strategy tools,
 * and Markdown rendering.
 */
(function() {
  'use strict';

  // ─── DOM Elements ──────────────────────────────────────
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebarClose = document.getElementById('sidebar-close');
  const newSessionBtn = document.getElementById('new-session-btn');
  const sessionsList = document.getElementById('sessions-list');
  const welcomeScreen = document.getElementById('welcome-screen');
  const chatArea = document.getElementById('chat-area');
  const messagesDiv = document.getElementById('messages');
  const messageInput = document.getElementById('message-input');
  const sendBtn = document.getElementById('send-btn');
  const exportBtn = document.getElementById('export-btn');
  const topbarTitle = document.getElementById('topbar-title');
  const apiStatus = document.getElementById('api-status');
  const toolModal = document.getElementById('tool-modal');
  const toolModalTitle = document.getElementById('tool-modal-title');
  const toolModalDesc = document.getElementById('tool-modal-desc');
  const toolModalClose = document.getElementById('tool-modal-close');
  const toolInput = document.getElementById('tool-input');
  const toolRunBtn = document.getElementById('tool-run-btn');
  const toolResult = document.getElementById('tool-result');

  // ─── State ─────────────────────────────────────────────
  let currentSessionId = null;
  let sessions = [];
  let isLoading = false;
  let currentTool = null;

  // ─── Tool Metadata ────────────────────────────────────
  const TOOLS = {
    'swot': {
      name: 'SWOT Analysis',
      icon: '🎯',
      desc: 'Enter your business name/idea and get a comprehensive Strengths, Weaknesses, Opportunities, and Threats analysis.',
      placeholder: 'e.g., "A mobile app that connects local farmers directly with consumers for fresh produce delivery"'
    },
    'business-model': {
      name: 'Business Model Canvas',
      icon: '📐',
      desc: 'Describe your business and get a complete Business Model Canvas with all 9 building blocks.',
      placeholder: 'e.g., "An online marketplace for handmade furniture connecting artisans with buyers"'
    },
    'competitive': {
      name: 'Competitive Analysis',
      icon: '⚔️',
      desc: 'Enter your business/industry and get a competitive landscape analysis with Porter\'s Five Forces.',
      placeholder: 'e.g., "Cloud-based accounting software for small businesses competing with QuickBooks"'
    },
    'financial': {
      name: 'Financial Projections',
      icon: '📊',
      desc: 'Describe your business model and get 3-year revenue projections, cost analysis, and key metrics.',
      placeholder: 'e.g., "SaaS platform charging $49/mo, targeting 10K users in year 1, 15% monthly churn"'
    },
    'market-size': {
      name: 'Market Sizing (TAM/SAM/SOM)',
      icon: '🌍',
      desc: 'Enter your market/industry and get Total Addressable Market calculations.',
      placeholder: 'e.g., "Online pet food delivery market in the United States"'
    },
    'elevator-pitch': {
      name: 'Elevator Pitch Generator',
      icon: '🎤',
      desc: 'Describe your business and get 30-second, 60-second, and email versions of your pitch.',
      placeholder: 'e.g., "AI-powered hiring platform that reduces time-to-hire by 60% for mid-size companies"'
    },
    'go-to-market': {
      name: 'Go-To-Market Strategy',
      icon: '🚀',
      desc: 'Enter your product/business and get a complete GTM plan with channels, pricing, and launch timeline.',
      placeholder: 'e.g., "B2B project management tool launching in Q2, targeting marketing agencies"'
    },
    'risk-assessment': {
      name: 'Risk Assessment',
      icon: '⚠️',
      desc: 'Describe your venture and get a comprehensive risk matrix with mitigation strategies.',
      placeholder: 'e.g., "Opening a chain of co-working spaces in 3 cities with $500K initial investment"'
    }
  };

  // ─── Simple Markdown to HTML ──────────────────────────
  function renderMarkdown(text) {
    if (!text) return '';

    let html = text
      // Escape HTML
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

      // Headers
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')

      // Bold and italic
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')

      // Code blocks
      .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')

      // Horizontal rules
      .replace(/^---$/gm, '<hr>')

      // Tables
      .replace(/^\|(.+)\|$/gm, function(match, content) {
        const cells = content.split('|').map(c => c.trim());
        const isHeader = cells.every(c => /^[-:]+$/.test(c));
        if (isHeader) return '<!--table-sep-->';
        const tag = 'td';
        const row = cells.map(c => `<${tag}>${c}</${tag}>`).join('');
        return `<tr>${row}</tr>`;
      });

    // Wrap table rows
    html = html.replace(/((?:<tr>.*<\/tr>\n?)+)/g, function(match) {
      const cleaned = match.replace(/<!--table-sep-->\n?/g, '');
      if (!cleaned.trim()) return '';
      // Make first row header
      const rows = cleaned.trim().split('\n').filter(r => r.trim());
      if (rows.length > 0) {
        rows[0] = rows[0].replace(/<td>/g, '<th>').replace(/<\/td>/g, '</th>');
      }
      return `<div class="table-wrap"><table>${rows.join('\n')}</table></div>`;
    });

    // Clean up leftover table separators
    html = html.replace(/<!--table-sep-->\n?/g, '');

    // Lists (unordered)
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');

    // Numbered lists
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

    // Paragraphs
    html = html.replace(/\n\n+/g, '</p><p>');
    html = '<p>' + html + '</p>';

    // Cleanup
    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p>(<h[1-3]>)/g, '$1');
    html = html.replace(/(<\/h[1-3]>)<\/p>/g, '$1');
    html = html.replace(/<p>(<ul>)/g, '$1');
    html = html.replace(/(<\/ul>)<\/p>/g, '$1');
    html = html.replace(/<p>(<div class="table-wrap">)/g, '$1');
    html = html.replace(/(<\/div>)<\/p>/g, '$1');
    html = html.replace(/<p>(<pre>)/g, '$1');
    html = html.replace(/(<\/pre>)<\/p>/g, '$1');
    html = html.replace(/<p>(<hr>)<\/p>/g, '$1');

    return html;
  }

  // ─── API Helpers ──────────────────────────────────────
  async function apiGet(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  }

  async function apiPost(url, data) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `API error: ${res.status}`);
    }
    return res.json();
  }

  async function apiDelete(url) {
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  }

  async function apiPatch(url, data) {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  }

  // ─── Check API Health ─────────────────────────────────
  async function checkHealth() {
    try {
      const data = await apiGet('/api/health');
      const dot = apiStatus.querySelector('.status-dot');
      const text = apiStatus.querySelector('span:last-child');
      if (data.apiConfigured) {
        dot.classList.add('online');
        text.textContent = `${data.model} ready`;
      } else {
        dot.classList.add('offline');
        text.textContent = 'API key missing';
      }
    } catch {
      const dot = apiStatus.querySelector('.status-dot');
      const text = apiStatus.querySelector('span:last-child');
      dot.classList.add('offline');
      text.textContent = 'Server offline';
    }
  }

  // ─── Load Sessions ────────────────────────────────────
  async function loadSessions() {
    try {
      sessions = await apiGet('/api/sessions');
      renderSessionsList();
    } catch {
      sessions = [];
    }
  }

  function renderSessionsList() {
    if (sessions.length === 0) {
      sessionsList.innerHTML = '<p class="empty-state">No sessions yet</p>';
      return;
    }

    sessionsList.innerHTML = sessions.map(s => `
      <div class="session-item ${s.id === currentSessionId ? 'active' : ''}" data-id="${s.id}">
        <div class="session-info">
          <span class="session-title">${escapeHtml(s.title)}</span>
          <span class="session-meta">${s.messageCount} messages</span>
        </div>
        <button class="session-delete" data-id="${s.id}" title="Delete">🗑️</button>
      </div>
    `).join('');

    // Click handlers
    sessionsList.querySelectorAll('.session-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.closest('.session-delete')) return;
        openSession(item.dataset.id);
      });
    });

    sessionsList.querySelectorAll('.session-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm('Delete this session?')) {
          await apiDelete(`/api/sessions/${btn.dataset.id}`);
          if (currentSessionId === btn.dataset.id) {
            currentSessionId = null;
            showWelcome();
          }
          loadSessions();
        }
      });
    });
  }

  // ─── Open Session ─────────────────────────────────────
  async function openSession(id) {
    try {
      const session = await apiGet(`/api/sessions/${id}`);
      currentSessionId = session.id;
      showChat();
      topbarTitle.textContent = session.title;
      exportBtn.style.display = session.messages.length > 0 ? 'block' : 'none';

      messagesDiv.innerHTML = '';
      session.messages.forEach(m => {
        appendMessage(m.role, m.content, false);
      });

      scrollToBottom();
      renderSessionsList();
      closeSidebar();
    } catch (err) {
      alert('Failed to load session: ' + err.message);
    }
  }

  // ─── Create New Session ───────────────────────────────
  async function createSession(title) {
    try {
      const session = await apiPost('/api/sessions', { title: title || 'New Strategy Session' });
      currentSessionId = session.id;
      showChat();
      topbarTitle.textContent = session.title;
      exportBtn.style.display = 'none';
      messagesDiv.innerHTML = '';
      await loadSessions();
      closeSidebar();
      return session;
    } catch (err) {
      alert('Failed to create session: ' + err.message);
    }
  }

  // ─── Show/Hide Views ─────────────────────────────────
  function showWelcome() {
    welcomeScreen.style.display = 'flex';
    chatArea.style.display = 'none';
    topbarTitle.textContent = 'Biz Strategist';
    exportBtn.style.display = 'none';
    currentSessionId = null;
    renderSessionsList();
  }

  function showChat() {
    welcomeScreen.style.display = 'none';
    chatArea.style.display = 'flex';
  }

  // ─── Send Message ─────────────────────────────────────
  async function sendMessage(text) {
    if (!text.trim() || isLoading) return;

    // Create session if none exists
    if (!currentSessionId) {
      await createSession();
    }

    isLoading = true;
    sendBtn.disabled = true;
    messageInput.value = '';
    autoResizeInput();

    // Add user message
    appendMessage('user', text);

    // Add loading indicator
    const loadingEl = appendMessage('assistant', '', true);

    try {
      const data = await apiPost(`/api/sessions/${currentSessionId}/chat`, { message: text });
      loadingEl.remove();
      appendMessage('assistant', data.response);
      exportBtn.style.display = 'block';
      await loadSessions();
    } catch (err) {
      loadingEl.remove();
      appendMessage('error', 'Error: ' + err.message);
    }

    isLoading = false;
    sendBtn.disabled = false;
    messageInput.focus();
    scrollToBottom();
  }

  // ─── Append Message to Chat ───────────────────────────
  function appendMessage(role, content, isLoading = false) {
    const msg = document.createElement('div');
    msg.className = `message message-${role}`;

    if (isLoading) {
      msg.innerHTML = `
        <div class="message-avatar">${role === 'assistant' ? '🧠' : '👤'}</div>
        <div class="message-content">
          <div class="typing-indicator">
            <span></span><span></span><span></span>
          </div>
        </div>
      `;
    } else {
      const avatar = role === 'user' ? '👤' : role === 'error' ? '❌' : '🧠';
      const rendered = role === 'error' ? `<p class="error-text">${escapeHtml(content)}</p>` : renderMarkdown(content);
      msg.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">${rendered}</div>
      `;
    }

    messagesDiv.appendChild(msg);
    scrollToBottom();
    return msg;
  }

  // ─── Tool Modal ───────────────────────────────────────
  function openToolModal(toolName) {
    const tool = TOOLS[toolName];
    if (!tool) return;

    currentTool = toolName;
    toolModalTitle.textContent = `${tool.icon} ${tool.name}`;
    toolModalDesc.textContent = tool.desc;
    toolInput.placeholder = tool.placeholder;
    toolInput.value = '';
    toolResult.style.display = 'none';
    toolResult.innerHTML = '';
    toolRunBtn.textContent = 'Run Analysis';
    toolRunBtn.disabled = false;
    toolModal.style.display = 'flex';
    toolInput.focus();
  }

  function closeToolModal() {
    toolModal.style.display = 'none';
    currentTool = null;
  }

  async function runToolAnalysis() {
    const input = toolInput.value.trim();
    if (!input || !currentTool) return;

    toolRunBtn.textContent = 'Analyzing...';
    toolRunBtn.disabled = true;

    try {
      // Create session if needed
      if (!currentSessionId) {
        await createSession();
      }

      const data = await apiPost(`/api/tools/${currentTool}`, {
        input,
        sessionId: currentSessionId
      });

      toolResult.innerHTML = renderMarkdown(data.result);
      toolResult.style.display = 'block';
      toolRunBtn.textContent = 'Run Again';
      toolRunBtn.disabled = false;

      // Also show in chat
      showChat();
      appendMessage('user', `[${TOOLS[currentTool].name}] ${input}`);
      appendMessage('assistant', data.result);
      exportBtn.style.display = 'block';
      await loadSessions();
    } catch (err) {
      toolResult.innerHTML = `<p class="error-text">Error: ${escapeHtml(err.message)}</p>`;
      toolResult.style.display = 'block';
      toolRunBtn.textContent = 'Try Again';
      toolRunBtn.disabled = false;
    }
  }

  // ─── Export Chat ──────────────────────────────────────
  function exportChat() {
    if (!currentSessionId) return;

    const messages = messagesDiv.querySelectorAll('.message');
    let text = `# Biz Strategist — Strategy Session\nExported: ${new Date().toLocaleString()}\n\n---\n\n`;

    messages.forEach(msg => {
      const role = msg.classList.contains('message-user') ? 'You' : 'Biz Strategist';
      const content = msg.querySelector('.message-content').textContent;
      text += `## ${role}\n${content}\n\n---\n\n`;
    });

    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `strategy-session-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ─── Utilities ────────────────────────────────────────
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function scrollToBottom() {
    setTimeout(() => {
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }, 50);
  }

  function autoResizeInput() {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 150) + 'px';
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
  }

  // ─── Event Listeners ─────────────────────────────────
  // Sidebar toggle
  sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('open'));
  sidebarClose.addEventListener('click', closeSidebar);

  // New session
  newSessionBtn.addEventListener('click', () => {
    createSession();
  });

  // Send message
  sendBtn.addEventListener('click', () => sendMessage(messageInput.value));

  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(messageInput.value);
    }
  });

  messageInput.addEventListener('input', () => {
    sendBtn.disabled = !messageInput.value.trim();
    autoResizeInput();
  });

  // Export
  exportBtn.addEventListener('click', exportChat);

  // Tool buttons (sidebar)
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openToolModal(btn.dataset.tool);
      closeSidebar();
    });
  });

  // Tool modal
  toolModalClose.addEventListener('click', closeToolModal);
  toolRunBtn.addEventListener('click', runToolAnalysis);
  toolModal.addEventListener('click', (e) => {
    if (e.target === toolModal) closeToolModal();
  });
  toolInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runToolAnalysis();
    }
  });

  // Welcome card clicks
  document.querySelectorAll('.welcome-card').forEach(card => {
    card.addEventListener('click', () => {
      const action = card.dataset.action;
      if (action === 'chat') {
        createSession();
        messageInput.focus();
      } else {
        openToolModal(action);
      }
    });
  });

  // Example prompts
  document.querySelectorAll('.example-prompt').forEach(btn => {
    btn.addEventListener('click', async () => {
      const prompt = btn.dataset.prompt;
      if (!currentSessionId) await createSession();
      messageInput.value = prompt;
      sendBtn.disabled = false;
      sendMessage(prompt);
    });
  });

  // Click outside sidebar to close (mobile)
  document.addEventListener('click', (e) => {
    if (sidebar.classList.contains('open') &&
        !sidebar.contains(e.target) &&
        !sidebarToggle.contains(e.target)) {
      closeSidebar();
    }
  });

  // ─── Init ─────────────────────────────────────────────
  checkHealth();
  loadSessions();
  messageInput.focus();

})();

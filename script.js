const chatBox   = document.getElementById('chatBox');
const userInput = document.getElementById('userInput');
const sendBtn   = document.getElementById('sendBtn');
const isFlaskOrigin =
  (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
  (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
  window.location.port === '5000';

// VS Code Show Preview uses a webview origin, so default to local Flask there.
const apiBase = isFlaskOrigin ? window.location.origin : 'http://127.0.0.1:5000';

function scrollBottom() { chatBox.scrollTop = chatBox.scrollHeight; }

function addMessage(text, type, extra = {}) {
  const msg = document.createElement('div');
  msg.className = `message ${type}`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = type === 'bot' ? '🤖' : '🧑';

  const content = document.createElement('div');
  content.className = 'msg-content';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  content.appendChild(bubble);

  if (type === 'bot' && extra.matched_question) {
    const matched = document.createElement('div');
    matched.className = 'matched-q';
    matched.textContent = `Matched: "${extra.matched_question}"`;
    content.appendChild(matched);

    if (extra.confidence) {
      const barWrap = document.createElement('div');
      barWrap.className = 'confidence-bar';
      const fill = document.createElement('div');
      fill.className = 'confidence-fill';
      fill.style.width = '0%';
      barWrap.appendChild(fill);
      content.appendChild(barWrap);
      setTimeout(() => { fill.style.width = extra.confidence + '%'; }, 100);
    }
  }

  msg.appendChild(avatar);
  msg.appendChild(content);
  chatBox.appendChild(msg);
  scrollBottom();
}

function showTyping() {
  const typing = document.createElement('div');
  typing.className = 'message bot';
  typing.id = 'typingIndicator';
  typing.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="typing"><span></span><span></span><span></span></div>
  `;
  chatBox.appendChild(typing);
  scrollBottom();
}

function removeTyping() {
  const t = document.getElementById('typingIndicator');
  if (t) t.remove();
}

async function sendMessage(text) {
  const msg = text || userInput.value.trim();
  if (!msg) return;

  addMessage(msg, 'user');
  userInput.value = '';
  sendBtn.disabled = true;
  showTyping();

  try {
    const res = await fetch(`${apiBase}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg })
    });

    if (!res.ok) {
      throw new Error(`Request failed with status ${res.status}`);
    }

    const data = await res.json();
    removeTyping();
    addMessage(data.answer, 'bot', {
      matched_question: data.matched_question,
      confidence: data.confidence
    });
  } catch (err) {
    removeTyping();
    addMessage('Cannot reach chatbot server. Start app.py and open http://127.0.0.1:5000 in your browser.', 'bot');
  } finally {
    sendBtn.disabled = false;
    userInput.focus();
  }
}

function askSuggestion(btn) { sendMessage(btn.textContent); }

sendBtn.addEventListener('click', () => sendMessage());
userInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });
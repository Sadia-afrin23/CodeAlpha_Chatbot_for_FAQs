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
    matched.textContent = 'Matched question:';
    content.appendChild(matched);

    const matchedButton = document.createElement('button');
    matchedButton.type = 'button';
    matchedButton.className = 'matched-question-chip';
    matchedButton.textContent = extra.matched_question;
    matchedButton.addEventListener('click', () => queueQuestion(extra.matched_question));
    content.appendChild(matchedButton);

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

function queueQuestion(question) {
  userInput.value = question;
  userInput.focus();
  window.setTimeout(() => sendMessage(question), 120);
}

function renderSuggestionChips(questions) {
  const chipsWrap = document.getElementById('suggestionChips');
  if (!chipsWrap) return;

  const topFive = (questions || []).slice(0, 5);
  chipsWrap.innerHTML = '';

  if (!topFive.length) {
    chipsWrap.innerHTML = '<div class="suggestion-loading">No suggestions available.</div>';
    return;
  }

  topFive.forEach((question) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = question;
    chip.addEventListener('click', () => queueQuestion(question));
    chipsWrap.appendChild(chip);
  });
}

async function loadSuggestions() {
  try {
    const res = await fetch(`${apiBase}/faqs`);
    if (!res.ok) throw new Error(`Request failed with status ${res.status}`);

    const data = await res.json();
    renderSuggestionChips(data.questions);
  } catch (err) {
    renderSuggestionChips([
      "What's your return policy?",
      'How long does shipping take?',
      'How do I track my order?',
      'What payment methods do you accept?',
      'How do I reset my password?'
    ]);
  }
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

function askSuggestion(btn) { queueQuestion(btn.textContent); }

sendBtn.addEventListener('click', () => sendMessage());
userInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });
loadSuggestions();
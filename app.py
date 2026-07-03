from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
import nltk
import string
from urllib import request as urlrequest
from urllib.error import URLError, HTTPError
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

nltk.download('punkt', quiet=True)
nltk.download('stopwords', quiet=True)
nltk.download('wordnet', quiet=True)
nltk.download('punkt_tab', quiet=True)

from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer

# Serve files directly from project root (index.html, script.js, style.css).
app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

lemmatizer = WordNetLemmatizer()
stop_words = set(stopwords.words('english'))

def preprocess(text):
    text = text.lower()
    text = text.translate(str.maketrans('', '', string.punctuation))
    tokens = nltk.word_tokenize(text)
    tokens = [lemmatizer.lemmatize(t) for t in tokens if t not in stop_words]
    return ' '.join(tokens)

def normalize_question(text):
    text = text.lower().strip()
    text = text.translate(str.maketrans('', '', string.punctuation))
    return ' '.join(text.split())

import json, os

load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

LOW_CONFIDENCE_THRESHOLD = float(os.getenv('LOW_CONFIDENCE_THRESHOLD', '0.35'))

faq_file = os.path.join(os.path.dirname(__file__), 'faqs.json')
with open(faq_file, encoding='utf-8-sig') as f:
    raw_faq_data = f.read().strip()

if not raw_faq_data:
    raise ValueError('faqs.json is empty. Add at least one FAQ item.')

faqs = json.loads(raw_faq_data)
faq_lookup = {normalize_question(item['question']): item for item in faqs}

faq_questions = [faq['question'] for faq in faqs]
processed_questions = [preprocess(q) for q in faq_questions]

vectorizer = TfidfVectorizer()
tfidf_matrix = vectorizer.fit_transform(processed_questions)

def find_best_match(user_input):
    processed_input = preprocess(user_input)
    input_vector = vectorizer.transform([processed_input])
    similarities = cosine_similarity(input_vector, tfidf_matrix)[0]
    best_idx = np.argmax(similarities)
    best_score = similarities[best_idx]
    return faqs[best_idx], float(best_score)

def handle_small_talk(user_input):
    text = user_input.lower().strip()
    words = set(text.split())

    if 'assalamu alaikum' in text:
        return 'Hello! Ask me anything about orders, shipping, returns, payment, account, or support.'
    if any(greet in words for greet in ['hi', 'hello', 'hey', 'salam']):
        return 'Hello! Ask me anything about orders, shipping, returns, payment, account, or support.'
    if any(t in text for t in ['how are you', 'how r you', 'kemon acho', 'kemon aso']):
        return "I'm doing great, thanks for asking! How can I help you today?"
    if any(t in text for t in ['thanks', 'thank you', 'thx']):
        return "You're welcome! Feel free to ask another question."
    if any(t in text for t in ['who are you', 'your name', 'what are you']):
        return "I'm your FAQ Assistant. I answer questions about this store's services and policies."
    return None

def get_llm_settings():
    llm_api_key = (os.getenv('LLM_API_KEY') or os.getenv('OPENAI_API_KEY') or '').strip()
    llm_api_url = os.getenv('LLM_API_URL', 'https://api.openai.com/v1/chat/completions').strip()
    llm_model = os.getenv('LLM_MODEL', 'gpt-4o-mini').strip()
    return llm_api_key, llm_api_url, llm_model

def get_general_ai_answer(user_input):
    llm_api_key, llm_api_url, llm_model = get_llm_settings()
    if not llm_api_key:
        return None

    faq_context = '\n'.join([f"Q: {item['question']}\nA: {item['answer']}" for item in faqs])
    payload = {
        'model': llm_model,
        'temperature': 0.4,
        'messages': [
            {
                'role': 'system',
                'content': (
                    'You are a helpful assistant. Use the FAQ context when relevant. '
                    'If user asks beyond FAQ, still answer helpfully and clearly. '
                    'Keep answers concise and plain.'
                )
            },
            {
                'role': 'system',
                'content': f'FAQ context:\n{faq_context}'
            },
            {
                'role': 'user',
                'content': user_input
            }
        ]
    }

    req = urlrequest.Request(
        llm_api_url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {llm_api_key}'
        },
        method='POST'
    )

    try:
        with urlrequest.urlopen(req, timeout=20) as res:
            body = res.read().decode('utf-8')
            data = json.loads(body)
            return data['choices'][0]['message']['content'].strip()
    except (HTTPError, URLError, TimeoutError, KeyError, IndexError, json.JSONDecodeError):
        return None

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/faqs', methods=['GET'])
def faq_questions_endpoint():
    return jsonify({
        'questions': [faq['question'] for faq in faqs]
    })

@app.route('/chat', methods=['POST'])
def chat():
    data = request.get_json(silent=True) or {}
    user_message = data.get('message', '').strip()
    if not user_message:
        return jsonify({'answer': 'Please type a question!'})

    small_talk_reply = handle_small_talk(user_message)
    if small_talk_reply is not None:
        return jsonify({
            'answer': small_talk_reply,
            'confidence': 100
        })

    normalized_user_question = normalize_question(user_message)
    if normalized_user_question in faq_lookup:
        exact_faq = faq_lookup[normalized_user_question]
        return jsonify({
            'answer': exact_faq['answer'],
            'matched_question': exact_faq['question'],
            'confidence': 100,
            'source': 'faq-exact'
        })

    faq, score = find_best_match(user_message)

    if score < LOW_CONFIDENCE_THRESHOLD:
        llm_api_key, _, _ = get_llm_settings()
        if not llm_api_key:
            return jsonify({
                'answer': (
                    "Real AI reply is OFF because no API key is set (LLM_API_KEY or OPENAI_API_KEY). "
                    "Set your API key in .env and restart app.py, then I can answer general topics too."
                ),
                'matched_question': faq['question'],
                'confidence': round(score * 100, 1),
                'source': 'no-api-key'
            })

        ai_answer = get_general_ai_answer(user_message)
        if ai_answer:
            return jsonify({
                'answer': ai_answer,
                'matched_question': faq['question'],
                'confidence': round(score * 100, 1),
                'source': 'ai'
            })

        return jsonify({
            'answer': f"I don't have an exact match for that, but this is the closest helpful answer: {faq['answer']}",
            'matched_question': faq['question'],
            'confidence': round(score * 100, 1),
            'source': 'faq-fallback'
        })

    return jsonify({
        'answer': faq['answer'],
        'matched_question': faq['question'],
        'confidence': round(score * 100, 1),
        'source': 'faq'
    })

if __name__ == '__main__':
    app.run(debug=True)
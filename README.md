# 🤖 FAQ Chatbot

A simple FAQ chatbot built with Flask, HTML, CSS, and JavaScript.

## Features

- FAQ-based answers from `faqs.json`
- Top 5 suggested questions loaded dynamically
- Click a question to fill the input and auto-send it
- Exact question matching and similar-question matching
- Optional AI fallback if an API key is configured
- Responsive one-screen UI

## Project Files

- `app.py`
- `faqs.json`
- `index.html`
- `script.js`
- `style.css`
- `requirements.txt`

## Requirements

- Python 3.10+
- Flask
- Flask-CORS
- NLTK
- scikit-learn
- numpy
- python-dotenv

## Setup

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Configure environment variables

Create a `.env` file or copy from `.env.example`:

```env
OPENAI_API_KEY=your_api_key_here
LLM_MODEL=gpt-4o-mini
LLM_API_URL=https://api.openai.com/v1/chat/completions
LOW_CONFIDENCE_THRESHOLD=0.35
```

If you do not set an API key, the chatbot will still work with FAQ answers only.

### 3. Run the app

```bash
python app.py
```

Open:

```text
http://127.0.0.1:5000
```

## How It Works

- The backend reads FAQ data from `faqs.json`
- The frontend shows the first 5 questions as suggestions
- Clicking a suggestion fills the input box and sends it automatically
- Exact FAQ matches are returned first
- Similar questions are matched next
- If no close match is found, the optional AI fallback is used when configured

## Editing FAQs

Edit `faqs.json` to change questions and answers.  
The first 5 questions in the file appear in the suggestion section.

## Notes

- Do not commit `.env`
- Do not commit `.venv/`
- Keep `.env.example` in the repo as a safe template
- Restart the Flask server after editing `faqs.json`

## License

For learning and demo purposes.

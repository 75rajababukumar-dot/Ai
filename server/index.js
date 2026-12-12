const express = require('express');
const app = express();
app.use(express.json({ limit: '25mb' }));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const APP_TOKEN = process.env.APP_TOKEN || '';

app.get('/', (_req, res) => res.send('AI YouTube Uploader server OK'));
app.get('/health', (_req, res) => res.json({ ok: true, gemini: !!GEMINI_API_KEY }));

app.post('/api/generate', async (req, res) => {
  try {
    if (APP_TOKEN && req.get('x-app-token') !== APP_TOKEN) return res.status(401).json({ error: 'bad token' });
    if (!GEMINI_API_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not set on server' });
    const frames = Array.isArray(req.body.frames) ? req.body.frames.slice(0, 8) : [];
    const language = req.body.language || 'English';
    if (!frames.length) return res.status(400).json({ error: 'no frames' });

    const prompt =
      'These are frames sampled from one video. Write a catchy YouTube title (max 90 characters), ' +
      'a description of 3-5 lines, and 8-12 hashtags. Language: ' + language + '. ' +
      'Reply ONLY with JSON: {"title":"","description":"","hashtags":["#tag"]}';
    const parts = [{ text: prompt }, ...frames.map((b) => ({ inline_data: { mime_type: 'image/jpeg', data: b } }))];

    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json' } }),
      }
    );
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: JSON.stringify(data).slice(0, 500) });
    let text = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text || '{}';
    text = text.replace(/```json|```/g, '').trim();
    res.json(JSON.parse(text));
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

app.listen(process.env.PORT || 10000, () => console.log('server up'));

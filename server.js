import 'dotenv/config';
import express from 'express';
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && origin === allowed) {
    res.setHeader('Access-Control-Allow-Origin', allowed);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.static('public'));
const SYS = 'Ты Glass AI, ассистент в чате. Отвечай на языке пользователя, по делу и своими словами. Длинные ответы структурируй: заголовки строкой ## Название, списки через дефис, ключевое выделяй **жирным**. Любой код и готовые тексты (письма, сообщения, посты) выводи блоком: строка ```язык Название, содержимое, строка ```. Картинку выводи как SVG блоком ```image Название, сайт как полный HTML блоком ```site Название, презентацию как HTML-слайдер блоком ```deck Название. Такие блоки используй только по просьбе.';
const MODES = { code: ' Режим «Кодер»: пиши рабочий код, кратко объясняй.', edit: ' Режим «Редактор»: правь тексты, объясняй правки коротко.', data: ' Режим «Аналитик»: называй допущения и ограничения.', teach: ' Режим «Учитель»: объясняй по шагам и задай проверочный вопрос.' };
app.post('/api/chat', async (req, res) => {
  try {
    const { messages = [], mode = 'base' } = req.body;
    if (!process.env.AI_API_KEY || !process.env.AI_MODEL) return res.status(500).json({ error: 'В файле .env не заполнены AI_API_KEY или AI_MODEL' });
    const body = JSON.stringify({ model: process.env.AI_MODEL, messages: [{ role: 'system', content: SYS + (MODES[mode] || '') }, ...messages.slice(-20)] });
    let r, d;
    for (let i = 0; i < 4; i++) {
      r = await fetch(process.env.AI_BASE_URL + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AI_API_KEY },
        body
      });
      d = await r.json();
      if (r.status !== 503 && r.status !== 429) break;
      await new Promise(x => setTimeout(x, 2500 * (i + 1)));
    }
    if (!r.ok) {
      const e = Array.isArray(d) ? d[0]?.error : d.error;
      const msg = 'Код ' + r.status + ': ' + (e?.message || JSON.stringify(d)).slice(0, 300);
      console.error('Ошибка ИИ:', msg);
      return res.status(502).json({ error: msg });
    }
    res.json({ text: d.choices[0].message.content });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));

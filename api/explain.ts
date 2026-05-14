import type { VercelRequest, VercelResponse } from '@vercel/node';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS — allow requests from any origin (mobile app doesn't have a domain)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { code, make, model, year } = req.body ?? {};

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Missing: code' });
  }

  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'Server misconfigured: GEMINI_API_KEY missing' });
  }

  const carInfo = [make, model, year].filter(Boolean).join(' ') || 'לא צוין';

  const prompt = `ענה בעברית פשוטה בדיוק בפורמט הבא, ללא הקדמה:

🔍 מה זה: [משפט אחד פשוט על תקלה ${code} ברכב ${carInfo}]
⚠️ כמה דחוף: [דחוף / יכול לחכות / לא דחוף]
🔧 מה לומר למוסכניק: [משפט מדויק]
💰 עלות משוערת בישראל: [טווח בשקלים]
🚗 אפשר להמשיך לנסוע: [כן / לא / בזהירות]`;

  try {
    const geminiRes = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return res.status(502).json({ error: `Gemini error ${geminiRes.status}: ${errText}` });
    }

    const data = await geminiRes.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const text: string = parts.map((p: any) => p.text ?? '').join('');

    if (!text) return res.status(502).json({ error: 'Empty response from Gemini' });

    return res.status(200).json({ text });
  } catch (e: any) {
    return res.status(500).json({ error: `Server error: ${e?.message ?? 'unknown'}` });
  }
}

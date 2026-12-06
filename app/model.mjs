export async function askModel(instruction, data) {
  const response = await fetch('https://api.siliconflow.cn/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.SILICONFLOW_API_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(22000),
    body: JSON.stringify({
      model: process.env.SILICONFLOW_MODEL || 'Qwen/Qwen3-8B',
      temperature: 0.1, enable_thinking: false, max_tokens: 2100,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: instruction }, { role: 'user', content: JSON.stringify(data) }],
    }),
  });
  if (!response.ok) throw Error('upstream');
  const payload = await response.json();
  return JSON.parse(String(payload.choices[0].message.content).trim().replace(/^\x60{3}(?:json)?/i, '').replace(/\x60{3}$/, '').trim());
}

export function sourceQuote(source, suggested) {
  if (!suggested?.trim()) return '';
  const normalize = (s) => s.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, '');
  const target = normalize(suggested);
  if (!target) return '';
  if (source.includes(suggested)) return suggested;
  let clean = '';
  const positions = [];
  let offset = 0;
  for (const char of source) {
    const normalized = normalize(char);
    for (let i = 0; i < normalized.length; i++) positions.push([offset, offset + char.length]);
    clean += normalized;
    offset += char.length;
  }
  const index = clean.indexOf(target);
  return index < 0 ? '' : source.slice(positions[index][0], positions[index + target.length - 1][1]);
}

const slots = new Map();
export function admit(request) {
  const now = Date.now();
  for (const [id, slot] of slots) if (slot.until < now) slots.delete(id);
  const id = request.headers.get('cf-connecting-ip') || 'shared';
  const slot = slots.get(id) || { until: now + 60000, count: 0 };
  slots.set(id, slot);
  return ++slot.count <= 15;
}

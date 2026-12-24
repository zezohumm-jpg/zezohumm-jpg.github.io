// الاتصال بالنموذج فقط. لا مفتاح سري هنا: Firebase يتولى المصادقة، وApp Check يمنع أي موقع غيرنا.
import { getTutorApi } from '../firebase.js';
import { TUTOR_AI } from './config.js';
import { SYSTEM, MODELS, WAIT, order } from './core.js';

const rest = new Map(); // نموذج خلص حده يرتاح شوي ثم نرجع نجربه
export const aiReady = () => !!TUTOR_AI.recaptchaKey && navigator.onLine !== false && MODELS.some((m) => (rest.get(m) || 0) < Date.now());
// تفكير خفيف: التفكير يُحسب من حد الكلمات، ولو أخذه كله يطلع الجواب فاضي
const GEN = { temperature: 0.2, maxOutputTokens: 4000, thinkingConfig: { thinkingLevel: 'LOW' } };
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

export async function askModel(prompt, { note = '' } = {}) {
  const { sdk, ai } = await timeout(getTutorApi(TUTOR_AI.recaptchaKey), 12000); let err;
  for (const name of order(!!note)) {
    if ((rest.get(name) || 0) > Date.now()) continue;
    try {
      const m = sdk.getGenerativeModel(ai, { model: name, systemInstruction: SYSTEM + (note ? `\nYour previous answer was rejected: ${note}. Fix it.` : ''), generationConfig: GEN });
      const r = await timeout(m.generateContent(prompt), WAIT[name] * 1000);
      const text = r.response.text(), end = r.response.candidates?.[0]?.finishReason;
      if (!text.trim() || (end && end !== 'STOP')) throw new Error(`cut answer ${end}`); // جواب فاضي أو مقطوع ليس «ما لقيت»: نجرب النموذج اللي بعده
      return { text, model: name };
    } catch (e) { err = e; const s = String(e?.message || e); rest.set(name, Date.now() + (/PerDay/.test(JSON.stringify(e?.customErrorData || '')) ? 3600e3 : /429|quota|RESOURCE_EXHAUSTED/i.test(s) ? 90e3 : /timeout|network|fetch|cut answer/i.test(s) ? 15e3 : 600e3)); }
  }
  throw err || new Error('no model');
}

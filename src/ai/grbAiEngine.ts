import { getGrbMemory, saveGrbMemory } from '../lib/grbMemory';
import { GRB_SERVER_URL } from '../lib/youtube';

export interface GrbAiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  action?: {
    type: 'PLAY_SEARCH';
    query: string;
  } | null;
}

const AI_HISTORY_KEY = 'grb_ai_chat_history_v1';

export async function loadGrbAiHistory(): Promise<GrbAiMessage[]> {
  const saved = await getGrbMemory<GrbAiMessage[]>(AI_HISTORY_KEY);
  if (Array.isArray(saved) && saved.length > 0) {
    return saved;
  }
  return [
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'नमस्ते भाई! मैं GRB AI हूँ। बोलकर या लिखकर मुझसे कोई भी गाना चलवाओ, नया भोजपुरी/हिंदी गाना लिखवाओ, या कुछ भी पूछो!',
      timestamp: Date.now(),
      action: null,
    },
  ];
}

export async function saveGrbAiHistory(messages: GrbAiMessage[]): Promise<void> {
  // Keep last 40 messages in on-device GRB memory
  await saveGrbMemory(AI_HISTORY_KEY, messages.slice(-40), 60 * 24 * 7);
}

export async function clearGrbAiHistory(): Promise<void> {
  await saveGrbMemory(AI_HISTORY_KEY, [], 1);
}

export async function askGrbAi(
  userText: string,
  history: GrbAiMessage[]
): Promise<{ reply: string; action: GrbAiMessage['action'] }> {
  const cleanText = userText.trim();
  if (!cleanText) {
    return { reply: 'भाई, कुछ बोलो या लिखो तो सही!', action: null };
  }

  try {
    const res = await fetch(`${GRB_SERVER_URL}/ai-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: cleanText,
        history: history.slice(-6).map((m) => ({
          role: m.role,
          text: m.text,
        })),
      }),
    });

    if (!res.ok) {
      throw new Error(`Server status ${res.status}`);
    }

    const data = (await res.json()) as {
      reply?: string;
      action?: GrbAiMessage['action'];
    };

    return {
      reply: data.reply || 'भाई, जवाब तैयार नहीं हो पाया—एक बार फिर कोशिश करो।',
      action: data.action || null,
    };
  } catch {
    // Offline / fast local fallback if server is waking up
    const playMatch = cleanText.match(/(?:चलाओ|बजाओ|सुनना है|play|sunao|lagao)\s+(.+)/i);
    if (playMatch) {
      const q = playMatch[1].trim();
      return {
        reply: `ठीक है भाई! अभी "${q}" ढूँढकर चला रहा हूँ।`,
        action: { type: 'PLAY_SEARCH', query: q },
      };
    }
    return {
      reply: 'अभी सर्वर से संपर्क जुड़ रहा है भाई, 3 सेकंड बाद फिर से बोलो!',
      action: null,
    };
  }
}

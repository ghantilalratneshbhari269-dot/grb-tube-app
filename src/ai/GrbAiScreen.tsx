import React, { useEffect, useRef, useState } from 'react';
import {
  askGrbAi,
  clearGrbAiHistory,
  GrbAiMessage,
  loadGrbAiHistory,
  saveGrbAiHistory,
} from './grbAiEngine';

interface GrbAiScreenProps {
  onPlaySongQuery?: (query: string) => void;
}

export const GrbAiScreen: React.FC<GrbAiScreenProps> = ({ onPlaySongQuery }) => {
  const [messages, setMessages] = useState<GrbAiMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadGrbAiHistory().then(setMessages);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  function speakText(text: string) {
    if (!voiceReply || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  async function handleSend(customText?: string) {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || loading) return;

    const userMsg: GrbAiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    saveGrbAiHistory(nextHistory).catch(() => {});

    const result = await askGrbAi(textToSend, nextHistory);

    const botMsg: GrbAiMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: result.reply,
      timestamp: Date.now(),
      action: result.action,
    };

    const finalHistory = [...nextHistory, botMsg];
    setMessages(finalHistory);
    setLoading(false);
    saveGrbAiHistory(finalHistory).catch(() => {});
    speakText(result.reply);

    if (result.action?.type === 'PLAY_SEARCH' && onPlaySongQuery) {
      onPlaySongQuery(result.action.query);
    }
  }

  function startVoiceInput() {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      alert('भाई, इस ब्राउज़र में माइक सपोर्ट उपलब्ध नहीं है—नीचे लिखकर पूछो!');
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition = new (SpeechRec as any)();
      recognition.lang = 'hi-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setListening(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const spoken = event?.results?.[0]?.[0]?.transcript || '';
        setListening(false);
        if (spoken) handleSend(spoken);
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
    }
  }

  async function handleClear() {
    await clearGrbAiHistory();
    const fresh = await loadGrbAiHistory();
    setMessages(fresh);
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-red-600 via-amber-500 to-blue-600 shadow">
        <div>
          <h2 className="text-lg font-bold tracking-wide">GRB AI</h2>
          <p className="text-xs text-white/90">जीआरबी एआई • तुम्हारा स्मार्ट साथी</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setVoiceReply((v) => !v)}
            className="px-2.5 py-1 text-xs rounded-full bg-black/30 hover:bg-black/50"
          >
            {voiceReply ? '🔊 आवाज़ चालू' : '🔇 मूक'}
          </button>
          <button
            onClick={handleClear}
            className="px-2.5 py-1 text-xs rounded-full bg-black/30 hover:bg-black/50"
          >
            साफ़ करें
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 overflow-x-auto px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs">
        {[
          'पवन सिंह का नया गाना चलाओ',
          'एक सुपरहिट भोजपुरी डीजे गाना लिखो',
          'आज का ट्रेंडिंग गाना बजाओ',
        ].map((q) => (
          <button
            key={q}
            onClick={() => handleSend(q)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-blue-600 transition"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-none'
                  : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-none'
              }`}
            >
              {m.text}
              {m.action?.type === 'PLAY_SEARCH' && onPlaySongQuery && (
                <button
                  onClick={() => onPlaySongQuery(m.action!.query)}
                  className="mt-2 block w-full text-center py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold"
                >
                  ▶ "{m.action.query}" चलाएँ
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-amber-400 animate-pulse">GRB AI सोच रहा है...</div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input & Mic Bar */}
      <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2">
        <button
          onClick={startVoiceInput}
          className={`p-3 rounded-full font-bold transition ${
            listening ? 'bg-red-600 animate-ping' : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          }`}
          title="बोलकर पूछें"
        >
          🎤
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="यहाँ लिखो या माइक दबाकर बोलो..."
          className="flex-1 bg-slate-800 text-white text-sm rounded-full px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={() => handleSend()}
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-sm font-semibold"
        >
          भेजें
        </button>
      </div>
    </div>
  );
};

export default GrbAiScreen;

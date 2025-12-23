
import React, { useState, useRef, useEffect } from 'react';
import { AppState } from '../types';
import { getCoachAdvice } from '../services/geminiService';

interface Message {
  role: 'user' | 'coach';
  text: string;
}

const CoachView: React.FC<{ state: AppState }> = ({ state }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'coach', text: "Hey! I'm your AI Coach. I've analyzed your progress: you're 82% towards your protein goal today and your recovery is high. What's on your mind?" }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const context = `User Goal: ${state.profile.goal}, Weight: ${state.profile.weight}kg, Activity: ${state.profile.activityLevel}, Target Calories: ${state.profile.dailyCalorieTarget}`;
      const advice = await getCoachAdvice(userMsg, context);
      setMessages(prev => [...prev, { role: 'coach', text: advice || "I'm not sure, let's try another topic!" }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col">
      <h1 className="text-3xl font-bold mb-6">AI <span className="text-purple-400">Trainer</span></h1>
      
      <div className="flex-1 overflow-y-auto space-y-4 px-2 pb-4 scrollbar-hide">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl ${
              m.role === 'user' ? 'bg-blue-600 text-white' : 'glass'
            }`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="glass p-4 rounded-2xl animate-pulse">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2 glass p-2 rounded-2xl">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about exercises, recipes, or recovery..."
          className="flex-1 bg-transparent px-4 py-2 focus:outline-none"
        />
        <button 
          disabled={loading}
          className="bg-purple-600 p-3 rounded-xl hover:bg-purple-500 disabled:opacity-50 transition-all"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
        </button>
      </form>
    </div>
  );
};

export default CoachView;

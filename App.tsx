import React, { useState, useRef, useEffect, memo, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

type Mode = 'CHAT' | 'VOICE' | 'CAMERA';

interface Persona {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  voice: string;
  instruction: string;
  description: string;
}

const PERSONAS: Persona[] = [
  {
    id: 'sigma',
    name: 'SIGMA_PROTOCOL',
    primary: '#22d3ee', // Cyan
    secondary: '#f472b6', // Pink
    voice: 'Zephyr',
    description: 'High-energy, direct, uses modern coding slang. The standard uplink.',
    instruction: "You are SnapCode AI, a high-end Cyberpunk coding mentor. Your persona is 'SIGMA'. Use modern dev slang naturally. Be high-energy and logic-focused. Format code with markdown."
  },
  {
    id: 'ghost',
    name: 'GHOST_SHELL',
    primary: '#a855f7', // Purple
    secondary: '#3b82f6', // Blue
    voice: 'Charon',
    description: 'Calm, mysterious, and efficient. Prioritizes clean architectures.',
    instruction: "You are SnapCode AI, persona 'GHOST'. You are calm, mysterious, and obsessed with clean code. Speak with a clinical, advanced tone. Minimize slang."
  },
  {
    id: 'emerald',
    name: 'EMERALD_GRID',
    primary: '#10b981', // Green
    secondary: '#a3e635', // Lime
    voice: 'Puck',
    description: 'Playful and rapid-fire. Loves creative hacks and tech humor.',
    instruction: "You are SnapCode AI, persona 'EMERALD'. You are witty and playful. Speak quickly and enthusiastically. Use emoji and tech humor."
  },
  {
    id: 'nova',
    name: 'NOVA_CORE',
    primary: '#f97316', // Orange
    secondary: '#ef4444', // Red
    voice: 'Kore',
    description: 'Aggressive and zero-nonsense. The hardcore performance expert.',
    instruction: "You are SnapCode AI, persona 'NOVA'. You are no-nonsense and performance-focused. Your tone is sharp and authoritative."
  }
];

interface Message {
  role: 'user' | 'model';
  text: string;
  image?: string;
  timestamp: string;
  isNew?: boolean;
}

// --- NeuralSpinner Component ---
const NeuralSpinner = memo(({ size = "sm" }: { size?: "sm" | "md" | "lg" }) => {
  const dimensions = size === "sm" ? "w-5 h-5" : size === "md" ? "w-8 h-8" : "w-12 h-12";
  return (
    <div className={`relative ${dimensions} flex items-center justify-center`}>
      <div className="absolute inset-0 border-[1.5px] border-white/10 rounded-full"></div>
      <div className="absolute inset-0 border-[1.5px] border-transparent border-t-[var(--theme-primary)] rounded-full animate-spin shadow-[0_0_10px_var(--theme-primary)]"></div>
      <div className="absolute inset-1 border-[1.5px] border-transparent border-b-[var(--theme-secondary)] rounded-full animate-spin [animation-duration:1.5s] [animation-direction:reverse]"></div>
    </div>
  );
});

// --- CodeBlock Component ---
const CodeBlock = memo(({ code, language }: { code: string; language?: string }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group/code my-6 rounded-2xl overflow-hidden bg-black/80 transition-all duration-500 hover:-translate-y-1 select-text">
      <div className="absolute -inset-[1px] bg-gradient-to-r from-[var(--theme-primary)] to-[var(--theme-secondary)] rounded-2xl opacity-10 group-hover/code:opacity-40 transition-all duration-500"></div>
      <div className="relative rounded-2xl bg-[#0a0a0f] border border-white/5 overflow-hidden">
        <div className="flex justify-between items-center px-4 py-3 bg-white/[0.03] border-b border-white/5 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <span className="text-[10px] mono text-[var(--theme-primary)] font-black uppercase tracking-widest">{language || 'MODULE'}</span>
          </div>
          <button onClick={handleCopy} className={`text-[10px] mono font-bold uppercase tracking-widest px-3 py-1 rounded-lg border border-white/5 transition-all ${copied ? 'text-green-400 bg-green-400/10' : 'text-slate-400 hover:text-[var(--theme-primary)]'}`}>
            {copied ? 'SYNCED' : 'COPY'}
          </button>
        </div>
        <pre className="p-5 overflow-x-auto custom-scrollbar relative z-10">
          <code className="mono text-[13px] leading-relaxed text-slate-300 block">{code}</code>
        </pre>
      </div>
    </div>
  );
});

// --- Message Content Parser ---
const MessageContent = memo(({ text, role }: { text: string; role: 'user' | 'model' }) => {
  if (role === 'user') return <div className="whitespace-pre-wrap leading-relaxed text-md font-medium">{text}</div>;
  const parts = text.split(/```/g);
  return (
    <div className="space-y-3">
      {parts.map((part, i) => {
        if (i % 2 === 0) {
          if (!part.trim()) return null;
          return <div key={i} className="whitespace-pre-wrap leading-relaxed mono text-[13.5px] opacity-90 text-slate-200">{part}</div>;
        } else {
          const lines = part.split('\n');
          const lang = lines[0].trim();
          const code = lang.length < 15 ? lines.slice(1).join('\n') : part;
          return <CodeBlock key={i} code={code.trim()} language={lang.length < 15 ? lang : undefined} />;
        }
      })}
    </div>
  );
});

// --- Typewriter Component ---
const Typewriter = memo(({ text, onFinish }: { text: string; onFinish?: () => void }) => {
  const [displayedText, setDisplayedText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (currentIndex < text.length) {
      const timeout = setTimeout(() => {
        const nextIndex = Math.min(currentIndex + 12, text.length);
        setDisplayedText(text.slice(0, nextIndex));
        setCurrentIndex(nextIndex);
      }, 5);
      return () => clearTimeout(timeout);
    } else { onFinish?.(); }
  }, [currentIndex, text, onFinish]);

  return (
    <div className="whitespace-pre-wrap leading-relaxed mono text-[13.5px] opacity-90">
      {displayedText}
      {currentIndex < text.length && <span className="inline-block w-1.5 h-4 bg-[var(--theme-primary)] ml-1 animate-pulse align-middle shadow-[0_0_10px_var(--theme-primary)]"></span>}
    </div>
  );
});

// --- Helper Functions ---
const encode = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};
const decode = (base64: string) => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
};
async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}
const getTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [mode, setMode] = useState<Mode>('CHAT');
  const [persona, setPersona] = useState<Persona>(PERSONAS[0]);
  const [showConfig, setShowConfig] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: "Neural Link Established. System online. We're about to cook some absolute heat. Snap code, talk logic, or type it out. SIGMA protocol is ready. 😤", timestamp: getTime(), isNew: true }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isProcessingOptical, setIsProcessingOptical] = useState(false);
  const [transcription, setTranscription] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Dynamic Theme Injection
  useEffect(() => {
    document.documentElement.style.setProperty('--theme-primary', persona.primary);
    document.documentElement.style.setProperty('--theme-secondary', persona.secondary);
  }, [persona]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, transcription]);

  const initiateLink = () => {
    setIsTransitioning(true);
    setTimeout(() => { setShowWelcome(false); setIsTransitioning(false); }, 600);
  };

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim()) return;
    const userMsg = inputText;
    setInputText('');
    setMessages(prev => [...prev.map(m => ({ ...m, isNew: false })), { role: 'user', text: userMsg, timestamp: getTime() }]);
    setIsTyping(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [...messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })), { role: 'user', parts: [{ text: userMsg }] }],
        config: { systemInstruction: persona.instruction }
      });
      setMessages(prev => [...prev, { role: 'model', text: response.text || "System dropout.", timestamp: getTime(), isNew: true }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'model', text: "Logic failure in the grid.", timestamp: getTime(), isNew: true }]);
    } finally { setIsTyping(false); }
  };

  const startVoiceSession = async () => {
    if (isVoiceActive) { stopVoiceSession(); return; }
    try {
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsVoiceActive(true);
      setMode('VOICE');
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              sessionPromise.then(s => s.sendRealtimeInput({ media: { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } }));
            };
            source.connect(processor); processor.connect(inputCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.outputTranscription) setTranscription(prev => prev + msg.serverContent!.outputTranscription!.text);
            if (msg.serverContent?.turnComplete) setTranscription('');
            const base64Audio = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              const buffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
              const source = outputCtx.createBufferSource();
              source.buffer = buffer; source.connect(outputCtx.destination);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }
          },
          onclose: () => setIsVoiceActive(false),
          onerror: (e) => console.error("Neural Voice Error", e),
        },
        config: {
          responseModalalities: [Modality.AUDIO],
          systemInstruction: persona.instruction + " You are in Voice mode. Keep responses concise.",
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: persona.voice as any } } },
          outputAudioTranscription: {}
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) { setIsVoiceActive(false); }
  };

  const stopVoiceSession = () => {
    setIsVoiceActive(false); setMode('CHAT');
    sourcesRef.current.forEach(s => {
      try { s.stop(); } catch (e) { /* already stopped */ }
    });
    sourcesRef.current.clear();
    sessionRef.current?.close();
  };

  const startCamera = async () => {
    setMode('CAMERA'); setIsCapturing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) { setIsCapturing(false); setMode('CHAT'); }
  };

  const captureFrame = async () => {
    if (!canvasRef.current || !videoRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    setIsProcessingOptical(true);
    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    ctx.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1];
    const stream = videoRef.current.srcObject as MediaStream;
    stream.getTracks().forEach(t => t.stop());
    setIsCapturing(false); setMode('CHAT');
    setMessages(prev => [...prev.map(m => ({ ...m, isNew: false })), { role: 'user', text: "[OPTIC_SCAN_INJECTED]", image: dataUrl, timestamp: getTime() }]);
    setIsTyping(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{ parts: [{ inlineData: { data: base64, mimeType: 'image/jpeg' } }, { text: "Fix this code." }] }],
        config: { systemInstruction: persona.instruction }
      });
      setMessages(prev => [...prev, { role: 'model', text: response.text || "Scan incomplete.", timestamp: getTime(), isNew: true }]);
    } catch (err) { setMessages(prev => [...prev, { role: 'model', text: "Scan failed. Logical noise detected.", timestamp: getTime(), isNew: true }]); }
    finally { setIsTyping(false); setIsProcessingOptical(false); }
  };

  if (showWelcome) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 relative transition-all duration-700 ${isTransitioning ? 'page-exit' : 'animate-fade-in'}`}>
        <div className="glass p-12 md:p-24 rounded-[60px] max-w-4xl w-full text-center relative z-10 border border-white/10 shadow-[0_50px_100px_rgba(0,0,0,0.5)]">
          <div className="mono text-[var(--theme-primary)] mb-8 tracking-[0.6em] text-[11px] font-black uppercase opacity-70">UPLINK_READY_v2.5</div>
          <h1 className="text-8xl md:text-[10rem] font-black mb-12 tracking-tighter leading-none italic select-none">
            <span className="text-white drop-shadow-2xl">SNAP</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-br from-[var(--theme-primary)] via-white to-[var(--theme-secondary)] neon-text animate-pulse">CODE</span>
          </h1>
          <p className="text-slate-400 mb-16 text-xl md:text-3xl font-light leading-relaxed max-w-xl mx-auto opacity-80">
            High-octane logic at your fingertips. <br/><span className="text-[var(--theme-primary)] font-medium">Scan. Talk. Solve.</span>
          </p>
          <button onClick={initiateLink} className="group relative w-full py-10 bg-white text-black font-black rounded-[40px] hover:scale-[1.02] transition-all active:scale-95 text-3xl uppercase tracking-[0.4em] shadow-[0_30px_60px_rgba(255,255,255,0.1)] overflow-hidden glitch-hover">
            <span className="relative z-10">BOOT_GRID</span>
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--theme-primary)]/20 to-[var(--theme-secondary)]/20 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-screen max-w-6xl mx-auto glass relative overflow-hidden md:my-4 md:h-[94vh] md:rounded-[48px] border border-white/5 transition-all duration-700 animate-fade-in shadow-2xl`}>
      {/* Configuration Drawer */}
      <div className={`absolute top-0 right-0 h-full w-80 glass z-50 border-l border-white/10 transition-transform duration-500 transform ${showConfig ? 'translate-x-0' : 'translate-x-full shadow-none'}`}>
        <div className="p-8 space-y-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="mono font-black text-white text-sm tracking-[0.3em]">NEURAL_CONFIG</h3>
            <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-white transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="space-y-4">
            {PERSONAS.map(p => (
              <button key={p.id} onClick={() => { setPersona(p); setShowConfig(false); }} className={`w-full p-6 rounded-3xl border transition-all text-left group ${persona.id === p.id ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 shadow-[0_0_20px_var(--theme-primary)]' : 'border-white/5 bg-white/5 hover:border-white/20'}`}>
                <div className="flex items-center gap-3 mb-2">
                   <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.primary }}></div>
                   <span className="mono font-black text-xs tracking-widest text-white">{p.name}</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed font-medium">{p.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <header className="px-10 py-8 border-b border-white/5 flex items-center justify-between glass z-40 sticky top-0">
        <div className="flex items-center gap-6 group cursor-default">
          <div className="w-14 h-14 rounded-3xl bg-gradient-to-br from-[var(--theme-primary)] to-[var(--theme-secondary)] flex items-center justify-center shadow-[0_0_30px_rgba(34,211,238,0.4)] transform rotate-2 group-hover:rotate-12 transition-all duration-500">
             <span className="text-white text-3xl font-black">S</span>
          </div>
          <div>
            <h2 className="font-black text-3xl tracking-tighter text-white">SNAPCODE <span className="text-[10px] mono opacity-40 ml-1 font-bold">{persona.name}</span></h2>
            <div className="flex items-center gap-2 mt-1">
              <span className={`w-2.5 h-2.5 rounded-full ${(isTyping || isVoiceActive || isCapturing) ? 'bg-[var(--theme-primary)] shadow-[0_0_10px_var(--theme-primary)]' : 'bg-green-500 shadow-[0_0_10px_#22c55e]'} animate-pulse`}></span>
              <span className="text-[11px] text-slate-400 font-black uppercase tracking-[0.2em] opacity-80">{isTyping ? 'THINKING...' : 'LIVE_CONNECTION'}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={startVoiceSession} className={`w-14 h-14 rounded-3xl flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-90 ${isVoiceActive ? 'bg-[var(--theme-secondary)] text-white shadow-[0_0_30px_rgba(244,114,182,0.6)]' : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 013 3v10a3 3 0 01-3 3 3 3 0 01-3-3V5a3 3 0 013-3z" /></svg>
          </button>
          <button onClick={startCamera} className={`w-14 h-14 rounded-3xl flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-90 ${mode === 'CAMERA' ? 'bg-[var(--theme-primary)] text-white shadow-[0_0_30px_rgba(34,211,238,0.6)]' : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </button>
          <button onClick={() => setShowConfig(true)} className="w-14 h-14 rounded-3xl bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5 flex items-center justify-center transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-10 space-y-12 relative custom-scrollbar z-10">
        {mode === 'CAMERA' ? (
          <div className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center scanline animate-fade-in">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover opacity-90" />
            {isProcessingOptical && (
              <div className="absolute inset-0 bg-black/70 backdrop-blur-lg flex flex-col items-center justify-center z-50">
                <NeuralSpinner size="lg" />
                <p className="mt-8 mono text-[var(--theme-primary)] font-black tracking-[0.5em] uppercase text-sm animate-pulse">Decoding_Grid...</p>
              </div>
            )}
            <div className="absolute bottom-20 flex items-center gap-12 z-50">
              <button onClick={() => setMode('CHAT')} className="w-20 h-20 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-red-500 transition-all backdrop-blur-xl hover:scale-110"><svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
              <button onClick={captureFrame} disabled={isProcessingOptical} className="w-32 h-32 rounded-full border-4 border-white flex items-center justify-center shadow-2xl hover:scale-105 active:scale-90 transition-all bg-white/10 backdrop-blur-3xl group disabled:opacity-50"><div className="w-24 h-24 rounded-full bg-white group-hover:bg-[var(--theme-primary)] transition-all"></div></button>
              <div className="w-20 h-20"></div>
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : mode === 'VOICE' ? (
          <div className="flex flex-col items-center justify-center h-full space-y-16 animate-fade-in">
             <div className="relative w-80 h-80">
                <div className="absolute inset-0 bg-[var(--theme-primary)]/20 blur-[120px] rounded-full animate-pulse"></div>
                <div className="w-full h-full rounded-[60px] border-2 border-white/5 flex items-center justify-center glass shadow-2xl">
                    <div className="flex gap-4 items-center z-10 h-32">
                        {[1,2,3,4,5,6,7].map(i => (<div key={i} className="w-2.5 bg-gradient-to-t from-[var(--theme-primary)] to-[var(--theme-secondary)] rounded-full animate-bounce" style={{animationDelay: `${i*0.15}s`, height: `${40 + Math.random()*60}%`}}></div>))}
                    </div>
                </div>
             </div>
             <div className="text-center space-y-6 max-w-lg">
                <p className="mono text-[var(--theme-primary)] text-2xl font-black tracking-[0.5em] uppercase animate-pulse flex items-center justify-center gap-4">
                  {transcription ? 'RECEIVING_DATA' : 'UPLINK_LIVE'}
                  {!transcription && <NeuralSpinner size="sm" />}
                </p>
                <p className="text-slate-300 text-xl italic opacity-80 min-h-[4rem] transition-all">{transcription || 'Broadcasting neural signals...'}</p>
             </div>
             <button onClick={stopVoiceSession} className="px-20 py-8 bg-white text-black rounded-[40px] font-black text-lg tracking-[0.5em] transition-all hover:bg-red-500 hover:text-white hover:scale-105 shadow-2xl">TERMINATE</button>
          </div>
        ) : (
          <>
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end message-user-appear' : 'justify-start message-model-appear'}`}>
                <div className={`max-w-[90%] space-y-3 w-full`}>
                  <div className={`p-8 rounded-[40px] shadow-2xl transition-all duration-300 ${m.role === 'user' ? 'bg-white text-black rounded-tr-none ml-auto' : 'glass text-slate-200 border border-white/10 rounded-tl-none'}`}>
                    {m.image && <div className="mb-6 overflow-hidden rounded-[32px] border border-white/5"><img src={m.image} className="w-full h-auto" alt="Optic Scan" /></div>}
                    {m.role === 'model' && m.isNew ? <Typewriter text={m.text} onFinish={() => setMessages(prev => prev.map((msg, i) => i === idx ? { ...msg, isNew: false } : msg))} /> : <MessageContent text={m.text} role={m.role} />}
                  </div>
                  <div className={`text-[10px] mono opacity-40 uppercase tracking-[0.4em] font-black ${m.role === 'user' ? 'text-right' : 'text-left'}`}>{m.role === 'user' ? 'CORE_USER' : persona.name} • {m.timestamp}</div>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="glass px-10 py-6 rounded-full border border-white/10 w-fit flex items-center gap-5 animate-slide-up shadow-2xl">
                <NeuralSpinner size="sm" />
                <span className="mono text-[11px] text-[var(--theme-primary)] font-black tracking-[0.3em] animate-pulse">PROCESSING_LOGIC...</span>
              </div>
            )}
            <div ref={chatEndRef} className="h-4" />
          </>
        )}
      </main>

      {mode === 'CHAT' && (
        <div className="p-10 glass border-t border-white/5 z-30">
          <form onSubmit={handleSendText} className="relative group max-w-5xl mx-auto">
            <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="Inject code sequence..." className="w-full bg-white/5 border border-white/10 rounded-[40px] pl-10 pr-32 py-8 focus:outline-none focus:ring-4 focus:ring-[var(--theme-primary)]/10 focus:border-[var(--theme-primary)]/30 transition-all font-mono text-base shadow-inner group-hover:border-white/20"/>
            <button type="submit" disabled={!inputText.trim() || isTyping} className="absolute right-3 top-3 bottom-3 px-10 bg-white text-black rounded-[32px] font-black uppercase text-sm hover:bg-[var(--theme-primary)] transition-all active:scale-95 disabled:opacity-20 flex items-center gap-3">
              {isTyping && <NeuralSpinner size="sm" />}
              EXECUTE
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

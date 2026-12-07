import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Mic, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import {
  NPC_PROFILES,
  SPELLS,
  type ChatTurn,
  type PlayerHudState,
} from '../types/game';

interface NpcDialogueModalProps {
  npcId: string;
  hud: PlayerHudState;
  recentActions: string[];
  onClose: () => void;
  onAwardPoints: (delta: number, reason: string) => void;
}

export function NpcDialogueModal({
  npcId,
  hud,
  recentActions,
  onClose,
  onAwardPoints,
}: NpcDialogueModalProps) {
  const npc = NPC_PROFILES[npcId];
  const [history, setHistory] = useState<ChatTurn[]>(() => [
    { role: 'npc', text: npc?.greeting ?? 'Welcome to Hogwarts.' },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(
    npc?.suggestedPrompts ?? ['Tell me about Hogwarts.'],
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const unmountedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voiceEnabledRef = useRef(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakText = useCallback(
    async (text: string) => {
      if (!voiceEnabledRef.current || !text.trim() || unmountedRef.current) return;
      stopPlayback();
      setSpeaking(true);

      try {
        const res = await fetch('/api/npc/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ npcId, text }),
        });

        if (unmountedRef.current || !voiceEnabledRef.current) {
          setSpeaking(false);
          return;
        }

        if (res.ok) {
          const data = await res.json();
          if (data.audioBase64) {
            const mime = data.mimeType || 'audio/wav';
            const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
            audioRef.current = audio;
            audio.onended = () => {
              if (!unmountedRef.current) setSpeaking(false);
            };
            audio.onerror = () => {
              if (!unmountedRef.current) setSpeaking(false);
            };
            await audio.play().catch(() => {
              if (!unmountedRef.current) setSpeaking(false);
            });
            return;
          }
        }
      } catch {
        // Fall through to browser speechSynthesis fallback
      }

      if (
        !unmountedRef.current &&
        voiceEnabledRef.current &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window
      ) {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.rate = 0.96;
          utter.onend = () => {
            if (!unmountedRef.current) setSpeaking(false);
          };
          utter.onerror = () => {
            if (!unmountedRef.current) setSpeaking(false);
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          // Ignore TTS fallback error
        }
      }
      if (!unmountedRef.current) setSpeaking(false);
    },
    [npcId, stopPlayback],
  );

  // Auto-speak NPC's opening greeting when stepping up face-to-face
  useEffect(() => {
    unmountedRef.current = false;
    if (npc?.greeting) {
      void speakText(npc.greeting);
    }
    return () => {
      unmountedRef.current = true;
      stopPlayback();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [npc?.greeting, speakText, stopPlayback]);

  // Auto-scroll transcript
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, loading]);

  if (!npc) return null;

  const sendMessage = async (messageText: string) => {
    const trimmed = messageText.trim();
    if (!trimmed || loading) return;

    const nextHistory: ChatTurn[] = [...history, { role: 'player', text: trimmed }];
    setHistory(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/npc/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId,
          playerName: hud.playerName,
          playerHouse: hud.house,
          housePoints: hud.housePoints,
          location: hud.currentLocation,
          knownSpells: SPELLS.map((s) => s.name),
          recentActions,
          history: nextHistory,
          playerMessage: trimmed,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reach NPC.');
      } else {
        setHistory((prev) => [...prev, { role: 'npc', text: data.reply }]);
        if (Array.isArray(data.suggestedFollowUps) && data.suggestedFollowUps.length > 0) {
          setSuggestions(data.suggestedFollowUps);
        }
        if (typeof data.housePointsDelta === 'number' && data.housePointsDelta !== 0) {
          onAwardPoints(
            data.housePointsDelta,
            data.pointsReason || `${npc.name}'s assessment`,
          );
        }
        void speakText(data.reply);
      }
    } catch {
      setError('Connection to Hogwarts AI oracle interrupted. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next) {
      stopPlayback();
    }
  };

  const handleToggleRecord = async () => {
    if (recording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice microphone is not supported in this browser.');
      return;
    }

    setError(null);
    stopPlayback();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = String(reader.result || '');
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to read audio'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/npc/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = await res.json();
          if (res.ok && data.transcript) {
            await sendMessage(data.transcript);
          } else {
            setError(data.error || 'Could not understand spoken audio.');
          }
        } catch {
          setError('Unable to transcribe microphone recording.');
        } finally {
          if (!unmountedRef.current) setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission denied or unavailable. You can still type below.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed inset-x-0 bottom-3 z-30 mx-auto w-[min(780px,94vw)] rounded-lg border border-[#c9a24d]/45 bg-[#0c0f17]/94 p-4 shadow-2xl">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-lg font-semibold text-[#f5ecd7]">{npc.name}</h3>
          <span className="text-xs text-[#b8ae9a]">
            · {npc.title} · {npc.house}
          </span>
          {speaking && (
            <span className="inline-flex items-center gap-1 rounded border border-[#c9a24d]/40 bg-[#241e13] px-2 py-0.5 text-[11px] text-[#f5d57a]">
              <Volume2 className="h-3 w-3" /> Speaking
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleVoice}
            title={voiceEnabled ? 'Mute NPC Voice' : 'Enable NPC Voice'}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs ${
              voiceEnabled
                ? 'border-[#c9a24d]/45 bg-[#1b1710] text-[#f4df9e]'
                : 'border-white/15 bg-[#131722] text-[#8f887b]'
            }`}
          >
            {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopPlayback();
              onClose();
            }}
            aria-label="Close dialogue"
            className="rounded border border-white/15 p-1.5 text-[#c7c0b0] hover:border-[#c9a24d]/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="wizarding-scroll mt-2.5 max-h-36 space-y-2 overflow-y-auto pr-1 text-sm">
        {history.map((turn, i) => (
          <div
            key={i}
            className={
              turn.role === 'player'
                ? 'ml-auto max-w-[85%] rounded bg-[#1d2436] px-3.5 py-2 text-[#e8eefb]'
                : 'mr-auto max-w-[90%] rounded bg-[#141822] px-3.5 py-2 text-[#f0e5ce]'
            }
          >
            <span className="mr-2 text-xs font-semibold text-[#c9a24d]">
              {turn.role === 'player' ? hud.playerName : npc.name}:
            </span>
            <span className="leading-relaxed">{turn.text}</span>
          </div>
        ))}
        {loading && (
          <p className="px-2 text-xs text-[#a8a08f]">{npc.name} is considering your words...</p>
        )}
        {transcribing && (
          <p className="px-2 text-xs text-[#93c5fd]">Listening to your voice...</p>
        )}
        {error && (
          <p className="rounded border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}
      </div>

      {suggestions.length > 0 && !loading && !recording && !transcribing && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void sendMessage(s)}
              className="rounded border border-[#c9a24d]/30 bg-[#151a26] px-3 py-1 text-left text-xs text-[#e3d7be] transition-colors hover:border-[#c9a24d]/70 hover:bg-[#1f2638]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void handleToggleRecord()}
          disabled={loading || transcribing}
          title={recording ? 'Stop & Send Voice' : 'Speak with Microphone'}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs font-semibold transition-colors ${
            recording
              ? 'border-red-400/70 bg-red-950/70 text-red-100 hover:bg-red-900/70'
              : 'border-[#c9a24d]/45 bg-[#161b26] text-[#f3dfb0] hover:border-[#c9a24d]/80 hover:bg-[#1e2534]'
          } disabled:opacity-45`}
        >
          {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          <span>{recording ? 'Stop & Send' : 'Voice Mic'}</span>
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Speak or type to ${npc.name} face-to-face...`}
          className="flex-1 rounded border border-white/15 bg-[#121622] px-3.5 py-2 text-sm text-[#f5ecd7] placeholder-[#78736a] outline-none focus:border-[#c9a24d]"
        />
        <button
          type="submit"
          disabled={loading || transcribing || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded border border-[#c9a24d]/60 bg-[#2a2213] px-4 py-2 text-xs font-semibold text-[#f8e7b5] hover:bg-[#3b2f1a] disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}

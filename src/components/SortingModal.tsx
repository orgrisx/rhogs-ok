import { useState } from 'react';
import type { HogwartsHouse } from '../types/game';
import { HouseCrest } from './HouseCrest';

interface SortingModalProps {
  initialName: string;
  onComplete: (name: string, house: HogwartsHouse) => void;
  onCancel: () => void;
}

const QUESTIONS = [
  {
    prompt: 'When you step onto the dark threshold of the Forbidden Forest, what guides you forward?',
    options: [
      { label: 'Courage to face whatever waits in the mist', house: 'Gryffindor' as HogwartsHouse },
      { label: 'Curiosity to decode the ancient runes along the trees', house: 'Ravenclaw' as HogwartsHouse },
      { label: 'Ambition to master magic few dare attempt', house: 'Slytherin' as HogwartsHouse },
      { label: 'Loyalty to watch over your companions', house: 'Hufflepuff' as HogwartsHouse },
    ],
  },
  {
    prompt: 'Which Hogwarts artifact calls most strongly to your wand?',
    options: [
      { label: 'A star-charted brass astrolabe from the Astronomy Tower', house: 'Ravenclaw' as HogwartsHouse },
      { label: 'The Sword of the Founders gleaming in starlight', house: 'Gryffindor' as HogwartsHouse },
      { label: 'An emerald serpent ring sealed with forgotten lore', house: 'Slytherin' as HogwartsHouse },
      { label: 'A warm golden goblet brimming with fellowship', house: 'Hufflepuff' as HogwartsHouse },
    ],
  },
  {
    prompt: 'If a rival challenges you to a midnight duel by the Viaduct, how do you answer?',
    options: [
      { label: 'Accept boldly and strike first with Expelliarmus', house: 'Gryffindor' as HogwartsHouse },
      { label: 'Outwit them with an unexpected Leviosa counter', house: 'Ravenclaw' as HogwartsHouse },
      { label: 'Turn the duel to your advantage and claim the House Cup lead', house: 'Slytherin' as HogwartsHouse },
      { label: 'Defend yourself honorably without malice', house: 'Hufflepuff' as HogwartsHouse },
    ],
  },
];

export function SortingModal({ initialName, onComplete, onCancel }: SortingModalProps) {
  const [name, setName] = useState(initialName);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Array<{ label: string; house: HogwartsHouse }>>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ house: HogwartsHouse; speech: string } | null>(null);

  const handleSelectOption = async (opt: { label: string; house: HogwartsHouse }) => {
    const next = [...answers, opt];
    setAnswers(next);

    if (step < QUESTIONS.length - 1) {
      setStep(step + 1);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/sorting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: name.trim() || 'Apprentice',
          answers: next.map((a) => a.label),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setResult({
          house: data.house as HogwartsHouse,
          speech: data.speech,
        });
        setLoading(false);
        return;
      }
    } catch {
      // Fallback to deterministic tally if offline
    }

    const tally: Record<HogwartsHouse, number> = {
      Gryffindor: 0,
      Slytherin: 0,
      Ravenclaw: 0,
      Hufflepuff: 0,
    };
    next.forEach((a) => {
      tally[a.house] += 1;
    });
    const bestHouse = (Object.keys(tally) as HogwartsHouse[]).sort(
      (a, b) => tally[b] - tally[a],
    )[0];
    setResult({
      house: bestHouse,
      speech: `Difficult, very difficult... plenty of spirit here, and a thirst to prove yourself. I know just where to put you... ${bestHouse.toUpperCase()}!`,
    });
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/82 p-4">
      <div className="w-full max-w-xl rounded-lg border border-[#c9a24d]/40 bg-[#0d1018] p-7 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="text-xs tracking-wider text-[#c9a24d]">Great Hall Ceremony</p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#f5ecd7]">
              The Sorting Hat
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-white/15 px-3 py-1.5 text-xs text-[#c7c0b0] hover:border-[#c9a24d]/50 hover:text-white"
          >
            Back
          </button>
        </div>

        {!result && !loading && (
          <div className="mt-5 space-y-5">
            {step === 0 && (
              <div>
                <label
                  htmlFor="wizard-name-input"
                  className="block text-xs font-medium text-[#b9b1a0]"
                >
                  Your Wizarding Name
                </label>
                <input
                  id="wizard-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={28}
                  placeholder="Enter your name"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#141926] px-3.5 py-2 text-sm text-[#f5ecd7] outline-none focus:border-[#c9a24d]"
                />
              </div>
            )}

            <div>
              <p className="text-xs text-[#9c9586]">
                Question {step + 1} of {QUESTIONS.length}
              </p>
              <p className="mt-2 text-base leading-relaxed text-[#f0e6d2]">
                {QUESTIONS[step].prompt}
              </p>
            </div>

            <div className="space-y-2.5">
              {QUESTIONS[step].options.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleSelectOption(opt)}
                  className="w-full rounded border border-white/12 bg-[#141824] px-4 py-3 text-left text-sm text-[#e5dcc9] transition-colors hover:border-[#c9a24d]/70 hover:bg-[#1b2030]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="py-12 text-center">
            <p className="font-display text-lg text-[#d4af37]">
              “Hmm... let me see inside your mind...”
            </p>
            <p className="mt-2 text-xs text-[#9c9586]">The Sorting Hat is deliberating</p>
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-5 text-center">
            <div className="flex flex-col items-center gap-3">
              <HouseCrest house={result.house} size={68} />
              <h3 className="font-display text-3xl font-bold text-[#d4af37]">
                {result.house}
              </h3>
            </div>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[#e6decb]">
              “{result.speech}”
            </p>
            <button
              type="button"
              onClick={() => onComplete(name.trim() || 'Apprentice', result.house)}
              className="rounded border border-[#d4af37]/70 bg-[#2b2212] px-6 py-2.5 text-sm font-semibold text-[#f9e7b2] transition-colors hover:bg-[#3c2f18]"
            >
              Begin Your Hogwarts Year
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

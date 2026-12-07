import { Compass, Sparkles, X } from 'lucide-react';
import { LANDMARKS, SPELLS, type PlayerHudState } from '../types/game';

interface WorldMapModalProps {
  hud: PlayerHudState;
  onFastTravel: (landmarkId: string) => void;
  onClose: () => void;
}

export function WorldMapModal({ hud, onFastTravel, onClose }: WorldMapModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/85 p-4">
      <div className="wizarding-scroll max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-[#c9a24d]/40 bg-[#0d111a] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-[#c9a24d]" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5ecd7]">
                Marauder&apos;s Grounds &amp; Spellbook
              </h2>
              <p className="text-xs text-[#9c9586]">
                {hud.discoveredLandmarks.length} / {LANDMARKS.length} Landmarks Discovered ·{' '}
                {hud.house} ({hud.housePoints} Points)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 px-3 py-1.5 text-xs text-[#c7c0b0] hover:border-[#c9a24d]/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-[#c9a24d]">
              Apparate to Hogwarts Landmarks
            </h3>
            <div className="wizarding-scroll mt-2.5 max-h-[54vh] space-y-2 overflow-y-auto pr-1">
              {LANDMARKS.map((lm) => {
                const discovered = hud.discoveredLandmarks.includes(lm.id);
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(lm.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded border border-white/10 bg-[#131824] px-3.5 py-2.5 text-left transition-colors hover:border-[#c9a24d]/60 hover:bg-[#1a2132]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        {lm.floor && (
                          <span className="rounded border border-[#c9a24d]/40 bg-[#c9a24d]/10 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#e6c675]">
                            {lm.floor}
                          </span>
                        )}
                        <p className="text-sm font-medium text-[#f1e7d2]">{lm.name}</p>
                      </div>
                      <p className="text-xs text-[#8f897d]">{lm.subtitle}</p>
                    </div>
                    <span className="text-xs font-medium text-[#c9a24d]">
                      {discovered ? 'Apparate' : 'Explore'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#c9a24d]">
              <Sparkles className="h-3.5 w-3.5" />
              Known Spells &amp; Incantations
            </h3>
            <div className="mt-2.5 space-y-2">
              {SPELLS.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded border border-white/10 bg-[#121622] px-3.5 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#f1e7d2]">{sp.name}</span>
                    <span className="font-mono-tabular text-xs text-[#c9a24d]">
                      Key {sp.key} · {sp.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9b9487]">{sp.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

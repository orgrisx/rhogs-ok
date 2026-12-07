import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EnchantingModal } from './components/EnchantingModal';
import { HouseCrest } from './components/HouseCrest';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { PotionBrewingModal } from './components/PotionBrewingModal';
import { SortingModal } from './components/SortingModal';
import { SpellIcon } from './components/SpellIcon';
import { WorldMapModal } from './components/WorldMapModal';
import { HogwartsEngine } from './game/HogwartsEngine';
import { wizardingAudio } from './game/audio';
import {
  POTION_RECIPES,
  SPELLS,
  type GamePhase,
  type HogwartsHouse,
  type PlayerHudState,
  type SpellId,
} from './types/game';

const INITIAL_HUD: PlayerHudState = {
  playerName: 'Harry Evans',
  house: 'Gryffindor',
  housePoints: 120,
  health: 100,
  maxHealth: 100,
  focus: 100,
  maxFocus: 100,
  selectedSpell: 'expelliarmus',
  isFlying: false,
  isLumosActive: false,
  currentLocation: 'Hogwarts Great Hall & Courtyard',
  nearbyPrompt: null,
  nearbyNpcId: null,
  nearbyInteractableLabel: null,
  nearbyInteractableKind: null,
  inLiftCabin: false,
  liftCurrentFloor: 1,
  liftTargetFloor: 1,
  liftMoving: false,
  liftDoorsOpen: true,
  activeQuestIndex: 0,
  quests: [],
  discoveredLandmarks: ['courtyard'],
  recentToast: null,
  pointerLocked: false,
  potions: { wiggenweld: 1, felix_felicis: 0, invisibility: 0 },
  ingredients: {
    dittany: 2,
    mandrake_root: 1,
    fluxweed: 1,
    tentacula_leaf: 1,
    lacewing: 3,
    boomslang: 2,
    moonstone: 2,
    phoenix_feather: 1,
    bicorn_horn: 2,
  },
  activeBuffs: { felixSeconds: 0, invisibilitySeconds: 0 },
  wandLevel: 1,
  craftedGear: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HogwartsEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<PlayerHudState>(INITIAL_HUD);
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [brewModalOpen, setBrewModalOpen] = useState(false);
  const [enchantModalOpen, setEnchantModalOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [recentActions, setRecentActions] = useState<string[]>([]);
  const [loreModal, setLoreModal] = useState<{ title: string; text: string } | null>(null);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const hudHouseRef = useRef<HogwartsHouse>(hud.house);
  hudHouseRef.current = hud.house;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new HogwartsEngine(mount, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onTalkNpc: (npcId) => {
        setActiveNpcId(npcId);
        engine.setTalkingNpcId(npcId);
        engine.setDialogueOpen(true);
      },
      onInspectLore: async (subject) => {
        setLoreModal({ title: subject, text: 'Deciphering ancient Hogwarts runes...' });
        engine.setDialogueOpen(true);
        try {
          const res = await fetch('/api/lore/inspect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subject, house: hudHouseRef.current }),
          });
          const data = await res.json();
          if (!res.ok) {
            setLoreModal({
              title: subject,
              text: data.error || 'Unable to decipher the runes right now.',
            });
            return;
          }
          setLoreModal({
            title: subject,
            text: data.lore || 'The carved runes shimmer faintly beneath the Scottish starlight.',
          });
        } catch {
          setLoreModal({
            title: subject,
            text: 'The carved runes shimmer faintly beneath the Scottish starlight.',
          });
        }
      },
      onOpenBrewing: () => {
        setBrewModalOpen(true);
        engine.setDialogueOpen(true);
      },
      onOpenEnchanting: () => {
        setEnchantModalOpen(true);
        engine.setDialogueOpen(true);
      },
      onRecentAction: (summary) => {
        setRecentActions((prev) => [...prev.slice(-5), summary]);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPhase(phase);
  }, [phase]);

  // Global keyboard shortcuts for Title Enter/Space, Map (M), Dock (H), Pause (Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          setPhase('playing');
        }
        return;
      }

      if (phaseRef.current === 'playing') {
        if (e.code === 'Escape') {
          if (activeNpcId) {
            setActiveNpcId(null);
            engineRef.current?.setTalkingNpcId(null);
            engineRef.current?.setDialogueOpen(false);
          } else if (brewModalOpen) {
            setBrewModalOpen(false);
            engineRef.current?.setDialogueOpen(false);
          } else if (enchantModalOpen) {
            setEnchantModalOpen(false);
            engineRef.current?.setDialogueOpen(false);
          } else if (loreModal) {
            setLoreModal(null);
            engineRef.current?.setDialogueOpen(false);
          } else if (mapOpen) {
            setMapOpen(false);
            engineRef.current?.setDialogueOpen(false);
          } else {
            setPhase('paused');
          }
        } else if (!activeNpcId && !loreModal && !brewModalOpen && !enchantModalOpen) {
          if (e.code === 'KeyM') {
            setMapOpen((prev) => {
              const next = !prev;
              engineRef.current?.setDialogueOpen(next);
              return next;
            });
          } else if (e.code === 'KeyH') {
            setDockCollapsed((prev) => !prev);
          }
        }
      } else if (phaseRef.current === 'paused' && e.code === 'Escape') {
        setPhase('playing');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeNpcId, loreModal, mapOpen, brewModalOpen, enchantModalOpen]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    wizardingAudio.setMuted(next);
  };

  const handleSortingComplete = (name: string, house: HogwartsHouse) => {
    engineRef.current?.setStudentIdentity(name, house);
    setPhase('playing');
  };

  const handleSelectSpell = (spell: SpellId) => {
    engineRef.current?.selectSpell(spell);
  };

  const activeQuest = hud.quests[hud.activeQuestIndex] ?? hud.quests[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b10]">
      {/* Isolated 3D WebGL Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* TITLE SCREEN OVERLAY */}
      {phase === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#07090f]/85 via-transparent to-[#07090f]/55 p-8 md:p-12">
          <div className="flex items-start justify-between">
            <div className="text-xs tracking-wider text-[#d8ceb8]">
              Scottish Highlands · Open-World Wizarding Simulation
            </div>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto rounded border border-white/15 bg-[#0d1018]/85 p-2 text-[#e6decb] hover:border-[#c9a24d]/60"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            {/* Bespoke Inline SVG Hogwarts Title Crest */}
            <svg
              width="76"
              height="82"
              viewBox="0 0 80 86"
              fill="none"
              aria-hidden="true"
              className="mb-4"
            >
              <path
                d="M40 4L72 15V42C72 62 57.5 76.5 40 82C22.5 76.5 8 62 8 42V15L40 4Z"
                fill="#0d111b"
                fillOpacity="0.88"
                stroke="#d4af37"
                strokeWidth="2.2"
              />
              <path
                d="M40 12L64 20.5V41.5C64 57 53 68.2 40 73C27 68.2 16 57 16 41.5V20.5L40 12Z"
                stroke="#d4af37"
                strokeOpacity="0.4"
                strokeWidth="1.2"
              />
              <path
                d="M28 54L40 24L52 54M32.5 44H47.5"
                stroke="#f5e1a4"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="40" cy="18" r="2.2" fill="#ffd166" />
            </svg>

            <h1 className="font-display text-4xl font-bold tracking-wide text-[#f7eed8] md:text-6xl">
              HOGWARTS
            </h1>
            <p className="font-display mt-1.5 text-sm tracking-[0.28em] text-[#d4af37] md:text-base">
              REALMS OF MAGIC
            </p>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#d7cfbe]">
              Step onto the candlelit Viaduct Courtyard, master six iconic spells, soar above the
              Quidditch Pitch by broomstick, and converse freely with AI-driven professors and
              students.
            </p>

            <div className="pointer-events-auto mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="rounded border border-[#d4af37]/80 bg-[#2a2111] px-7 py-3 text-sm font-semibold text-[#faebc0] transition-colors hover:bg-[#3d2f18]"
              >
                Enter Hogwarts
              </button>
              <button
                type="button"
                onClick={() => setPhase('sorting')}
                className="rounded border border-white/20 bg-[#0e121c]/90 px-6 py-3 text-sm font-medium text-[#e6decb] transition-colors hover:border-[#c9a24d]/60 hover:text-white"
              >
                Sorting Hat Ceremony
              </button>
            </div>
          </div>

          <div className="text-center text-xs text-[#b6ad9a]">
            WASD Move · Mouse Look · 1–6 Spells · Click Cast · F Broomstick · E Talk · M Map · Esc Pause
          </div>
        </div>
      )}

      {/* SORTING HAT CEREMONY */}
      {phase === 'sorting' && (
        <SortingModal
          initialName={hud.playerName}
          onComplete={handleSortingComplete}
          onCancel={() => setPhase('title')}
        />
      )}

      {/* PLAYING HUD (pointer-events-none wrapper, >=85% unobstructed playfield, no backdrop-filter) */}
      {phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
          {/* Top Bar Clusters */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: House Crest, Points, Focus, Location */}
            <div className="flex items-center gap-3 rounded border border-[#c9a24d]/30 bg-[#0b0e16]/88 px-3.5 py-2.5">
              <HouseCrest house={hud.house} size={36} />
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#f5ecd7]">{hud.playerName}</span>
                  <span className="text-[#8e877a]">·</span>
                  <span className="text-[#d4af37]">{hud.house}</span>
                  <span className="text-[#8e877a]">·</span>
                  <span className="font-mono-tabular text-[#f5ecd7]">
                    {hud.housePoints} pts
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-white/10" title="Health">
                    <div
                      className="h-full bg-[#dc2626]"
                      style={{ width: `${Math.round((hud.health / hud.maxHealth) * 100)}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-24 overflow-hidden rounded-sm bg-white/10" title="Magical Focus">
                    <div
                      className="h-full bg-[#38bdf8]"
                      style={{ width: `${Math.round((hud.focus / hud.maxFocus) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-[#afa797]">{hud.currentLocation}</span>
                </div>
                {(hud.wandLevel > 1 ||
                  hud.activeBuffs.felixSeconds > 0 ||
                  hud.activeBuffs.invisibilitySeconds > 0 ||
                  hud.craftedGear.length > 0) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {hud.wandLevel > 1 && (
                      <span className="rounded border border-[#c9a24d]/35 bg-[#19150d] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#e6c675]">
                        Wand Tier {hud.wandLevel}
                      </span>
                    )}
                    {hud.activeBuffs.felixSeconds > 0 && (
                      <span className="rounded border border-[#f59e0b]/45 bg-[#241b0c] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#fde68a]">
                        Felix {Math.ceil(hud.activeBuffs.felixSeconds)}s
                      </span>
                    )}
                    {hud.activeBuffs.invisibilitySeconds > 0 && (
                      <span className="rounded border border-[#38bdf8]/45 bg-[#0e202d] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#bae6fd]">
                        Invisibility {Math.ceil(hud.activeBuffs.invisibilitySeconds)}s
                      </span>
                    )}
                    {hud.craftedGear.length > 0 && (
                      <span className="rounded border border-white/15 bg-[#121622] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#cfc6b4]">
                        {hud.craftedGear.length} Relic{hud.craftedGear.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Top-Right: Active Quest & Utility Buttons */}
            <div className="flex items-start gap-2.5">
              {activeQuest && (
                <div className="hidden max-w-xs rounded border border-white/12 bg-[#0b0e16]/88 px-3.5 py-2 md:block">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[#d4af37]">{activeQuest.title}</span>
                    <span className="font-mono-tabular text-[#c9c1b0]">
                      {activeQuest.progress}/{activeQuest.target}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#b4ac9c]">
                    {activeQuest.detail}
                  </p>
                </div>
              )}

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMapOpen(true);
                    engineRef.current?.setDialogueOpen(true);
                  }}
                  title="Marauder's Map (M)"
                  className="rounded border border-white/15 bg-[#0b0e16]/90 p-2 text-[#e3d9c6] hover:border-[#c9a24d]/60"
                >
                  <Compass className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  title={muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="rounded border border-white/15 bg-[#0b0e16]/90 p-2 text-[#e3d9c6] hover:border-[#c9a24d]/60"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('paused')}
                  title="Pause (Esc)"
                  className="rounded border border-white/15 bg-[#0b0e16]/90 p-2 text-[#e3d9c6] hover:border-[#c9a24d]/60"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Center Crosshair, Toast, & Contextual Prompt */}
          {!activeNpcId && !mapOpen && !loreModal && !brewModalOpen && !enchantModalOpen && (
            <div className="flex flex-col items-center justify-center gap-3">
              {hud.recentToast && (
                <div className="rounded border border-[#c9a24d]/45 bg-[#0c0f18]/92 px-4 py-1.5 text-xs font-medium text-[#f8e7b7]">
                  {hud.recentToast}
                </div>
              )}

              {/* Minimal aiming reticle */}
              <div className="h-2 w-2 rounded-full border border-[#f8e7b7]/80 bg-[#f8e7b7]/30" />

              {hud.nearbyPrompt && (
                <div className="rounded border border-white/15 bg-[#0b0e16]/90 px-3.5 py-1.5 text-xs text-[#f2e8d4]">
                  {hud.nearbyPrompt}
                </div>
              )}
            </div>
          )}

          {/* Bottom Dock Stack (Lift Floor Selector + Spell/Potion/Broom Dock) */}
          {!activeNpcId && !mapOpen && !loreModal && !brewModalOpen && !enchantModalOpen && (
            <div className="flex flex-col items-center gap-2">
              {hud.inLiftCabin && (
                <div className="pointer-events-auto rounded-md border border-[#d4af37]/50 bg-[#0b0e16]/95 px-3.5 py-2.5 shadow-xl">
                  <div className="mb-2 flex items-center justify-between gap-4 text-[11px]">
                    <span className="font-display font-semibold tracking-wide text-[#f3dfb0]">
                      HOGWARTS GRAND LIFT
                    </span>
                    <span className="font-mono-tabular text-[#c9c1b0]">
                      {hud.liftMoving
                        ? `Moving ${hud.liftCurrentFloor}F → ${hud.liftTargetFloor}F`
                        : `Docked at ${hud.liftCurrentFloor}F`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {(
                      [
                        { f: 1, hint: 'Great Hall · Washroom' },
                        { f: 2, hint: 'Potions · DADA' },
                        { f: 3, hint: 'Library · Commons' },
                        { f: 4, hint: 'Greenhouse · RoR' },
                        { f: 5, hint: 'Astronomy · Headmaster' },
                      ] as const
                    ).map((item) => {
                      const isCurrent = hud.liftCurrentFloor === item.f && !hud.liftMoving;
                      const isTarget = hud.liftTargetFloor === item.f && hud.liftMoving;
                      return (
                        <button
                          key={item.f}
                          type="button"
                          onClick={() => engineRef.current?.callLiftToFloor(item.f)}
                          className={`flex flex-col items-start rounded border px-2.5 py-1.5 text-left transition-colors ${
                            isTarget
                              ? 'border-[#38bdf8] bg-[#102636] text-[#e0f2fe]'
                              : isCurrent
                                ? 'border-[#d4af37] bg-[#2a2111] text-[#faebc0]'
                                : 'border-white/12 bg-[#131722] text-[#d5cdbc] hover:border-[#c9a24d]/60'
                          }`}
                        >
                          <span className="font-mono-tabular text-xs font-semibold">
                            [{item.f}] {item.f}F
                          </span>
                          <span className="text-[10px] text-[#9b9282]">{item.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setDockCollapsed((p) => !p)}
                className="pointer-events-auto inline-flex items-center gap-1 rounded border border-white/12 bg-[#0b0e16]/88 px-2.5 py-0.5 text-[11px] text-[#bdb4a2] hover:text-white"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="h-3 w-3" /> Show Spells (H)
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" /> Hide HUD (H)
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-md border border-[#c9a24d]/35 bg-[#0b0e16]/92 px-2.5 py-2">
                  {SPELLS.map((sp) => {
                    const selected = hud.selectedSpell === sp.id;
                    const activeLumos = sp.id === 'lumos' && hud.isLumosActive;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => handleSelectSpell(sp.id)}
                        className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs transition-colors ${
                          selected || activeLumos
                            ? 'border-[#d4af37] bg-[#241e13] text-[#faebc0]'
                            : 'border-white/10 bg-[#131722] text-[#cdc5b4] hover:border-white/25'
                        }`}
                      >
                        <SpellIcon spell={sp.id} color={sp.colorHex} />
                        <span className="font-mono-tabular text-[11px] text-[#9b9282]">
                          {sp.key}
                        </span>
                        <span className="whitespace-nowrap font-medium">{sp.incantation}</span>
                      </button>
                    );
                  })}

                  <div className="mx-1 h-5 w-px bg-white/15" />

                  {POTION_RECIPES.map((pot) => {
                    const count = hud.potions[pot.id] ?? 0;
                    return (
                      <button
                        key={pot.id}
                        type="button"
                        onClick={() => engineRef.current?.usePotion(pot.id)}
                        title={`${pot.name} (${pot.effectLabel})`}
                        className={`flex items-center gap-1.5 rounded border px-2 py-1.5 text-xs transition-colors ${
                          count > 0
                            ? 'border-white/15 bg-[#131722] text-[#e5dcc9] hover:border-[#c9a24d]/60'
                            : 'border-white/8 bg-[#0f131c] text-[#6d685e]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: pot.colorHex, opacity: count > 0 ? 1 : 0.4 }}
                        />
                        <span className="font-mono-tabular text-[11px] text-[#9b9282]">
                          {pot.key}
                        </span>
                        <span className="whitespace-nowrap font-mono-tabular text-[11px]">
                          ×{count}
                        </span>
                      </button>
                    );
                  })}

                  <div className="mx-1 h-5 w-px bg-white/15" />

                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleBroomstick()}
                    className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs transition-colors ${
                      hud.isFlying
                        ? 'border-[#38bdf8] bg-[#102636] text-[#d5f2ff]'
                        : 'border-white/10 bg-[#131722] text-[#cdc5b4] hover:border-white/25'
                    }`}
                  >
                    <SpellIcon spell="broom" color={hud.isFlying ? '#7dd3fc' : '#d4af37'} />
                    <span className="whitespace-nowrap">
                      {hud.isFlying ? 'Dismount (F)' : 'Broom (F)'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI NPC DIALOGUE MODAL */}
      {phase === 'playing' && activeNpcId && (
        <NpcDialogueModal
          npcId={activeNpcId}
          hud={hud}
          recentActions={recentActions}
          onClose={() => {
            setActiveNpcId(null);
            engineRef.current?.setTalkingNpcId(null);
            engineRef.current?.setDialogueOpen(false);
          }}
          onAwardPoints={(delta, reason) => {
            engineRef.current?.adjustHousePoints(delta, reason);
          }}
        />
      )}

      {/* RUNESTONE LORE INSPECTION MODAL */}
      {phase === 'playing' && loreModal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/78 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#c9a24d]/45 bg-[#0d111a] p-6 shadow-2xl">
            <p className="text-xs text-[#c9a24d]">Ancient Hogwarts Inscription</p>
            <h3 className="font-display mt-1 text-lg font-semibold text-[#f5ecd7]">
              {loreModal.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#e1d8c5]">{loreModal.text}</p>
            <button
              type="button"
              onClick={() => {
                setLoreModal(null);
                engineRef.current?.setDialogueOpen(false);
              }}
              className="mt-5 rounded border border-[#c9a24d]/60 bg-[#261f12] px-4 py-2 text-xs font-semibold text-[#f8e7b7] hover:bg-[#382d1a]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* POTIONS DUNGEON BREWING MODAL */}
      {phase === 'playing' && brewModalOpen && (
        <PotionBrewingModal
          hud={hud}
          onPreviewLiquid={(hex) => engineRef.current?.previewCauldronLiquid(hex)}
          onBrew={(recipeId) => engineRef.current?.brewPotion(recipeId)}
          onDrink={(potionId) => engineRef.current?.usePotion(potionId)}
          onClose={() => {
            setBrewModalOpen(false);
            engineRef.current?.setDialogueOpen(false);
          }}
        />
      )}

      {/* ROOM OF REQUIREMENT ENCHANTING MODAL */}
      {phase === 'playing' && enchantModalOpen && (
        <EnchantingModal
          hud={hud}
          onUpgradeWand={() => engineRef.current?.upgradeWand()}
          onCraftGear={(gearId) => engineRef.current?.craftGear(gearId)}
          onClose={() => {
            setEnchantModalOpen(false);
            engineRef.current?.setDialogueOpen(false);
          }}
        />
      )}

      {/* MARAUDER'S MAP & SPELLBOOK */}
      {phase === 'playing' && mapOpen && (
        <WorldMapModal
          hud={hud}
          onFastTravel={(id) => engineRef.current?.fastTravel(id)}
          onClose={() => {
            setMapOpen(false);
            engineRef.current?.setDialogueOpen(false);
          }}
        />
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/82 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[#c9a24d]/40 bg-[#0d1018] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-semibold text-[#f5ecd7]">
              Game Paused
            </h2>
            <p className="mt-1 text-xs text-[#9c9586]">
              {hud.playerName} · {hud.house} · {hud.housePoints} House Points
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="w-full rounded border border-[#d4af37]/70 bg-[#2a2111] py-2.5 text-sm font-semibold text-[#faebc0] hover:bg-[#3d2f18]"
              >
                Resume Exploration
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('playing');
                  setMapOpen(true);
                  engineRef.current?.setDialogueOpen(true);
                }}
                className="w-full rounded border border-white/15 bg-[#141824] py-2.5 text-sm text-[#e3d9c6] hover:border-[#c9a24d]/60"
              >
                Open Marauder&apos;s Map
              </button>
              <button
                type="button"
                onClick={() => setPhase('sorting')}
                className="w-full rounded border border-white/15 bg-[#141824] py-2.5 text-sm text-[#e3d9c6] hover:border-[#c9a24d]/60"
              >
                Re-take Sorting Hat Ceremony
              </button>
              <button
                type="button"
                onClick={() => setPhase('title')}
                className="w-full rounded border border-white/10 bg-[#10131c] py-2.5 text-sm text-[#a69e8e] hover:text-white"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

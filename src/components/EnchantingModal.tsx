import { Check, Shield, Sparkles, Wand2, X } from 'lucide-react';
import {
  CRAFT_GEAR,
  type CraftGearId,
  type PlayerHudState,
} from '../types/game';

interface EnchantingModalProps {
  hud: PlayerHudState;
  onUpgradeWand: () => void;
  onCraftGear: (gearId: CraftGearId) => void;
  onClose: () => void;
}

export function EnchantingModal({
  hud,
  onUpgradeWand,
  onCraftGear,
  onClose,
}: EnchantingModalProps) {
  const wandCost = hud.wandLevel === 1 ? 40 : 75;
  const wandMaxed = hud.wandLevel >= 3;
  const canUpgradeWand = !wandMaxed && hud.housePoints >= wandCost;
  const tierRoman = hud.wandLevel === 1 ? 'Tier I' : hud.wandLevel === 2 ? 'Tier II' : 'Tier III';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/85 p-4">
      <div className="wizarding-scroll max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#c9a24d]/45 bg-[#0d111a] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#c9a24d]" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5ecd7]">
                Room of Requirement · Enchanting Table
              </h2>
              <p className="text-xs text-[#9c9586]">
                Channel House Points into wand core mastery and enchanted Hogwarts attire.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded border border-[#c9a24d]/40 bg-[#1a1610] px-2.5 py-1 font-mono-tabular text-xs font-semibold text-[#f3dba0]">
              {hud.housePoints} pts
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close enchanting table"
              className="rounded border border-white/15 px-3 py-1.5 text-xs text-[#c7c0b0] hover:border-[#c9a24d]/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Wand Core Upgrade */}
        <div className="mt-5 rounded border border-[#c9a24d]/35 bg-[#121724] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded border border-[#c9a24d]/40 bg-[#1c1710] text-[#f3dba0]">
                <Wand2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#f5ecd7]">
                    Wand Core Resonance
                  </h3>
                  <span className="rounded border border-[#c9a24d]/35 bg-[#0b0e16] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#e6c675]">
                    {tierRoman}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#a59e8f]">
                  Each tier increases spell bolt size, Patronus reach, and reduces Focus cost by 2.
                </p>
              </div>
            </div>

            {wandMaxed ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#34d399]/35 bg-[#0f241d] px-3 py-1.5 text-xs font-medium text-[#a7f3d0]">
                <Check className="h-3.5 w-3.5" /> Max Tier
              </span>
            ) : (
              <button
                type="button"
                disabled={!canUpgradeWand}
                onClick={onUpgradeWand}
                className={`rounded border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  canUpgradeWand
                    ? 'border-[#d4af37]/75 bg-[#2a2111] text-[#faebc0] hover:bg-[#3d2f18]'
                    : 'cursor-not-allowed border-white/10 bg-[#141822] text-[#6d685e]'
                }`}
              >
                Upgrade Wand · {wandCost} pts
              </button>
            )}
          </div>
        </div>

        {/* Magical Gear Crafting */}
        <div className="mt-5 space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#c9a24d]">
            <Shield className="h-3.5 w-3.5" />
            Enchanted Artifacts &amp; Attire
          </h3>
          {CRAFT_GEAR.map((gear) => {
            const owned = hud.craftedGear.includes(gear.id);
            const affordable = hud.housePoints >= gear.costPoints;
            return (
              <div
                key={gear.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-white/10 bg-[#121622] p-4"
              >
                <div className="max-w-md">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#f5ecd7]">{gear.name}</span>
                    <span className="rounded border border-[#38bdf8]/35 bg-[#0f212e] px-1.5 py-0.5 text-[10px] font-medium text-[#bae6fd]">
                      {gear.bonusLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9f988a]">{gear.description}</p>
                </div>

                {owned ? (
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#34d399]/35 bg-[#0f241d] px-3 py-1.5 text-xs font-medium text-[#a7f3d0]">
                    <Check className="h-3.5 w-3.5" /> Equipped
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onCraftGear(gear.id)}
                    className={`rounded border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      affordable
                        ? 'border-[#d4af37]/75 bg-[#2a2111] text-[#faebc0] hover:bg-[#3d2f18]'
                        : 'cursor-not-allowed border-white/10 bg-[#141822] text-[#6d685e]'
                    }`}
                  >
                    Craft · {gear.costPoints} pts
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

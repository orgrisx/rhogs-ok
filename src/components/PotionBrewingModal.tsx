import { FlaskConical, Flame, Sparkles, X } from 'lucide-react';
import {
  INGREDIENTS,
  POTION_RECIPES,
  type PlayerHudState,
  type PotionId,
} from '../types/game';

interface PotionBrewingModalProps {
  hud: PlayerHudState;
  onPreviewLiquid: (colorHex: number) => void;
  onBrew: (recipeId: PotionId) => void;
  onDrink: (potionId: PotionId) => void;
  onClose: () => void;
}

export function PotionBrewingModal({
  hud,
  onPreviewLiquid,
  onBrew,
  onDrink,
  onClose,
}: PotionBrewingModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/85 p-4">
      <div className="wizarding-scroll max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-[#c9a24d]/45 bg-[#0d111a] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="h-5 w-5 text-[#c9a24d]" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5ecd7]">
                Potions Dungeon · Master Brewing Cauldron
              </h2>
              <p className="text-xs text-[#9c9586]">
                Combine harvested Wizarding ingredients to brew restorative and luck draughts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close brewing station"
            className="rounded border border-white/15 px-3 py-1.5 text-xs text-[#c7c0b0] hover:border-[#c9a24d]/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <h3 className="text-xs font-semibold tracking-wide text-[#c9a24d]">
            Ingredient Satchel
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {INGREDIENTS.map((ing) => {
              const count = hud.ingredients[ing.id] ?? 0;
              return (
                <div
                  key={ing.id}
                  className="flex items-center justify-between rounded border border-white/10 bg-[#121622] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: ing.colorHex }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#efe5cf]">{ing.name}</p>
                      <p className="truncate text-[10px] text-[#8d867a]">{ing.origin}</p>
                    </div>
                  </div>
                  <span className="ml-2 font-mono-tabular text-xs font-semibold text-[#d4af37]">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#c9a24d]">
            <Sparkles className="h-3.5 w-3.5" />
            Potion Recipes
          </h3>
          {POTION_RECIPES.map((recipe) => {
            const canBrew = recipe.ingredients.every((id) => (hud.ingredients[id] ?? 0) >= 1);
            const carried = hud.potions[recipe.id] ?? 0;

            return (
              <div
                key={recipe.id}
                className="rounded border border-white/12 bg-[#121724] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-white/25"
                      style={{ backgroundColor: recipe.colorHex }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#f5ecd7]">
                          {recipe.name}
                        </span>
                        <span className="rounded border border-white/12 bg-[#0b0e16] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#b9b09e]">
                          Key {recipe.key}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#d4af37]">{recipe.effectLabel}</p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#cfc6b4]">
                    In Satchel: {carried}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#9f988a]">{recipe.description}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {recipe.ingredients.map((ingId) => {
                      const def = INGREDIENTS.find((i) => i.id === ingId);
                      const have = (hud.ingredients[ingId] ?? 0) >= 1;
                      return (
                        <span
                          key={ingId}
                          className={`rounded border px-2 py-0.5 text-[11px] ${
                            have
                              ? 'border-white/15 bg-[#0c1019] text-[#dcd3c0]'
                              : 'border-[#ef4444]/40 bg-[#2a1215] text-[#fca5a5]'
                          }`}
                        >
                          {def?.name ?? ingId}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewLiquid(recipe.liquidHex)}
                      className="rounded border border-white/15 bg-[#0f1420] px-2.5 py-1.5 text-xs text-[#d6cebc] hover:border-[#c9a24d]/50 hover:text-white"
                    >
                      Preview in Cauldron
                    </button>
                    {carried > 0 && (
                      <button
                        type="button"
                        onClick={() => onDrink(recipe.id)}
                        className="rounded border border-[#38bdf8]/45 bg-[#102636] px-2.5 py-1.5 text-xs font-medium text-[#d5f2ff] hover:bg-[#16344a]"
                      >
                        Drink
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canBrew}
                      onClick={() => onBrew(recipe.id)}
                      className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        canBrew
                          ? 'border-[#d4af37]/75 bg-[#2a2111] text-[#faebc0] hover:bg-[#3d2f18]'
                          : 'cursor-not-allowed border-white/10 bg-[#141822] text-[#6d685e]'
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      Stir &amp; Brew
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

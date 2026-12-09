import React from 'react';
import { Check, Coins, Lock, Shield, Sparkles, Wind, X, Zap } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { CharacterConfig, CharacterId, SaveData } from '../types/game';

interface CharacterDrawerProps {
  save: SaveData;
  onSelectCharacter: (id: CharacterId) => void;
  onUnlockCharacter: (char: CharacterConfig) => void;
  onClose: () => void;
}

export const CharacterDrawer: React.FC<CharacterDrawerProps> = ({
  save,
  onSelectCharacter,
  onUnlockCharacter,
  onClose,
}) => {
  const renderIcon = (id: CharacterId) => {
    switch (id) {
      case 'kai':
        return <Zap className="w-5 h-5" />;
      case 'nova':
        return <Wind className="w-5 h-5" />;
      case 'rex':
        return <Shield className="w-5 h-5" />;
      case 'sora':
        return <Sparkles className="w-5 h-5" />;
    }
  };

  return (
    <div className="absolute inset-0 z-30 bg-[#050811]/75 flex items-end sm:items-center justify-center sm:p-6">
      <div className="w-full max-w-2xl bg-[#0f172a] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Grab handle on mobile */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-600 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Select Runner</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Each runner has a unique passive trait and active signature ability
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="w-4 h-4" />
              {save.totalCoins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close runner selection"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Character Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {CHARACTERS.map((char) => {
            const isUnlocked = save.unlockedCharacters.includes(char.id);
            const isSelected = save.selectedCharacter === char.id;
            const canAfford = save.totalCoins >= char.unlockCost;

            return (
              <div
                key={char.id}
                onClick={() => {
                  if (isUnlocked) onSelectCharacter(char.id);
                }}
                className={`rounded-2xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-slate-800/90 border-amber-400'
                    : isUnlocked
                    ? 'bg-slate-900/90 border-white/10 hover:border-white/25 cursor-pointer'
                    : 'bg-slate-900/60 border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-950 font-bold shrink-0"
                        style={{ backgroundColor: char.accentColor }}
                      >
                        {renderIcon(char.id)}
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-white leading-tight">
                          {char.name} · {char.codename}
                        </h3>
                        <p className="text-xs text-slate-400">{char.role}</p>
                      </div>
                    </div>
                  </div>

                  {/* Active Ability */}
                  <div className="mt-3 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>Active: {char.ability.name}</span>
                      <span className="text-slate-400 tabular-nums">{char.ability.cooldownSec}s CD</span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {char.ability.description}
                    </p>
                  </div>

                  {/* Passive Trait */}
                  <div className="mt-2.5 text-xs">
                    <span className="font-semibold text-sky-300">Passive · {char.ability.passiveName}: </span>
                    <span className="text-slate-300">{char.ability.passiveDescription}</span>
                  </div>
                </div>

                {/* Action Button */}
                <div className="pt-1">
                  {isSelected ? (
                    <div className="w-full min-h-[44px] rounded-xl bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5">
                      <Check className="w-4 h-4" />
                      Selected
                    </div>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCharacter(char.id);
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center active:scale-95 transition-transform"
                    >
                      Select Runner
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnlockCharacter(char);
                      }}
                      className={`w-full min-h-[44px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                        canAfford
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-4 h-4" />
                      <span>Unlock · {char.unlockCost} Coins</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

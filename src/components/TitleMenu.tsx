import React from 'react';
import {
  Coins,
  Play,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CharacterConfig, GraphicsQuality, SaveData } from '../types/game';

interface TitleMenuProps {
  save: SaveData;
  character: CharacterConfig;
  onPlay: () => void;
  onOpenCharacters: () => void;
  onOpenUpgrades: () => void;
  onToggleMute: () => void;
  onToggleQuality: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  save,
  character,
  onPlay,
  onOpenCharacters,
  onOpenUpgrades,
  onToggleMute,
  onToggleQuality,
}) => {
  const qualityLabel: Record<GraphicsQuality, string> = {
    ultra: 'HD Ultra',
    balanced: '60fps Eco',
  };

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Brand + Coins + Sound/Graphics Controls */}
      <header className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Metro Dash
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-[#0b1120]/85 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold text-amber-300 tabular-nums">
            <Coins className="w-4 h-4 shrink-0" />
            <span>{save.totalCoins.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onToggleQuality}
            className="min-h-[44px] px-3 rounded-xl bg-[#0b1120]/85 border border-white/15 text-xs font-semibold text-slate-200 hover:border-white/30 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            aria-label="Toggle graphics quality"
          >
            {qualityLabel[save.quality]}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0b1120]/85 border border-white/15 flex items-center justify-center text-white hover:border-white/30 active:scale-95 transition-transform"
            aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {save.muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Center stays open so the 3D character showcase on the tracks shines */}
      <div className="flex-1" />

      {/* Bottom Dock: Selected Runner Info + Nav + Primary Play CTA */}
      <div className="w-full max-w-xl mx-auto flex flex-col gap-3 pointer-events-auto">
        {/* Selected Runner Quick Card */}
        <div className="rounded-2xl bg-[#0b1120]/88 border border-white/15 p-3.5 sm:p-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: character.accentColor }}
              />
              <span className="font-display text-lg font-bold text-white truncate">
                {character.name} — {character.codename}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 line-clamp-1">
              {character.ability.name}: {character.ability.description}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1 text-slate-200">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                Best {save.highScore.toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span>{save.bestDistance}m max</span>
              <span aria-hidden="true">·</span>
              <span>{save.hoverboards} boards</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCharacters}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 active:scale-95 transition-transform"
          >
            Switch
          </button>
        </div>

        {/* Action Bar: Runners, Upgrades, Primary Play */}
        <div className="grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={onOpenCharacters}
            className="col-span-1 min-h-[54px] rounded-2xl bg-[#0b1120]/90 border border-white/15 hover:border-white/30 flex flex-col items-center justify-center gap-1 text-white active:scale-95 transition-transform"
          >
            <Users className="w-5 h-5 text-sky-400" />
            <span className="text-[11px] font-semibold">Runners</span>
          </button>

          <button
            type="button"
            onClick={onOpenUpgrades}
            className="col-span-1 min-h-[54px] rounded-2xl bg-[#0b1120]/90 border border-white/15 hover:border-white/30 flex flex-col items-center justify-center gap-1 text-white active:scale-95 transition-transform"
          >
            <Zap className="w-5 h-5 text-amber-400" />
            <span className="text-[11px] font-semibold">Boosts</span>
          </button>

          <button
            type="button"
            onClick={onPlay}
            className="col-span-2 min-h-[54px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-[0.98] transition-transform"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Tap to Run</span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-300/85">
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          <span>Swipe or use Arrow keys · Double-tap or Space for Hoverboard · E for Ability</span>
        </div>
      </div>
    </div>
  );
};

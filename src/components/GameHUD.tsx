import React from 'react';
import {
  Coins,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Wind,
  Zap,
  Home,
} from 'lucide-react';
import { CharacterConfig, GameHudSnapshot, PowerUpType } from '../types/game';

interface GameHUDProps {
  hud: GameHudSnapshot;
  character: CharacterConfig;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitMenu: () => void;
  onTriggerAbility: () => void;
  onTriggerHoverboard: () => void;
}

const POWERUP_META: Record<PowerUpType, { label: string; color: string }> = {
  magnet: { label: 'Magnet', color: '#ef4444' },
  jetpack: { label: 'Jetpack', color: '#f59e0b' },
  multiplier: { label: '2x Score', color: '#38bdf8' },
  sneakers: { label: 'Sneakers', color: '#10b981' },
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  character,
  onPause,
  onResume,
  onRestart,
  onExitMenu,
  onTriggerAbility,
  onTriggerHoverboard,
}) => {
  const cooldownPct =
    hud.abilityMaxCooldown > 0
      ? Math.max(0, Math.min(1, 1 - hud.abilityCooldown / hud.abilityMaxCooldown))
      : 1;
  const abilityReady = !hud.abilityActive && hud.abilityCooldown <= 0.05;

  const renderAbilityIcon = () => {
    switch (character.ability.id) {
      case 'volt_dash':
        return <Zap className="w-6 h-6" />;
      case 'sky_vault':
        return <Wind className="w-6 h-6" />;
      case 'shockwave_slam':
        return <Shield className="w-6 h-6" />;
      case 'ghost_phase':
        return <Sparkles className="w-6 h-6" />;
    }
  };

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: Score, Coins, Pause */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Pause & Active Status */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={hud.phase === 'paused' ? onResume : onPause}
            aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0b1120]/85 border border-white/15 flex items-center justify-center text-white active:scale-95 transition-transform"
          >
            {hud.phase === 'paused' ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
          </button>

          {/* Active Power-Up Timers */}
          {hud.activePowerUps.length > 0 && (
            <div className="flex flex-col gap-1.5 mt-1">
              {hud.activePowerUps.map((p) => {
                const meta = POWERUP_META[p.type];
                const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
                return (
                  <div
                    key={p.type}
                    className="w-28 rounded-lg bg-[#0b1120]/85 border border-white/10 px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-100">
                      <span>{meta.label}</span>
                      <span className="tabular-nums text-slate-300">{p.remaining.toFixed(0)}s</span>
                    </div>
                    <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full transition-all duration-100"
                        style={{ width: `${pct}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Tabular Score, Distance & Coins */}
        <div className="flex flex-col items-end bg-[#0b1120]/85 border border-white/15 rounded-2xl px-3.5 py-2">
          <div className="flex items-baseline gap-2">
            {hud.multiplier > 1 && (
              <span className="font-display text-xs font-bold text-amber-400 tabular-nums">
                {hud.multiplier}x
              </span>
            )}
            <span className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums leading-none">
              {hud.score.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300 mt-1 tabular-nums">
            <span>{hud.distance}m</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
              <Coins className="w-3.5 h-3.5" />
              {hud.runCoins}
            </span>
          </div>
        </div>
      </div>

      {/* Center Subtle Event Banner */}
      <div className="flex flex-col items-center justify-center pointer-events-none">
        {hud.lastEventBanner && hud.phase === 'playing' && (
          <div
            className="px-4 py-1.5 rounded-lg bg-[#0b1120]/85 border border-white/20 font-display text-sm sm:text-base font-bold tracking-wide text-amber-300 shadow-lg"
            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}
          >
            {hud.lastEventBanner}
          </div>
        )}
      </div>

      {/* Bottom Thumb Zone Controls */}
      {hud.phase === 'playing' && (
        <div className="flex items-end justify-between gap-4 pb-1 sm:pb-2">
          {/* Left Thumb: Hoverboard + Shield indicator */}
          <div className="flex flex-col items-start gap-2 pointer-events-auto">
            {hud.shieldActive && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0b1120]/85 border border-sky-400/40 text-xs font-semibold text-sky-300">
                <Shield className="w-3.5 h-3.5" />
                <span>Shield Ready</span>
              </div>
            )}

            <button
              type="button"
              onClick={onTriggerHoverboard}
              disabled={hud.hoverboardActive || hud.hoverboards <= 0}
              className={`min-h-[52px] px-3.5 rounded-2xl border flex items-center gap-2.5 transition-transform active:scale-95 ${
                hud.hoverboardActive
                  ? 'bg-sky-500/90 border-sky-300 text-slate-950'
                  : hud.hoverboards > 0
                  ? 'bg-[#0b1120]/90 border-white/20 text-white hover:border-sky-400'
                  : 'bg-[#0b1120]/60 border-white/10 text-slate-500'
              }`}
            >
              <div className="text-left">
                <div className="text-xs font-bold leading-tight whitespace-nowrap">
                  {hud.hoverboardActive
                    ? `Board ${Math.ceil(hud.hoverboardRemaining)}s`
                    : 'Hoverboard'}
                </div>
                <div className="text-[11px] opacity-80 tabular-nums">
                  {hud.hoverboardActive ? 'Active' : `${hud.hoverboards} left · Space`}
                </div>
              </div>
            </button>
          </div>

          {/* Subtle Swipe Hint on early meters */}
          {hud.distance < 45 && (
            <div className="hidden sm:block text-xs font-medium text-slate-200/80 bg-[#0b1120]/75 px-3 py-1.5 rounded-lg border border-white/10">
              Swipe / Arrows to Move, Jump & Slide
            </div>
          )}

          {/* Right Thumb: Unique Character Ability Button */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={onTriggerAbility}
              disabled={!abilityReady}
              className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-white"
              style={{
                backgroundColor: hud.abilityActive
                  ? character.accentColor
                  : abilityReady
                  ? '#0f172a'
                  : 'rgba(15, 23, 42, 0.85)',
                color: hud.abilityActive ? '#09090b' : abilityReady ? '#ffffff' : '#94a3b8',
                boxShadow: abilityReady
                  ? `0 0 22px ${character.accentColor}66`
                  : 'none',
              }}
              aria-label={`Activate ${character.ability.name}`}
            >
              {/* Circular Cooldown Ring */}
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke={hud.abilityActive ? '#ffffff' : character.accentColor}
                  strokeWidth="4"
                  strokeDasharray={182.2}
                  strokeDashoffset={182.2 * (1 - (hud.abilityActive ? 1 : cooldownPct))}
                  strokeLinecap="round"
                />
              </svg>
              <div className="relative flex flex-col items-center">
                {renderAbilityIcon()}
                <span className="text-[10px] font-bold mt-0.5 tabular-nums">
                  {hud.abilityActive
                    ? `${hud.abilityRemaining.toFixed(1)}s`
                    : abilityReady
                    ? 'Ready'
                    : `${Math.ceil(hud.abilityCooldown)}s`}
                </span>
              </div>
            </button>
            <span className="text-[11px] font-semibold text-slate-200 bg-[#0b1120]/80 px-2 py-0.5 rounded-md">
              {character.ability.name}
            </span>
          </div>
        </div>
      )}

      {/* Pause Overlay Modal */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 bg-[#070b14]/80 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-3xl bg-[#0f172a] border border-white/15 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white text-center">
              Run Paused
            </h2>
            <div className="flex items-center justify-center gap-3 text-sm text-slate-300 mt-2 tabular-nums">
              <span>Score {hud.score.toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.distance}m</span>
              <span aria-hidden="true">·</span>
              <span>{hud.runCoins} coins</span>
            </div>

            <div className="flex flex-col gap-3 mt-6">
              <button
                type="button"
                onClick={onResume}
                className="w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Play className="w-5 h-5" />
                Resume Run
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={onExitMenu}
                className="w-full min-h-[48px] rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Home className="w-4 h-4" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

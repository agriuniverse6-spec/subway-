import React from 'react';
import { Coins, Home, RotateCcw, Trophy, Users } from 'lucide-react';
import { GameHudSnapshot } from '../types/game';

interface GameOverSheetProps {
  hud: GameHudSnapshot;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onOpenCharacters: () => void;
  onBackMenu: () => void;
}

export const GameOverSheet: React.FC<GameOverSheetProps> = ({
  hud,
  isNewBest,
  onPlayAgain,
  onOpenCharacters,
  onBackMenu,
}) => {
  return (
    <div className="absolute inset-0 z-20 bg-[#050811]/75 flex items-end sm:items-center justify-center sm:p-6">
      <div className="w-full max-w-md bg-[#0f172a] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
        <div className="text-center">
          {isNewBest ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 mb-1">
              <Trophy className="w-4 h-4" />
              <span>New High Score</span>
            </div>
          ) : (
            <div className="text-xs font-semibold text-slate-400 mb-1">Run Complete</div>
          )}

          <h2 className="font-display text-4xl font-bold text-white tabular-nums">
            {hud.score.toLocaleString()}
          </h2>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            Best Score {hud.highScore.toLocaleString()}
          </p>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <div className="rounded-2xl bg-slate-900 border border-white/10 p-3.5 text-center">
            <div className="text-xs text-slate-400">Distance</div>
            <div className="font-display text-xl font-bold text-white mt-0.5 tabular-nums">
              {hud.distance}m
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-white/10 p-3.5 text-center">
            <div className="text-xs text-slate-400">Coins Collected</div>
            <div className="font-display text-xl font-bold text-amber-300 mt-0.5 inline-flex items-center justify-center gap-1.5 tabular-nums">
              <Coins className="w-4 h-4" />
              {hud.runCoins}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 mt-6">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full min-h-[52px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <RotateCcw className="w-5 h-5" />
            Play Again
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenCharacters}
              className="min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Users className="w-4 h-4 text-sky-400" />
              Runners
            </button>
            <button
              type="button"
              onClick={onBackMenu}
              className="min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Home className="w-4 h-4" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Coins, Magnet, Rocket, Sparkles, TrendingUp, X } from 'lucide-react';
import { PowerUpType, SaveData } from '../types/game';

interface UpgradesDrawerProps {
  save: SaveData;
  onUpgradePowerUp: (type: PowerUpType, cost: number) => void;
  onBuyHoverboard: () => void;
  onClose: () => void;
}

const UPGRADE_ITEMS: Array<{
  type: PowerUpType;
  name: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    type: 'magnet',
    name: 'Coin Magnet',
    desc: 'Pulls coins from all 3 lanes longer',
    icon: <Magnet className="w-5 h-5 text-rose-400" />,
  },
  {
    type: 'jetpack',
    name: 'Jetpack Flight',
    desc: 'Extends high-altitude coin flight',
    icon: <Rocket className="w-5 h-5 text-amber-400" />,
  },
  {
    type: 'multiplier',
    name: '2x Score Boost',
    desc: 'Extends double-score multiplier timer',
    icon: <TrendingUp className="w-5 h-5 text-sky-400" />,
  },
  {
    type: 'sneakers',
    name: 'Super Sneakers',
    desc: 'Longer high-jump clearance over trains',
    icon: <Sparkles className="w-5 h-5 text-emerald-400" />,
  },
];

export const UpgradesDrawer: React.FC<UpgradesDrawerProps> = ({
  save,
  onUpgradePowerUp,
  onBuyHoverboard,
  onClose,
}) => {
  const boardCost = 45;

  return (
    <div className="absolute inset-0 z-30 bg-[#050811]/75 flex items-end sm:items-center justify-center sm:p-6">
      <div className="w-full max-w-lg bg-[#0f172a] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="sm:hidden w-10 h-1.5 bg-slate-600 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Power Boosts & Gear</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Upgrade power-up durations and stock up on crash-saving hoverboards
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
              aria-label="Close upgrades"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3">
          {/* Hoverboard Stock Row */}
          <div className="rounded-2xl bg-slate-900 border border-sky-400/30 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-white">Hoverboard Pack (+1)</div>
              <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                Owned: {save.hoverboards} · Absorbs 1 crash while riding
              </div>
            </div>
            <button
              type="button"
              disabled={save.totalCoins < boardCost}
              onClick={onBuyHoverboard}
              className={`min-h-[44px] px-4 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 active:scale-95 transition-transform ${
                save.totalCoins >= boardCost
                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Buy · {boardCost}
            </button>
          </div>

          {/* Upgradeable Power-Ups */}
          {UPGRADE_ITEMS.map((item) => {
            const level = save.upgrades[item.type] ?? 1;
            const maxLevel = 5;
            const isMax = level >= maxLevel;
            const cost = level * 80;
            const canAfford = save.totalCoins >= cost;

            return (
              <div
                key={item.type}
                className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white truncate">{item.name}</span>
                      <span className="text-xs text-slate-400 tabular-nums">Lv {level}/{maxLevel}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{item.desc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isMax || !canAfford}
                  onClick={() => onUpgradePowerUp(item.type, cost)}
                  className={`min-h-[44px] px-4 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 active:scale-95 transition-transform ${
                    isMax
                      ? 'bg-slate-800 text-emerald-400'
                      : canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isMax ? 'Maxed' : `Upgrade · ${cost}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterDrawer } from './components/CharacterDrawer';
import { GameHUD } from './components/GameHUD';
import { GameOverSheet } from './components/GameOverSheet';
import { TitleMenu } from './components/TitleMenu';
import { UpgradesDrawer } from './components/UpgradesDrawer';
import { CHARACTERS, loadSaveData, persistSaveData } from './data/characters';
import { soundEngine } from './game/audio';
import { MetroEngine } from './game/MetroEngine';
import {
  CharacterConfig,
  CharacterId,
  GameHudSnapshot,
  PowerUpType,
  SaveData,
} from './types/game';

const INITIAL_HUD: GameHudSnapshot = {
  phase: 'menu',
  score: 0,
  distance: 0,
  runCoins: 0,
  totalCoins: 0,
  highScore: 0,
  multiplier: 1,
  speedKmh: 62,
  hoverboards: 3,
  hoverboardActive: false,
  hoverboardRemaining: 0,
  shieldActive: false,
  abilityActive: false,
  abilityRemaining: 0,
  abilityCooldown: 0,
  abilityMaxCooldown: 15,
  activePowerUps: [],
  chaserDanger: 0,
  comboCount: 0,
  lastEventBanner: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetroEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [activeSheet, setActiveSheet] = useState<'none' | 'characters' | 'upgrades'>('none');
  const [isNewBest, setIsNewBest] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const saveRef = useRef(save);
  saveRef.current = save;

  const selectedCharacter = useMemo(
    () => CHARACTERS.find((c) => c.id === save.selectedCharacter) ?? CHARACTERS[0],
    [save.selectedCharacter]
  );

  // Sync audio mute state
  useEffect(() => {
    soundEngine.setMuted(save.muted);
  }, [save.muted]);

  // Persist save changes
  useEffect(() => {
    persistSaveData(save);
    engineRef.current?.syncSaveMeta({
      totalCoins: save.totalCoins,
      highScore: save.highScore,
      hoverboards: save.hoverboards,
      upgrades: save.upgrades,
      quality: save.quality,
    });
  }, [save]);

  // Initialize Three.js MetroEngine once on mount
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initial = saveRef.current;
    const engine = new MetroEngine(
      mount,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onRunEnd: ({ score, distance, coinsEarned, hoverboardsRemaining }) => {
          setSave((prev) => {
            const beatBest = score > prev.highScore;
            setIsNewBest(beatBest);
            return {
              ...prev,
              totalCoins: prev.totalCoins + coinsEarned,
              highScore: Math.max(prev.highScore, score),
              bestDistance: Math.max(prev.bestDistance, distance),
              hoverboards: hoverboardsRemaining,
            };
          });
        },
      },
      {
        characterId: initial.selectedCharacter,
        upgrades: initial.upgrades,
        totalCoins: initial.totalCoins,
        highScore: initial.highScore,
        hoverboards: initial.hoverboards,
        quality: initial.quality,
      }
    );

    engineRef.current = engine;

    const canvas = mount.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleLost);
    canvas?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleLost);
      canvas?.removeEventListener('webglcontextrestored', handleRestored);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handlePlay = useCallback(() => {
    setActiveSheet('none');
    setIsNewBest(false);
    engineRef.current?.startRun();
  }, []);

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    soundEngine.playSwipe();
    setSave((prev) => ({ ...prev, selectedCharacter: id }));
    engineRef.current?.setCharacter(id);
  }, []);

  const handleUnlockCharacter = useCallback((char: CharacterConfig) => {
    setSave((prev) => {
      if (prev.unlockedCharacters.includes(char.id) || prev.totalCoins < char.unlockCost) {
        return prev;
      }
      soundEngine.playPowerUp();
      return {
        ...prev,
        totalCoins: prev.totalCoins - char.unlockCost,
        unlockedCharacters: [...prev.unlockedCharacters, char.id],
        selectedCharacter: char.id,
      };
    });
    engineRef.current?.setCharacter(char.id);
  }, []);

  const handleUpgradePowerUp = useCallback((type: PowerUpType, cost: number) => {
    setSave((prev) => {
      const curr = prev.upgrades[type] ?? 1;
      if (curr >= 5 || prev.totalCoins < cost) return prev;
      soundEngine.playPowerUp();
      return {
        ...prev,
        totalCoins: prev.totalCoins - cost,
        upgrades: {
          ...prev.upgrades,
          [type]: curr + 1,
        },
      };
    });
  }, []);

  const handleBuyHoverboard = useCallback(() => {
    const cost = 45;
    setSave((prev) => {
      if (prev.totalCoins < cost) return prev;
      soundEngine.playCoin(4);
      return {
        ...prev,
        totalCoins: prev.totalCoins - cost,
        hoverboards: prev.hoverboards + 1,
      };
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleToggleQuality = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      quality: prev.quality === 'ultra' ? 'balanced' : 'ultra',
    }));
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1120]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 bg-[#0b1120] flex flex-col items-center justify-center p-6 text-center">
          <h2 className="font-display text-xl font-bold text-white">Graphics Context Paused</h2>
          <p className="text-sm text-slate-400 mt-2 max-w-xs">
            Restoring 3D hardware acceleration. Tap below if the scene does not resume automatically.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Reload Game
          </button>
        </div>
      )}

      {/* Title Screen */}
      {hud.phase === 'menu' && (
        <TitleMenu
          save={save}
          character={selectedCharacter}
          onPlay={handlePlay}
          onOpenCharacters={() => setActiveSheet('characters')}
          onOpenUpgrades={() => setActiveSheet('upgrades')}
          onToggleMute={handleToggleMute}
          onToggleQuality={handleToggleQuality}
        />
      )}

      {/* In-Game & Pause HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHUD
          hud={hud}
          character={selectedCharacter}
          onPause={() => engineRef.current?.pauseRun()}
          onResume={() => engineRef.current?.resumeRun()}
          onRestart={handlePlay}
          onExitMenu={() => engineRef.current?.returnToMenu()}
          onTriggerAbility={() => engineRef.current?.triggerCharacterAbility()}
          onTriggerHoverboard={() => engineRef.current?.triggerHoverboard()}
        />
      )}

      {/* Game Over Sheet */}
      {hud.phase === 'gameover' && activeSheet === 'none' && (
        <GameOverSheet
          hud={hud}
          isNewBest={isNewBest}
          onPlayAgain={handlePlay}
          onOpenCharacters={() => {
            engineRef.current?.returnToMenu();
            setActiveSheet('characters');
          }}
          onBackMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Character Roster & Ability Drawer */}
      {activeSheet === 'characters' && (
        <CharacterDrawer
          save={save}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {/* Power-Ups & Hoverboard Drawer */}
      {activeSheet === 'upgrades' && (
        <UpgradesDrawer
          save={save}
          onUpgradePowerUp={handleUpgradePowerUp}
          onBuyHoverboard={handleBuyHoverboard}
          onClose={() => setActiveSheet('none')}
        />
      )}
    </main>
  );
}

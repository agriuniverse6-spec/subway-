export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type CharacterId = 'kai' | 'nova' | 'rex' | 'sora';

export type PowerUpType = 'magnet' | 'jetpack' | 'multiplier' | 'sneakers';

export type GraphicsQuality = 'ultra' | 'balanced';

export interface CharacterAbility {
  id: 'volt_dash' | 'sky_vault' | 'shockwave_slam' | 'ghost_phase';
  name: string;
  cooldownSec: number;
  durationSec: number;
  description: string;
  passiveName: string;
  passiveDescription: string;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  codename: string;
  role: string;
  unlockCost: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  ability: CharacterAbility;
  stats: {
    speedBonus: number; // multiplier on base acceleration feel
    jumpMultiplier: number;
    magnetRadiusBonus: number;
    startsWithShield: boolean;
    coinComboBonus: boolean;
  };
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  runCoins: number;
  totalCoins: number;
  highScore: number;
  multiplier: number;
  speedKmh: number;
  hoverboards: number;
  hoverboardActive: boolean;
  hoverboardRemaining: number;
  shieldActive: boolean;
  abilityActive: boolean;
  abilityRemaining: number;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  activePowerUps: ActivePowerUpState[];
  chaserDanger: number; // 0 to 1
  comboCount: number;
  lastEventBanner: string | null;
}

export interface UpgradeLevels {
  magnet: number;
  jetpack: number;
  multiplier: number;
  sneakers: number;
}

export interface SaveData {
  totalCoins: number;
  highScore: number;
  bestDistance: number;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  hoverboards: number;
  upgrades: UpgradeLevels;
  muted: boolean;
  quality: GraphicsQuality;
}

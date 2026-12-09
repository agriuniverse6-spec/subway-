import { CharacterConfig, SaveData } from '../types/game';

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'kai',
    name: 'Kai',
    codename: 'Volt',
    role: 'Electric Courier',
    unlockCost: 0,
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    accentColor: '#38bdf8',
    skinTone: '#e8b490',
    hairColor: '#1e293b',
    ability: {
      id: 'volt_dash',
      name: 'Volt Dash',
      cooldownSec: 15,
      durationSec: 3.2,
      description: 'Surge forward at hyper-speed with an electric barrier that shatters obstacles.',
      passiveName: 'Overdrive Magnet',
      passiveDescription: '+35% wider coin attraction pull at all times.',
    },
    stats: {
      speedBonus: 1.05,
      jumpMultiplier: 1.0,
      magnetRadiusBonus: 1.35,
      startsWithShield: false,
      coinComboBonus: false,
    },
  },
  {
    id: 'nova',
    name: 'Nova',
    codename: 'Valkyrie',
    role: 'Skyline Tracer',
    unlockCost: 120,
    primaryColor: '#d97706',
    secondaryColor: '#1e1b4b',
    accentColor: '#fbbf24',
    skinTone: '#f1c2a0',
    hairColor: '#f59e0b',
    ability: {
      id: 'sky_vault',
      name: 'Sky Vault',
      cooldownSec: 14,
      durationSec: 3.5,
      description: 'Ignite dual aero-thrusters to launch onto train roofs and hover over hazards.',
      passiveName: 'Aero Glide',
      passiveDescription: '+14% jump height with smooth low-gravity hang time.',
    },
    stats: {
      speedBonus: 1.0,
      jumpMultiplier: 1.14,
      magnetRadiusBonus: 1.0,
      startsWithShield: false,
      coinComboBonus: false,
    },
  },
  {
    id: 'rex',
    name: 'Rex',
    codename: 'Titan',
    role: 'Armored Vanguard',
    unlockCost: 220,
    primaryColor: '#dc2626',
    secondaryColor: '#18181b',
    accentColor: '#f97316',
    skinTone: '#8d5524',
    hairColor: '#09090b',
    ability: {
      id: 'shockwave_slam',
      name: 'Shockwave',
      cooldownSec: 17,
      durationSec: 4.5,
      description: 'Blast obstacles off the tracks, pull nearby coins, and raise kinetic armor.',
      passiveName: 'Kinetic Aegis',
      passiveDescription: 'Starts every run with a crash-absorbing energy shield.',
    },
    stats: {
      speedBonus: 1.0,
      jumpMultiplier: 0.98,
      magnetRadiusBonus: 1.1,
      startsWithShield: true,
      coinComboBonus: false,
    },
  },
  {
    id: 'sora',
    name: 'Sora',
    codename: 'Phantom',
    role: 'Neon Graffitist',
    unlockCost: 340,
    primaryColor: '#7c3aed',
    secondaryColor: '#09090b',
    accentColor: '#2dd4bf',
    skinTone: '#f3cfb6',
    hairColor: '#2dd4bf',
    ability: {
      id: 'ghost_phase',
      name: 'Holo Phase',
      cooldownSec: 15,
      durationSec: 4.5,
      description: 'Turn semi-transparent to phase straight through trains and earn 2x coin value.',
      passiveName: 'Combo Mastery',
      passiveDescription: 'Every 15 coins collected boosts your score multiplier up to +2x.',
    },
    stats: {
      speedBonus: 1.03,
      jumpMultiplier: 1.04,
      magnetRadiusBonus: 1.15,
      startsWithShield: false,
      coinComboBonus: true,
    },
  },
];

export const DEFAULT_SAVE_DATA: SaveData = {
  totalCoins: 150, // Starter coins so players can test upgrades or save for Nova immediately
  highScore: 0,
  bestDistance: 0,
  unlockedCharacters: ['kai'],
  selectedCharacter: 'kai',
  hoverboards: 3,
  upgrades: {
    magnet: 1,
    jetpack: 1,
    multiplier: 1,
    sneakers: 1,
  },
  muted: false,
  quality: 'ultra',
};

const SAVE_KEY = 'metro_dash_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE_DATA, upgrades: { ...DEFAULT_SAVE_DATA.upgrades } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE_DATA,
      ...parsed,
      upgrades: {
        ...DEFAULT_SAVE_DATA.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      unlockedCharacters: Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
        ? parsed.unlockedCharacters
        : ['kai'],
    };
  } catch {
    return { ...DEFAULT_SAVE_DATA, upgrades: { ...DEFAULT_SAVE_DATA.upgrades } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

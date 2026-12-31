// Sagolunden client game data: crystal colours and the garden shop.
// Level definitions, prices and star rules live in the shared module
// server/src/game-rules.ts (imported by client and server alike) and are
// re-exported here for the engine and UI.

export const ROWS = 8;
export const COLS = 8;

export interface CrystalColor {
  name: string; // Swedish name shown in goals
  main: string;
  light: string;
  dark: string;
  shape: "drop" | "heart" | "leaf" | "star" | "gem" | "moon";
}

// Each colour also has a unique shape + face so the game works for
// colour-blind players.
export const COLORS: CrystalColor[] = [
  { name: "safirblå", main: "#2f7df6", light: "#7db8ff", dark: "#1553b8", shape: "drop" },
  { name: "rosenrosa", main: "#f04d8d", light: "#ff9ec4", dark: "#b81e5c", shape: "heart" },
  { name: "smaragdgröna", main: "#22b45e", light: "#6fe39a", dark: "#12703a", shape: "leaf" },
  { name: "solgula", main: "#f5a623", light: "#ffd166", dark: "#b97a08", shape: "star" },
  { name: "ametistlila", main: "#9b4de8", light: "#c99aff", dark: "#6525a8", shape: "gem" },
  { name: "månvita", main: "#dfe7f5", light: "#ffffff", dark: "#93a5c4", shape: "moon" },
];

export {
  BONUS_POINTS_PER_MOVE,
  EXTRA_MOVES_COUNT,
  EXTRA_MOVES_PRICE,
  KEY_BONUS_POINTS,
  LEVELS,
  POINTS_PER_CRYSTAL,
  POINTS_PER_FLOWER,
  POINTS_PER_FROST,
  POINTS_PER_THORN,
  SPECIAL_CREATION_POINTS,
  petalsForWin,
  starThresholds,
  starsForScore,
} from "../game-rules";
export type { Goal, LevelDef } from "../game-rules";

export interface GardenItem {
  id: string;
  name: string;
  price: number;
  blurb: string;
}

export const GARDEN_ITEMS: GardenItem[] = [
  { id: "blomsterbadd", name: "Blomsterbädd", price: 20, blurb: "Rosa och gula blommor längs stigen" },
  { id: "rosengang", name: "Rosengång", price: 35, blurb: "En båge av rosor att gå igenom" },
  { id: "nackrosor", name: "Näckrosor", price: 50, blurb: "Blommande näckrosor på vattnet" },
  { id: "svamphus", name: "Svamphus", price: 60, blurb: "Ett litet hus med röd hatt" },
  { id: "damm", name: "Sagodamm", price: 80, blurb: "Glittrande vatten mitt i lunden" },
  { id: "fe_luma", name: "Fen Luma", price: 100, blurb: "Din första fe-vän flyttar in!" },
];

export const COMBO_WORDS = ["Bra!", "Fint!", "Fantastiskt!", "Magiskt!", "Sagolikt!", "Otroligt!"];

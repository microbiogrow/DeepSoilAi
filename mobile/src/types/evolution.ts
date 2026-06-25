/**
 * Xylo evolution types — mirrors DSAI_frontend/src/types/evolution.ts.
 */

export interface EvolutionState {
  id: string;
  level: number;
  currentXP: number;
  xpToNextLevel: number;
  unlockedFeatures: string[];
  createdAt: string;
  updatedAt: string;
}

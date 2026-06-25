/**
 * Settings/preferences types — mirrors DSAI_frontend/src/types/settings.ts.
 */

export interface LLMProvider {
  id: string;
  name: string;
  description: string;
  rate_multiplier: number;
  enabled: boolean;
}

export interface UserPreferences {
  llmProvider: string | null;
}

export interface LLMProvidersData {
  default_provider_id: string;
  providers: LLMProvider[];
}

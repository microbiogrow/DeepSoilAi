-- Disable the pricing history trigger temporarily structure to prevent failing on no user ID
ALTER TABLE ai_model_pricing DISABLE TRIGGER log_pricing_changes_trigger;

INSERT INTO ai_model_pricing (
  model_id,
  model_name,
  provider,
  text_tokens,
  image_tokens,
  input_token_price_per_million,
  output_token_price_per_million,
  target_margin_percent,
  is_active
)
VALUES
  ('openai_gpt-4o-mini', 'GPT-4o Mini', 'openai', 1, 2, 0.15, 0.6, 156.4, true),
  ('anthropic_claude-3-5-haiku-20241022', 'Claude 3.5 Haiku', 'anthropic', 1, 2, 0.8, 4.0, 53.8, true),
  ('openai_o3-mini', 'o3-mini', 'openai', 3, 4, 1.1, 4.4, 50.0, true),
  ('anthropic_claude-3-7-sonnet-20250219', 'Claude 3.7 Sonnet', 'anthropic', 10, 14, 3.0, 15.0, 45.0, true),
  ('openai_gpt-5.1', 'GPT-5.1', 'openai', 18, 24, 6.0, 18.0, 45.0, true),
  ('anthropic_claude-4-5-opus-20260115', 'Claude Opus 4.5', 'anthropic', 45, 55, 18.0, 90.0, 42.0, true),
  ('anthropic_claude-3-5-sonnet-20241022', 'Claude 3.5 Sonnet (Legacy)', 'anthropic', 8, 11, 3.0, 15.0, 44.4, true),
  ('openai_gpt-4o', 'GPT-4o (Legacy)', 'openai', 6, 9, 2.5, 10.0, 50.0, true),
  ('anthropic_claude-3-opus-20240229', 'Claude 3 Opus (Legacy)', 'anthropic', 35, 43, 15.0, 75.0, 40.0, true)
ON CONFLICT (model_id) DO UPDATE SET
  model_name = EXCLUDED.model_name,
  provider = EXCLUDED.provider,
  text_tokens = EXCLUDED.text_tokens,
  image_tokens = EXCLUDED.image_tokens,
  input_token_price_per_million = EXCLUDED.input_token_price_per_million,
  output_token_price_per_million = EXCLUDED.output_token_price_per_million,
  target_margin_percent = EXCLUDED.target_margin_percent,
  is_active = EXCLUDED.is_active,
  updated_at = CURRENT_TIMESTAMP;

ALTER TABLE ai_model_pricing ENABLE TRIGGER log_pricing_changes_trigger;

WITH normalized AS (
  SELECT
    r.pile_id,
    r.date,
    CASE
      WHEN r.unit IN ('C', 'Celsius') THEN (r.temperature_avg * 9 / 5 + 32)
      ELSE r.temperature_avg
    END AS avg_f
  FROM public.temperature_readings r
  WHERE r.temperature_avg IS NOT NULL
),
entry AS (
  SELECT
    n.pile_id,
    MIN(n.date) AS entry_at
  FROM normalized n
  JOIN public.piles p ON p.id = n.pile_id
  WHERE n.avg_f >= 131
    AND (p.activation_timestamp IS NULL OR n.date >= p.activation_timestamp)
  GROUP BY n.pile_id
),
turn_counts AS (
  SELECT
    t.pile_id,
    COUNT(*)::int AS thermophilic_count
  FROM public.pile_turns t
  WHERE t.stage_at_turn = 'Thermophilic'
    OR (
      t.temperature_at_turn IS NOT NULL
      AND (
        CASE
          WHEN t.temperature_unit IN ('C', 'Celsius')
            THEN (t.temperature_at_turn * 9 / 5 + 32)
          ELSE t.temperature_at_turn
        END
      ) >= 131
    )
  GROUP BY t.pile_id
)
UPDATE public.piles p
SET
  thermophilic_entry_timestamp = e.entry_at,
  thermophilic_turn_count = COALESCE(tc.thermophilic_count, 0)
FROM entry e
LEFT JOIN turn_counts tc ON tc.pile_id = e.pile_id
WHERE p.id = e.pile_id
  AND p.current_stage IN ('Active', 'Thermophilic', 'Mesophilic', 'Maturation');

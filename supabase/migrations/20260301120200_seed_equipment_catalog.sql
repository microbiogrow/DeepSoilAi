-- Seed starter equipment recommendations

INSERT INTO public.equipment_categories (name, slug, description, display_order, is_active)
VALUES
  ('Lab / Microscopy', 'lab-microscopy', 'Microscope and imaging requirements for high-quality biological analysis.', 10, TRUE),
  ('Composting', 'composting', 'Core tools and materials for MBG BioBalanced compost workflows.', 20, TRUE),
  ('Soil Sampling', 'soil-sampling', 'Field tools for collecting consistent, representative samples.', 30, TRUE),
  ('Data Collection', 'data-collection', 'Labeling and traceability tools for sample lifecycle tracking.', 40, TRUE),
  ('Compost Tea & Extracts', 'compost-tea-extracts', 'Brewers, pumps, and supporting tools for tea and extract production.', 50, TRUE),
  ('Soil Testing', 'soil-testing', 'Tools for compaction and field condition measurement.', 60, TRUE)
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

WITH categories AS (
  SELECT id, slug FROM public.equipment_categories
)
INSERT INTO public.equipment_subcategories (category_id, name, slug, description, display_order, is_active)
VALUES
  ((SELECT id FROM categories WHERE slug = 'lab-microscopy'), 'Microscopes', 'microscopes', 'Trinocular compound microscope recommendations aligned with Soil Food Web style workflows.', 10, TRUE),
  ((SELECT id FROM categories WHERE slug = 'lab-microscopy'), 'Objectives', 'objectives', 'Objective requirements and upgrades for reliable organism identification.', 20, TRUE),
  ((SELECT id FROM categories WHERE slug = 'lab-microscopy'), 'Camera / Imaging', 'camera-imaging', 'Camera systems for documenting frames and capturing clean evidence.', 30, TRUE),
  ((SELECT id FROM categories WHERE slug = 'lab-microscopy'), 'Slides & Coverslips', 'slides-coverslips', 'Slide preparation consumables required for consistent microscopy.', 40, TRUE),
  ((SELECT id FROM categories WHERE slug = 'lab-microscopy'), 'Sample Prep', 'sample-prep', 'Basic sample prep consumables and transfer tools.', 50, TRUE),
  ((SELECT id FROM categories WHERE slug = 'composting'), 'Monitoring', 'monitoring', 'Core temperature monitoring tools for active compost control.', 10, TRUE),
  ((SELECT id FROM categories WHERE slug = 'composting'), 'Structure', 'structure', 'Containment and cover materials for pile construction and moisture management.', 20, TRUE),
  ((SELECT id FROM categories WHERE slug = 'composting'), 'Tools', 'tools', 'Physical handling tools used in the MBG turning workflow.', 30, TRUE),
  ((SELECT id FROM categories WHERE slug = 'soil-sampling'), 'Collection Tools', 'collection-tools', 'Tools and containers for consistent field sample collection.', 10, TRUE),
  ((SELECT id FROM categories WHERE slug = 'data-collection'), 'Labeling & Traceability', 'labeling-traceability', 'QR labels and field markers to tie physical samples to digital records.', 10, TRUE),
  ((SELECT id FROM categories WHERE slug = 'compost-tea-extracts'), 'Brewers & Pumps', 'brewers-pumps', 'Brewers and pumps sized for oxygenation and extraction needs.', 10, TRUE),
  ((SELECT id FROM categories WHERE slug = 'soil-testing'), 'Compaction', 'compaction', 'Penetrometers and related tools for soil compaction readings.', 10, TRUE)
ON CONFLICT (category_id, slug) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

WITH subcategories AS (
  SELECT id, slug FROM public.equipment_subcategories
)
INSERT INTO public.equipment_products (
  subcategory_id,
  name,
  brand,
  model,
  description,
  specifications,
  why_we_recommend,
  is_required,
  is_featured,
  price_range,
  purchase_url,
  display_order,
  is_active
)
VALUES
  (
    (SELECT id FROM subcategories WHERE slug = 'microscopes'),
    'Trinocular Compound Microscope',
    'Various',
    NULL,
    'Primary microscope type recommended for DeepSoilAI lab/sample analysis.',
    '{"head":"trinocular","magnification_range":"40x-1000x","focus":"coarse_fine","lighting":"adjustable_led"}'::jsonb,
    'Supports simultaneous visual work and camera capture through a dedicated third tube, reducing workflow friction and image quality loss.',
    TRUE,
    TRUE,
    '$300-$1200',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'objectives'),
    '40X Objective',
    'Various',
    NULL,
    'Minimum required objective power for key microbial observations.',
    '{"minimum_required":true,"magnification":"40x"}'::jsonb,
    'A 40X objective is required for dependable baseline analysis in your DeepSoilAI protocols.',
    TRUE,
    TRUE,
    '$40-$250',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'objectives'),
    'PLAN 40X Objective (Recommended Upgrade)',
    'Various',
    NULL,
    'Higher field flatness objective for improved edge-to-edge image consistency.',
    '{"magnification":"40x","type":"plan"}'::jsonb,
    'PLAN objectives improve image quality across the frame and reduce edge blur, helping analysis confidence.',
    FALSE,
    TRUE,
    '$120-$600',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'camera-imaging'),
    'Microscope Camera for Trinocular Port',
    'Various',
    NULL,
    'Camera mounted on trinocular tube for digital capture and DeepSoilAI upload.',
    '{"mount":"trinocular_port","resolution_recommended":"5MP_or_higher","connection":"usb"}'::jsonb,
    'Dedicated camera capture improves repeatability and reduces variability from handheld phone captures.',
    TRUE,
    TRUE,
    '$100-$800',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'slides-coverslips'),
    'Microscope Slides & Coverslips',
    'Various',
    NULL,
    'Standard consumables for all microscope sample preparation steps.',
    '{"slides":"75x25mm","coverslip":"No. 1 or No. 1.5"}'::jsonb,
    'Clean, consistent slide prep is mandatory for accurate comparisons and trustworthy interpretation.',
    TRUE,
    TRUE,
    '$15-$80',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'sample-prep'),
    'Test Tubes, Droppers, and Pipettes',
    'Various',
    NULL,
    'Core sample prep consumables for dilution, transfer, and repeatable handling.',
    '{"test_tubes":"15ml_and_50ml","transfer_tools":"droppers_or_pipettes"}'::jsonb,
    'These are the basic workflow tools needed to execute DeepSoilAI sample protocols consistently.',
    TRUE,
    FALSE,
    '$20-$120',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'monitoring'),
    'Compost Thermometer',
    'Various',
    NULL,
    'Long-stem compost thermometer for monitoring active pile temperature.',
    '{"probe_length":"18in_or_longer","temp_range":"0F-200F"}'::jsonb,
    'Temperature is a central control signal in MBG BioBalanced compost workflows.',
    TRUE,
    TRUE,
    '$25-$120',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'structure'),
    'Wire Cage for Compost Pile Stacks',
    'Various',
    NULL,
    'Wire cage structure to help maintain pile geometry and airflow.',
    '{"material":"galvanized_wire","use":"pile_containment"}'::jsonb,
    'Improves pile structure consistency and supports repeatable compost management.',
    TRUE,
    TRUE,
    '$40-$200',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'structure'),
    'Tarp Covers',
    'Various',
    NULL,
    'Durable tarps for capping and moisture/heat management.',
    '{"material":"uv_resistant","sizes":"multiple"}'::jsonb,
    'Helps protect pile conditions from weather extremes and maintain process stability.',
    TRUE,
    FALSE,
    '$20-$150',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'tools'),
    '5-Tine Manure Fork',
    'Various',
    NULL,
    'Primary turning and handling tool for MBG compost pile management.',
    '{"tine_count":5}'::jsonb,
    'Provides the right handling profile for turning and restructuring compost piles efficiently.',
    TRUE,
    TRUE,
    '$35-$120',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'collection-tools'),
    'Soil Core Puller (Apple Corer Style)',
    'Various',
    NULL,
    'Core-style sampler used for collecting representative soil samples.',
    '{"style":"apple_corer","target_depth":"protocol_dependent"}'::jsonb,
    'Consistent core collection improves sample reliability across locations and times.',
    TRUE,
    TRUE,
    '$15-$90',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'collection-tools'),
    'Reusable Soil Collection Boxes',
    'Various',
    NULL,
    'Reusable containers for organized sample transport and staging.',
    '{"reusable":true,"stackable":true}'::jsonb,
    'Improves sample handling, prevents cross-contamination, and supports orderly lab workflows.',
    TRUE,
    FALSE,
    '$20-$100',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'labeling-traceability'),
    'QR Label Printer',
    'Various',
    NULL,
    'Printer for generating sample QR labels tied to DeepSoilAI records.',
    '{"label_type":"water_resistant","interface":"usb_or_bluetooth"}'::jsonb,
    'Strong traceability from field to lab reduces data mix-ups and speeds workflows.',
    TRUE,
    TRUE,
    '$60-$400',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'labeling-traceability'),
    'Field Stakes for QR Labels',
    'Various',
    NULL,
    'Stakes for attaching printed QR labels in field locations.',
    '{"material":"weather_resistant","label_mount":"adhesive_or_clip"}'::jsonb,
    'Keeps sample IDs physically visible and durable in field conditions.',
    TRUE,
    FALSE,
    '$10-$60',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'brewers-pumps'),
    'Viking Stainless Steel Brewer',
    'Viking',
    'Stainless Steel Brewer',
    'Primary brewer recommendation for compost tea and extract preparation.',
    '{"material":"stainless_steel","use":"compost_tea_extracts"}'::jsonb,
    'Matches your requested workflow and provides durable, repeatable brew handling.',
    TRUE,
    TRUE,
    '$500-$2500',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'brewers-pumps'),
    'High-Output Brew Pump',
    'Various',
    NULL,
    'Pump sized to the chosen brewer for sufficient movement and oxygenation.',
    '{"sizing":"match_brewer_volume_and_head","duty":"continuous_or_batch"}'::jsonb,
    'Pump sizing directly influences brew effectiveness and process consistency.',
    TRUE,
    TRUE,
    '$120-$900',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'compaction'),
    'Soil Penetrometer',
    'Various',
    NULL,
    'Field tool for soil compaction readings and trend tracking.',
    '{"measurement":"psi_or_kpa","probe":"standard_field_probe"}'::jsonb,
    'Supports objective compaction data collection to pair with biological findings.',
    TRUE,
    TRUE,
    '$70-$450',
    NULL,
    10,
    TRUE
  );

INSERT INTO public.equipment_guides (
  category_id,
  title,
  slug,
  summary,
  content,
  display_order,
  is_published
)
VALUES
  (
    (SELECT id FROM public.equipment_categories WHERE slug = 'lab-microscopy'),
    'Microscope Setup Minimums for DeepSoilAI',
    'microscope-setup-minimums',
    'Minimum microscope, objective, and camera setup needed to produce usable sample imagery.',
    '## Minimum Lab Setup\n\n- Trinocular compound microscope\n- 40X objective minimum (PLAN 40X preferred)\n- Dedicated camera on trinocular port\n- Slides, coverslips, tubes, and transfer tools\n\n## Why this matters\n\nDeepSoilAI analysis quality depends on stable, clear images with repeatable sample prep.',
    10,
    TRUE
  ),
  (
    (SELECT id FROM public.equipment_categories WHERE slug = 'composting'),
    'MBG BioBalanced Compost Tooling Checklist',
    'mbg-compost-tooling-checklist',
    'Operational checklist for pile monitoring, structure, and turning.',
    '## Compost Workflow Essentials\n\n- Compost thermometer\n- Wire cage + tarp cover\n- 5-tine manure fork\n- Warm water access\n\n## Operational Notes\n\nKeep tooling consistent so your pile process is repeatable and measurable.',
    20,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE
SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  summary = EXCLUDED.summary,
  content = EXCLUDED.content,
  display_order = EXCLUDED.display_order,
  is_published = EXCLUDED.is_published,
  updated_at = NOW();

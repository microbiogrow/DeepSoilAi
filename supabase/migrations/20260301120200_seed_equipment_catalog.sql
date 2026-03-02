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
    'Trinocular compound microscope meeting DeepSoilAI minimum specifications for biological soil assessment.',
    '{"total_magnification":["40X","100X","250X","400X"],"note_higher_magnification":"not needed","eyepieces":"Wide Field WF10X (higher magnification eyepieces decrease resolution)","objectives":"Achromatic DIN 4X, 10X, 40X(S)","viewing_head":"45-degree inclined, 360-degree swiveling trinocular","interpupillary_distance":"2-3/16 inch to 2-15/16 inch (55mm to 75mm)","diopter":"adjustable on one eye tube (dual adjustable acceptable)","nosepiece":"revolving quadruple (4 objective positions)","focus":"coaxial coarse and fine knobs on both sides","stage":"mechanical double layer 4-1/2 x 4-15/16 inch (115mm x 125mm)","stage_travel":"2-13/16 x 1-3/16 inch (70mm x 30mm)","condenser":"NA 1.25 Abbe condenser with iris diaphragm","illuminator":"LED transmitted (lower), intensity adjustable","power_supply":"AC/DC adapter 100V-240V, UL approved","warranty":"5-year warranty against manufacturing defects recommended"}'::jsonb,
    'Meets all minimum DeepSoilAI lab requirements for biological assessment at the 40X working magnification. Trinocular head allows simultaneous visual analysis and camera capture without image quality compromise.',
    TRUE,
    TRUE,
    '$300-$1200',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'objectives'),
    'Achromatic DIN Objective Set (4X, 10X, 40X(S))',
    'Various',
    NULL,
    'Required DIN achromatic objective set for biological assessment workflows.',
    '{"type":"Achromatic DIN","objectives":["4X","10X","40X(S)"],"required":true,"note":"40X(S) = spring-loaded semi-plan achromatic; standard for biological analysis"}'::jsonb,
    'These three objectives deliver the full magnification range (40X, 100X, 400X total) required for organism identification. The 40X(S) spring-loaded objective protects coverslips and slides during focus.',
    TRUE,
    TRUE,
    '$40-$250',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'objectives'),
    'PLAN Achromatic Objectives (Optional Upgrade)',
    'Various',
    NULL,
    'Optional PLAN objectives for improved edge-to-edge image flatness; not required for standard biological assessment.',
    '{"type":"Plan Achromatic","note":"Higher flat-field uniformity than standard DIN achromatic; optional upgrade if image edge quality is a priority"}'::jsonb,
    'PLAN objectives reduce edge blur and improve consistency across the full frame, which benefits AI analysis confidence — but standard Achromatic DIN objectives meet all minimum requirements.',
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
    (SELECT id FROM subcategories WHERE slug = 'camera-imaging'),
    'Gosky Universal Microscope Phone Mount',
    'Gosky',
    'Universal Microscope Phone Mount',
    'Phone holder for positioning a smartphone over a microscope eyepiece for image and video capture.',
    '{"compatibility":"universal eyepiece fit","use":"smartphone image capture via eyepiece","note":"use when a dedicated trinocular camera is not available; a better alternative mount is acceptable"}'::jsonb,
    'Provides a stable, repeatable phone position for eyepiece capture. Recommended when a dedicated trinocular camera is not in use.',
    FALSE,
    TRUE,
    '$15-$50',
    NULL,
    20,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'slides-coverslips'),
    'Microscope Slides & Coverslips',
    'Various',
    NULL,
    'Required slide and coverslip consumables for biological soil assessment.',
    '{"slides":"3.6 x 3.1 x 1.2 inches","coverslips":"Square cover glass, 18mm x 18mm, No. #1.5 thickness (0.17mm / 170 µm)","coverslip_note":"Use #1.5 thickness for all biological assessments — correct optical thickness for standard objectives"}'::jsonb,
    '#1.5 coverslips (0.17mm) are the correct optical thickness for standard achromatic objectives. Using other thicknesses reduces image sharpness at the working magnification.',
    TRUE,
    TRUE,
    '$15-$80',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'sample-prep'),
    'Test Tubes — 15ml Conical, Plastic, Screw Cap',
    'Various',
    NULL,
    '15ml conical plastic tubes with screw-top lids for sample dilution and prep.',
    '{"size":"15ml","bottom":"conical","material":"plastic","cap":"screw-top lid","required_marking":"must include 1ml graduation mark","note":"The 1ml mark is required — assessment uses 1ml of compost or test material"}'::jsonb,
    'The 1ml mark on the tube is non-negotiable for protocol consistency. Verify before ordering that tubes include this graduation.',
    TRUE,
    FALSE,
    '$20-$60',
    NULL,
    10,
    TRUE
  ),
  (
    (SELECT id FROM subcategories WHERE slug = 'sample-prep'),
    'Transfer Pipettes — Karter Scientific 206H2',
    'Karter Scientific',
    '206H2',
    '3ml graduated transfer pipettes for consistent sample handling in biological assessment prep.',
    '{"model":"Karter Scientific 206H2","volume_capacity":"7ml","graduated_to":"3ml","graduation_interval":"1/2ml (0.5ml)","length":"155mm"}'::jsonb,
    'Specified model for DeepSoilAI biological assessment protocols. Graduated markings and length support repeatable 1ml transfers.',
    TRUE,
    FALSE,
    '$10-$40',
    NULL,
    20,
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
    '## Compound Microscope Specifications\n\n**Total magnification:** 40X, 100X, 250X, 400X (higher magnification is not needed)\n\n- **Eyepieces:** Wide Field WF10X — higher magnification eyepieces decrease resolution\n- **Objective lenses:** Achromatic DIN 4X, 10X, 40X(S)\n- **Viewing head:** 45° inclined, 360° swiveling trinocular\n  - Interpupillary distance: 2-3/16 inch to 2-15/16 inch (55mm–75mm)\n  - Diopter adjustable on one eye tube; dual adjustable diopters acceptable\n- **Nosepiece:** Revolving quadruple (4 objective positions)\n- **Focus:** Coaxial coarse and fine knobs on both sides\n- **Stage:** Mechanical double layer, 4-1/2 × 4-15/16 inch (115mm × 125mm)\n  - X-Y travel range: 2-13/16 × 1-3/16 inch (70mm × 30mm)\n- **Condenser / diaphragm:** NA 1.25 Abbe condenser with iris diaphragm\n- **Illuminator:** LED transmitted (lower), intensity adjustable\n- **Power:** AC/DC adapter, 100V–240V, UL approved\n- **Warranty:** 5-year against manufacturing defects — recommended\n\n## Additional Equipment for Biological Assessment\n\n1. **Slides** — 3.6 × 3.1 × 1.2 inches\n2. **Coverslips** — Square cover glass, 18mm × 18mm, No. #1.5 (0.17mm / 170 µm)\n   - Always use #1.5 for biological assessments\n3. **Test tubes** — 15ml, conical bottom, plastic, screw-top lid\n   - Must include a 1ml graduation mark\n4. **Transfer pipettes** — Karter Scientific 206H2, 3ml graduated, Vol 7ml, 1/2ml graduations, 155mm\n5. **Phone imaging mount** — Gosky Universal Mount (or better alternative)\n\n## Why this matters\n\nDeepSoilAI analysis quality depends on stable, correctly specified equipment and repeatable sample prep. Deviating from these specs — particularly coverslip thickness, objective type, or pipette graduations — introduces error into the biological assessment workflow.',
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

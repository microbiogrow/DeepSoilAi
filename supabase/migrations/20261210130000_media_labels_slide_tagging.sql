-- Migration: slide-level image tagging (batch add/edit organism tags)
--
-- The web and desktop tagging grids write one label row per (media, taxon,
-- instance, source). The existing unique indexes are partial and mutually
-- exclusive on media_asset_id, so a batched upsert could not target a single
-- conflict rule. Linked cloud media always carry media_id, so this partial
-- index gives every batch write one stable identity.
--
-- Verified before creation: no duplicate (media_id, taxon, instance_index,
-- source) groups existed.
--
-- Idempotent: safe to re-run.

CREATE UNIQUE INDEX IF NOT EXISTS uq_media_labels_media_source
  ON public.media_labels (media_id, taxon, instance_index, source)
  WHERE media_id IS NOT NULL;

COMMENT ON INDEX public.uq_media_labels_media_source IS
  'One image-level label per media/taxon/instance/source; enables batched slide tagging upserts';

-- Tagging grids read every label for a slide's media in one shot.
CREATE INDEX IF NOT EXISTS idx_media_labels_media_source
  ON public.media_labels (media_id, source);

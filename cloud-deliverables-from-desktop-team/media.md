# Media Handling

- Formats: PNG/JPEG for images; MP4/H.264 for video.
- Max sizes: Images ≤ 10MB; videos ≤ 200MB per file (initial targets).
- Thumbnails: Generate ≤ 512px max dimension; store as separate derivatives.
- Derivatives: Optionally WebP for images; previews for videos.
- Upload: Use presigned URLs; concurrency 3–5; exponential backoff retries (3 attempts).
- Mapping: Associate media with `sample_id`/`slide_id` and `gridPosition` when available.

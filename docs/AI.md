# EcoLoop AI & Computer Vision Pipeline

## Design Principles
- **Real Cloud Vision Only**: `supabase/functions/classify-waste` calls a configurable cloud vision provider (`AI_PROVIDER=gemini` or `AI_PROVIDER=openai`) using server-side `AI_API_KEY`.
- **No Fabricated Fallback**: If `AI_API_KEY` is missing or the provider fails, the Edge Function returns `503 SERVICE_UNCONFIGURED` or `502 AI_PROVIDER_ERROR`. The mobile app surfaces a clear configuration/retry screen and never fabricates AI output.

## Processing Flow
1. Mobile client validates image mime (`image/jpeg`, `image/png`, `image/webp`) and size (`<= 5 MB`), uploads to private bucket `scan-images/{user_id}/{scan_uuid}.jpg`.
2. Mobile client invokes Edge Function `classify-waste` with `{ image_path, municipality_code, barcode? }`.
3. Edge Function downloads image bytes via authenticated Storage client (verifying `image_path` belongs to `auth.uid()`), sends image + strict JSON schema prompt to the configured Cloud Vision API.
4. Response is validated with strict schema checks:
   - `item_name` (string)
   - `material` (string)
   - `waste_category` (`GREEN` | `BLUE` | `RED`)
   - `confidence` (number `0..1`)
   - `contamination_observations` (string[])
   - `preparation_instructions` (string[])
   - `reuse_potential` (`HIGH` | `MEDIUM` | `LOW`)
   - `reuse_suggestions` (string[])
   - `safety_warnings` (string[])
   - `requires_user_confirmation` (boolean)
5. **Confidence & Safety Rules**:
   - If `confidence < 0.72` OR `waste_category === 'RED'`, `requires_user_confirmation` is forced `true`.
   - Hazardous items (`RED`: batteries, medicines, e-waste, broken glass, sanitary waste) force `reuse_potential = 'LOW'` and attach mandatory safety handling warnings.
6. **Municipal Rules Override**:
   - Edge Function queries `municipal_rules` for `(municipality_code, waste_category)` and attaches local bin label, local facility guidance, and local exceptions independently of AI prose.
7. **Barcode Workflow**:
   - Mobile `expo-camera` reads EAN/UPC/QR barcode and queries Open Food Facts (`https://world.openfoodfacts.org/api/v2/product/{barcode}.json`).
   - If product packaging metadata exists, it is merged into user-confirmable material context; if no product record exists (`status: 0`), the UI explicitly informs the user and prompts photo scan or manual confirmation.

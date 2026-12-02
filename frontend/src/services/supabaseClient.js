/**
 * What it does: Initializes the Supabase client only when real URL and key values exist in `frontend/.env`.
 * Who uses it: Imported exclusively by files inside `frontend/src/services/`.
 * What it talks to: Uses `@supabase/supabase-js` and settings from `frontend/src/config/env.js`.
 */

import { createClient } from "@supabase/supabase-js";
import { ENV } from "../config/env";

export const supabase = ENV.IS_SUPABASE_CONFIGURED
  ? createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY)
  : null;

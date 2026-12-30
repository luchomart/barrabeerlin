// Dentro del proyecto y con version fija: la app abre sin internet y no depende de otra pagina.
import { createClient } from "../vendor/supabase.js";

import { SUPABASE_KEY, SUPABASE_URL } from "../config.js";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

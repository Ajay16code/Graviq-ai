import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../constants';

// The check for placeholder values is removed as the Supabase URL and Anon Key
// are now directly configured in constants.ts based on user input.
// In a production environment, these should ideally come from secure environment variables.

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

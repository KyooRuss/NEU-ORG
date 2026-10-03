import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase =
	supabaseUrl && supabasePublishableKey
		? createClient(supabaseUrl, supabasePublishableKey, {
				// Google sign-in returns to the site with a one-time ?code=, which the
				// client swaps for a session automatically on page load.
				auth: { flowType: 'pkce' },
			})
		: null;

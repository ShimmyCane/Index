// Public on purpose (deploy with verify_jwt off): a visitor with a share link is not signed in. All the deciding is in
// handler.mjs. The service key is given to the function by Supabase and is never in this repo.
import { handle } from './handler.mjs';

Deno.serve((request: Request) => handle(request, { url: Deno.env.get('SUPABASE_URL')!, key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, fetch }));

// Supabase Edge Function: delete-account
//
// Removes the caller's photo files, then deletes the auth user. Every table row
// references auth.users with ON DELETE CASCADE, so the database cleans itself.
// The Storage API is used for the files because deleting rows from
// storage.objects directly does not delete the stored bytes.
//
// Deploy:  supabase functions deploy delete-account
// Secrets: SUPABASE_SECRET_KEY is injected by the platform. Never ship it to a
//          client, and never call this function with anything but the user's
//          own access token.

import { createClient } from "jsr:@supabase/supabase-js@2";

const BUCKETS = ["progress-photos", "avatars"] as const;
const PAGE = 100;

// Set ALLOWED_ORIGIN to the app's own origin. The wildcard is a fallback for
// local development only, because this endpoint is called from the browser.
const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

const cors = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKey = Deno.env.get("SUPABASE_SECRET_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !secretKey) {
    return json({ error: "server_misconfigured" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) {
    return json({ error: "missing_token" }, 401);
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // The token decides whose account is deleted. Any id in the request body is
  // ignored on purpose, so a caller cannot delete someone else.
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const uid = userData?.user?.id;
  if (userError || !uid) {
    return json({ error: "invalid_token" }, 401);
  }

  const removed: Record<string, number> = {};

  try {
    for (const bucket of BUCKETS) {
      let offset = 0;
      removed[bucket] = 0;

      // list() is paginated; a user can hold more than one page of photos.
      while (true) {
        const { data: entries, error: listError } = await admin
          .storage.from(bucket)
          .list(uid, { limit: PAGE, offset });

        if (listError) throw new Error(`${bucket}: ${listError.message}`);
        if (!entries || entries.length === 0) break;

        const paths = entries.map((entry) => `${uid}/${entry.name}`);
        const { error: removeError } = await admin.storage.from(bucket).remove(paths);
        if (removeError) throw new Error(`${bucket}: ${removeError.message}`);

        removed[bucket] += paths.length;
        if (entries.length < PAGE) break;
        offset += PAGE;
      }
    }
  } catch (error) {
    console.error("storage cleanup failed", error);
    return json({
      error: "storage_cleanup_failed",
      detail: error instanceof Error ? error.message : String(error),
      hint: "The account was not deleted. Retry, or delete the files from the dashboard.",
    }, 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(uid);
  if (deleteError) {
    console.error("auth delete failed", deleteError);
    return json({ error: "account_delete_failed", detail: deleteError.message }, 500);
  }

  return json({ deleted: true, files_removed: removed });
});

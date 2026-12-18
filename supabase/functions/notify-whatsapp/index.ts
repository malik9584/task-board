// Supabase Edge Function: sends a WhatsApp message through Twilio.
// Secrets come only from Supabase function secrets (never in this file):
// TWILIO_ACCOUNT_SID, TWILIO_API_KEY, TWILIO_API_SECRET, TWILIO_WHATSAPP_FROM
// Callers must send a valid Supabase JWT, and the function only accepts managers.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
  const json = (obj: unknown, status = 200) => Response.json(obj, { status, headers: cors });
  const text = (msg: string, status: number) => new Response(msg, { status, headers: cors });

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  // The gateway already verified the JWT signature (verify_jwt). Read the user id from it.
  let userId = "";
  try { userId = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub ?? ""; } catch { userId = ""; }
  if (!userId) return text("Unauthorized", 401);
  const admin = createClient(url, serviceKey);
  const { data: prof } = await admin.from("profiles").select("is_manager, is_active").eq("id", userId).maybeSingle();
  if (!prof?.is_manager || !prof?.is_active) return text("Forbidden", 403);

  const { to, body, dry_run } = await req.json().catch(() => ({}));
  if (!to || !body) return text("Missing to or body", 400);
  if (dry_run) return json({ dry_run: true, to, body });

  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const key = Deno.env.get("TWILIO_API_KEY");
  const secret = Deno.env.get("TWILIO_API_SECRET");
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM");
  if (!sid || !key || !secret || !from) return text("Twilio secrets missing", 500);

  const form = new URLSearchParams({
    From: from,
    To: String(to).startsWith("whatsapp:") ? String(to) : `whatsapp:${to}`,
    Body: String(body).slice(0, 1500),
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${key}:${secret}`),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  return new Response(await res.text(), { status: res.status, headers: cors });
});

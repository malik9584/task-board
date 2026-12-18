// Supabase Edge Function: sends a WhatsApp message through Twilio.
// Secrets come only from Supabase function secrets (never in this file):
// TWILIO_ACCOUNT_SID, TWILIO_API_KEY, TWILIO_API_SECRET, TWILIO_WHATSAPP_FROM
// Callers must send a valid Supabase JWT, and the function only accepts managers.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const sb = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: prof } = await sb.from("profiles").select("is_manager, is_active").eq("id", user.id).maybeSingle();
  if (!prof?.is_manager || !prof?.is_active) return new Response("Forbidden", { status: 403 });

  const { to, body, dry_run } = await req.json().catch(() => ({}));
  if (!to || !body) return new Response("Missing to or body", { status: 400 });
  if (dry_run) return Response.json({ dry_run: true, to, body });

  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const key = Deno.env.get("TWILIO_API_KEY");
  const secret = Deno.env.get("TWILIO_API_SECRET");
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM");
  if (!sid || !key || !secret || !from) return new Response("Twilio secrets missing", { status: 500 });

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
  return new Response(await res.text(), { status: res.status });
});

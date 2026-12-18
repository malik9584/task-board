// Netlify Function: sends a WhatsApp message through Twilio.
// Secrets are read only from environment variables set in Netlify settings.
// Required env vars: TWILIO_ACCOUNT_SID, TWILIO_API_KEY, TWILIO_API_SECRET, TWILIO_WHATSAPP_FROM
// TWILIO_WHATSAPP_FROM example: whatsapp:+14155238886 (Sandbox number)

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }
  const { ACCOUNT, KEY, SECRET, FROM } = {
    ACCOUNT: process.env.TWILIO_ACCOUNT_SID,
    KEY: process.env.TWILIO_API_KEY,
    SECRET: process.env.TWILIO_API_SECRET,
    FROM: process.env.TWILIO_WHATSAPP_FROM,
  };
  if (!ACCOUNT || !KEY || !SECRET || !FROM) {
    return { statusCode: 500, body: "Twilio env vars missing" };
  }

  let payload;
  try { payload = JSON.parse(event.body || "{}"); }
  catch { return { statusCode: 400, body: "Bad JSON" }; }
  const { to, body } = payload;
  if (!to || !body) return { statusCode: 400, body: "Missing to or body" };

  const form = new URLSearchParams({
    From: FROM,
    To: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`,
    Body: String(body).slice(0, 1500),
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT}/Messages.json`, {
    method: "POST",
    headers: {
      "Authorization": "Basic " + Buffer.from(`${KEY}:${SECRET}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  const text = await res.text();
  return { statusCode: res.status, body: text };
};

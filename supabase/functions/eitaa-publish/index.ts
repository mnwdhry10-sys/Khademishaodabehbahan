// Supabase Edge Function: eitaa-publish
// Secrets required:
// SUPABASE_URL
// SUPABASE_SERVICE_ROLE_KEY
// EITAA_TOKEN
// EITAA_CHAT_ID (channel username without @, e.g. KhademShohadaBeh)
// EITAA_WEBHOOK_SECRET
//
// Deploy with JWT verification disabled. The function authenticates the
// Database Webhook using the x-webhook-secret header instead.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret",
};

type WebhookPayload = {
  type?: string;
  table?: string;
  schema?: string;
  record?: Record<string, unknown>;
};

const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing required secret: ${name}`);
  return value;
};

function plain(value: unknown): string {
  return String(value ?? "").replace(/<[^>]*>/g, "").trim();
}

function makeMessage(table: string, row: Record<string, unknown>): string {
  const title = plain(row.title) || "اطلاعیه جدید";
  const body = plain(row.body ?? row.story ?? row.description);
  const lines = [
    "🌹 کمیته خادم‌الشهداء شهرستان بهبهان",
    "",
    `📌 ${title}`,
  ];

  if (body) lines.push("", body);
  if (row.event_date) lines.push("", `📅 زمان: ${plain(row.event_date)}`);
  if (row.location) lines.push(`📍 مکان: ${plain(row.location)}`);
  if (row.organizer) lines.push(`🔹 برگزارکننده: ${plain(row.organizer)}`);\n  if (row.sender_name) lines.push(`👤 ارسال‌کننده: ${plain(row.sender_name)}`);\n  if (Array.isArray(row.needs) && row.needs.length) lines.push("", "🤝 موارد موردنیاز:", ...row.needs.slice(0, 12).map((item) => `• ${plain(item)}`));\n  if (row.cash_enabled === true) lines.push("💳 امکان مشارکت نقدی فعال است.");

  const imageValue = row.image_url;
  if (imageValue) {
    let imageLinks: string[] = [];
    try {
      const parsed = JSON.parse(String(imageValue));
      imageLinks = Array.isArray(parsed) ? parsed.map(plain).filter(Boolean) : [plain(imageValue)];
    } catch {
      imageLinks = [plain(imageValue)];
    }
    if (imageLinks.length) {
      lines.push("", "🖼 تصاویر:");
      imageLinks.slice(0, 6).forEach((url, index) => lines.push(`${index + 1}. ${url}`));
    }
  }

  if (table === "site_banners" && row.target_url) {
    lines.push("", `🔗 مشاهده: ${plain(row.target_url)}`);
  }

  lines.push("", "🌐 پایگاه رسمی سایت:", "https://mnwdhry10-sys.github.io/Khademishaodabehbahan/");
  lines.push("", "📢 کانال ایتا: https://eitaa.com/KhademShohadaBeh");
  return lines.join("\n").slice(0, 3800);
}

async function patchRow(
  supabaseUrl: string,
  serviceKey: string,
  table: string,
  id: string,
  patch: Record<string, unknown>,
) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(patch),
    },
  );
  if (!response.ok) throw new Error(`Could not update ${table} delivery status (HTTP ${response.status})`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  try {
    const expectedSecret = env("EITAA_WEBHOOK_SECRET");
    const suppliedSecret = req.headers.get("x-webhook-secret") ?? "";
    if (!suppliedSecret || suppliedSecret !== expectedSecret) {
      return new Response("Unauthorized", { status: 401 });
    }

    const payload = await req.json() as WebhookPayload;
    const table = payload.table;
    const row = payload.record;
    if (payload.schema !== "public" || !row || !["site_content", "site_banners", "community_stories", "participation_campaigns"].includes(String(table))) {
      return Response.json({ ok: true, skipped: "unsupported table" }, { headers: corsHeaders });
    }

    const isApproved = table === "site_content" ? row.published === true\n      : table === "site_banners" || table === "participation_campaigns" ? row.active === true\n      : row.status === "approved";
    if (!isApproved || !row.id) {
      return Response.json({ ok: true, skipped: "not approved" }, { headers: corsHeaders });
    }

    const supabaseUrl = env("SUPABASE_URL");
    const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
    const token = env("EITAA_TOKEN");
    const chatId = env("EITAA_CHAT_ID");

    // Claim the row first. Repeated webhook deliveries won't publish it twice.
    const claimResponse = await fetch(
      `${supabaseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(String(row.id))}&eitaa_status=eq.pending`,
      {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ eitaa_status: "sending", eitaa_error: null }),
      },
    );
    if (!claimResponse.ok) throw new Error("Could not claim this post for delivery");
    const claimed = await claimResponse.json();
    if (!Array.isArray(claimed) || claimed.length === 0) {
      return Response.json({ ok: true, skipped: "already processed" }, { headers: corsHeaders });
    }

    try {
      const apiResponse = await fetch(`https://eitaayar.ir/api/${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: makeMessage(String(table), row),
          title: plain(row.title) || "کمیته خادم‌الشهداء بهبهان",
        }),
      });
      const result = await apiResponse.json().catch(() => ({}));
      if (!apiResponse.ok || result?.ok !== true) {
        throw new Error(plain(result?.description || result?.error || "Eitaayar rejected the message") || "Eitaayar rejected the message");
      }
      const messageId = result?.result?.message_id ?? null;
      await patchRow(supabaseUrl, serviceKey, String(table), String(row.id), {
        eitaa_status: "sent",
        eitaa_sent_at: new Date().toISOString(),
        eitaa_message_id: messageId,
        eitaa_error: null,
      });
      return Response.json({ ok: true, message_id: messageId }, { headers: corsHeaders });
    } catch (sendError) {
      const message = sendError instanceof Error ? sendError.message : "Unknown delivery error";
      await patchRow(supabaseUrl, serviceKey, String(table), String(row.id), {
        eitaa_status: "failed",
        eitaa_error: message.slice(0, 500),
      });
      return Response.json({ ok: false, error: message }, { status: 502, headers: corsHeaders });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ ok: false, error: message }, { status: 400, headers: corsHeaders });
  }
});

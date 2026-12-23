import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface GalleryRow {
  id: string;
  client_name: string;
  slug: string;
  brand: string;
  event_date: string | null;
}

interface GuestRow {
  id: string;
  full_name: string;
  email: string | null;
  whatsapp_number: string | null;
  notify_email: boolean;
  notify_whatsapp: boolean;
  matched_photo_ids: string[] | null;
  email_sent_at: string | null;
  whatsapp_sent_at: string | null;
}

function buildBrandedHtmlEmail(params: {
  guestName: string;
  galleryTitle: string;
  personalUrl: string;
  matchCount: number;
  isCocoon: boolean;
}) {
  const brandTitle = params.isCocoon
    ? "Cocoon by The Crafters"
    : "The Photocrafters";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Photos Are Ready — ${params.galleryTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:Montserrat,Arial,sans-serif;color:#2c3530;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:24px;border:1px solid #e4e8e5;overflow:hidden;">
          <tr>
            <td style="background-color:#3f5246;padding:28px 32px;text-align:center;">
              <div style="font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#eef2ef;font-weight:600;">
                ${brandTitle}
              </div>
              <h1 style="margin:10px 0 0;font-size:24px;line-height:1.3;color:#ffffff;font-weight:600;">
                ${params.galleryTitle}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">
                Hi <strong>${params.guestName}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#506459;">
                Your moments from <strong>${params.galleryTitle}</strong> are ready! We found <strong>${params.matchCount} photo${params.matchCount === 1 ? "" : "s"}</strong> featuring you.
              </p>
              <div style="text-align:center;margin:28px 0;">
                <a href="${params.personalUrl}" style="display:inline-block;background-color:#3f5246;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:14px 28px;border-radius:14px;">
                  View Your Personal Photos →
                </a>
              </div>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#5f7367;">
                Or open your personal link directly:<br />
                <a href="${params.personalUrl}" style="color:#3f5246;word-break:break-all;">${params.personalUrl}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#eef2ef;padding:18px 32px;text-align:center;font-size:11px;color:#5f7367;">
              Crafted with care by ${brandTitle}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function normalizeWhatsAppPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const galleryId = String(body?.gallery_id ?? "").trim();
    if (!galleryId) {
      return new Response(
        JSON.stringify({ ok: false, error: "gallery_id is required." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: gallery, error: galleryErr } = await supabase
      .from("client_galleries")
      .select("id, client_name, slug, brand, event_date")
      .eq("id", galleryId)
      .maybeSingle<GalleryRow>();

    if (galleryErr || !gallery) {
      throw new Error(galleryErr?.message || "Gallery not found.");
    }

    const { data: guestsData, error: guestsErr } = await supabase
      .from("guest_registrations")
      .select("*")
      .eq("gallery_id", galleryId);

    if (guestsErr) {
      throw new Error(guestsErr.message);
    }

    const guests = (guestsData ?? []) as GuestRow[];
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const resendFrom =
      Deno.env.get("RESEND_FROM_EMAIL") ||
      "The Photocrafters <galleries@photocrafters.in>";
    const waToken = Deno.env.get("WHATSAPP_TOKEN");
    const waPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");

    let emailsSent = 0;
    let whatsappsSent = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const guest of guests) {
      const matchedIds = Array.isArray(guest.matched_photo_ids)
        ? guest.matched_photo_ids
        : [];
      if (matchedIds.length === 0) {
        skipped += 1;
        continue;
      }

      const personalUrl = `https://photocrafters.in/gallery/${gallery.slug}?guest=${guest.id}`;
      const patch: Record<string, string> = {};

      // 1. Email delivery via Resend
      if (guest.notify_email && guest.email?.trim() && !guest.email_sent_at) {
        if (!resendKey) {
          errors.push(
            `Email skipped for ${guest.full_name}: RESEND_API_KEY secret is not configured.`,
          );
        } else {
          try {
            const emailRes = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: resendFrom,
                to: [guest.email.trim()],
                subject: `Your photos from ${gallery.client_name} are ready!`,
                html: buildBrandedHtmlEmail({
                  guestName: guest.full_name,
                  galleryTitle: gallery.client_name,
                  personalUrl,
                  matchCount: matchedIds.length,
                  isCocoon: gallery.brand === "cocoon",
                }),
              }),
            });

            if (!emailRes.ok) {
              const errText = await emailRes.text().catch(() => "");
              errors.push(
                `Email failed for ${guest.full_name}: ${errText || emailRes.status}`,
              );
            } else {
              patch.email_sent_at = new Date().toISOString();
              emailsSent += 1;
            }
          } catch (err) {
            errors.push(
              `Email failed for ${guest.full_name}: ${
                err instanceof Error ? err.message : "Network error"
              }`,
            );
          }
        }
      }

      // 2. WhatsApp delivery via Meta Cloud API
      if (
        guest.notify_whatsapp &&
        guest.whatsapp_number?.trim() &&
        !guest.whatsapp_sent_at
      ) {
        const cleanPhone = normalizeWhatsAppPhone(guest.whatsapp_number);
        if (!waToken || !waPhoneId) {
          errors.push(
            `WhatsApp skipped for ${guest.full_name}: WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID secret is not configured.`,
          );
        } else if (cleanPhone.length < 10) {
          errors.push(
            `WhatsApp skipped for ${guest.full_name}: invalid phone number.`,
          );
        } else {
          try {
            const waRes = await fetch(
              `https://graph.facebook.com/v21.0/${waPhoneId}/messages`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${waToken}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  messaging_product: "whatsapp",
                  to: cleanPhone,
                  type: "template",
                  template: {
                    name: "gallery_photos_ready",
                    language: { code: "en" },
                    components: [
                      {
                        type: "body",
                        parameters: [
                          { type: "text", text: guest.full_name },
                          { type: "text", text: gallery.client_name },
                          { type: "text", text: personalUrl },
                        ],
                      },
                    ],
                  },
                }),
              },
            );

            if (!waRes.ok) {
              const errText = await waRes.text().catch(() => "");
              errors.push(
                `WhatsApp failed for ${guest.full_name}: ${errText || waRes.status}`,
              );
            } else {
              patch.whatsapp_sent_at = new Date().toISOString();
              whatsappsSent += 1;
            }
          } catch (err) {
            errors.push(
              `WhatsApp failed for ${guest.full_name}: ${
                err instanceof Error ? err.message : "Network error"
              }`,
            );
          }
        }
      }

      if (Object.keys(patch).length > 0) {
        await supabase
          .from("guest_registrations")
          .update(patch)
          .eq("id", guest.id);
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        emailsSent,
        whatsappsSent,
        skipped,
        errors,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unknown notification Edge Function error.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});

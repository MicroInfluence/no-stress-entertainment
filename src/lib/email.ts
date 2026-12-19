import { formatEventDate, formatNaira } from "./format";
import { getSiteUrl } from "./site";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_TICKETS_FROM = "No Stress Tickets <tickets@nostressentertainment.com>";
const DEFAULT_INFO_FROM = "No Stress Entertainment <info@nostressentertainment.com>";
const DEFAULT_ADMIN_ALERT_EMAIL = "officialnostressentertainment@gmail.com";
const SUPPORT_EMAIL = "info@nostressentertainment.com";
const WHATSAPP_DISPLAY = "+234 814 735 7287";

function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getResendApiKey(): string {
  return (process.env.RESEND_API_KEY || "").trim();
}

function getTicketsFrom(): string {
  return (process.env.EMAIL_FROM_TICKETS || DEFAULT_TICKETS_FROM).trim();
}

function getInfoFrom(): string {
  return (process.env.EMAIL_FROM_INFO || DEFAULT_INFO_FROM).trim();
}

export function getAdminAlertEmail(): string {
  return (process.env.ADMIN_ALERT_EMAIL || DEFAULT_ADMIN_ALERT_EMAIL).trim();
}

function getWhatsappLink(): string {
  const num = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348147357287").replace(/\D/g, "");
  return `https://wa.me/${num || "2348147357287"}`;
}

function getPublicBaseUrl(): string {
  const siteUrl = getSiteUrl();
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(siteUrl)) {
    return siteUrl;
  }
  return siteUrl || "https://nostressentertainment.com";
}

function getAdminBaseUrl(): string {
  const publicUrl = getPublicBaseUrl();
  try {
    const parsed = new URL(publicUrl);
    const bareHost = parsed.hostname.replace(/^(www|admin|organizers|organizer)\./i, "");
    const portSuffix = parsed.port ? `:${parsed.port}` : "";
    return `${parsed.protocol}//admin.${bareHost}${portSuffix}`;
  } catch {
    return "https://admin.nostressentertainment.com";
  }
}

export interface SendEmailResult {
  sent: boolean;
  id?: string;
  skippedReason?: string;
  error?: string;
}

export async function sendResendEmail(params: {
  from?: string;
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<SendEmailResult> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY not configured; skipping email:", params.subject);
    return { sent: false, skippedReason: "RESEND_API_KEY not set" };
  }

  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((e) => e.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return { sent: false, skippedReason: "No valid recipients" };
  }

  try {
    const payload: Record<string, unknown> = {
      from: params.from || getInfoFrom(),
      to: recipients,
      subject: params.subject,
      html: params.html,
      text: params.text,
    };
    if (params.replyTo?.trim()) {
      payload.reply_to = params.replyTo.trim();
    }

    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      const errMsg = data.message || `Resend HTTP ${res.status}`;
      console.error("[email] Resend send failed:", errMsg);
      return { sent: false, error: errMsg };
    }

    return { sent: true, id: data.id };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Resend request failed";
    console.error("[email] Resend exception:", errMsg);
    return { sent: false, error: errMsg };
  }
}

function wrapEmailLayout(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
}): string {
  const siteUrl = getPublicBaseUrl();
  const waLink = getWhatsappLink();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b1020;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f3f5f9;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#070a12;padding:26px 28px;border-bottom:3px solid #135bec;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8fb7ff;margin-bottom:6px;">
                ${escapeHtml(params.eyebrow)}
              </div>
              <div style="font-size:22px;font-weight:800;color:#ffffff;line-height:1.25;">
                ${escapeHtml(params.heading)}
              </div>
              <div style="font-size:12px;color:#94a3b8;margin-top:6px;">
                No Stress Entertainment Ltd · nostressentertainment.com
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#1e293b;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#0b1020;padding:20px 28px;color:#94a3b8;font-size:12px;line-height:1.6;">
              <div style="color:#ffffff;font-weight:700;margin-bottom:4px;">No Stress Entertainment Ltd</div>
              <div>
                Email: <a href="mailto:${SUPPORT_EMAIL}" style="color:#8fb7ff;text-decoration:none;">${SUPPORT_EMAIL}</a>
                &nbsp;|&nbsp;
                WhatsApp: <a href="${waLink}" style="color:#8fb7ff;text-decoration:none;">${WHATSAPP_DISPLAY}</a>
              </div>
              <div style="margin-top:6px;">
                <a href="${siteUrl}" style="color:#cbd5e1;text-decoration:none;">${siteUrl}</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTicketConfirmationEmail(params: {
  buyerName: string;
  buyerEmail: string;
  orderReference: string;
  eventTitle: string;
  eventDate: string;
  doorsOpen: string;
  venue: string;
  city: string;
  tierName: string;
  quantity: number;
  totalNgn: number;
  tickets: Array<{ ticket_code: string; holder_name: string }>;
}): Promise<SendEmailResult> {
  const siteUrl = getPublicBaseUrl();
  const formattedDate = formatEventDate(params.eventDate);
  const amountLabel = params.totalNgn <= 0 ? "FREE" : formatNaira(params.totalNgn);
  const verifyOrderUrl = `${siteUrl}/checkout/verify?reference=${encodeURIComponent(
    params.orderReference
  )}`;

  const ticketCardsHtml = params.tickets
    .map((t, idx) => {
      const code = String(t.ticket_code).trim().toUpperCase();
      const passUrl = `${siteUrl}/tickets/${encodeURIComponent(code)}`;
      const qrImgUrl = `${siteUrl}/api/tickets/${encodeURIComponent(code)}/qr`;
      return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;border:1px solid #dbe4f3;border-radius:14px;background-color:#f8fafc;">
          <tr>
            <td style="padding:16px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:top;padding-right:14px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#135bec;">
                      QR Pass #${idx + 1} · ${escapeHtml(params.tierName)}
                    </div>
                    <div style="font-size:18px;font-weight:800;font-family:Consolas,'Courier New',monospace;color:#0b1020;margin-top:4px;">
                      ${escapeHtml(code)}
                    </div>
                    <div style="font-size:13px;color:#475569;margin-top:4px;">
                      Holder: <strong style="color:#0b1020;">${escapeHtml(t.holder_name)}</strong>
                    </div>
                    <div style="margin-top:12px;">
                      <a href="${passUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;padding:9px 14px;border-radius:9px;">
                        Open Live QR Pass
                      </a>
                    </div>
                  </td>
                  <td align="right" style="vertical-align:middle;width:136px;">
                    <a href="${passUrl}" style="text-decoration:none;">
                      <img src="${qrImgUrl}" width="128" height="128" alt="QR code for ${escapeHtml(code)}" style="display:block;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;" />
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>`;
    })
    .join("");

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      Hi <strong>${escapeHtml(params.buyerName)}</strong>,
    </p>
    <p style="margin:0 0 18px 0;">
      Your booking for <strong>${escapeHtml(params.eventTitle)}</strong> is confirmed. Present any QR code below at the venue gate for express check-in.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1020;border-radius:14px;color:#ffffff;">
      <tr>
        <td style="padding:18px 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#8fb7ff;">
            Order Summary
          </div>
          <div style="font-size:18px;font-weight:800;margin-top:4px;color:#ffffff;">
            ${escapeHtml(params.eventTitle)}
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px;font-size:13px;color:#cbd5e1;">
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Date &amp; Doors</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${escapeHtml(formattedDate)}${params.doorsOpen ? ` (Doors ${escapeHtml(params.doorsOpen)})` : ""}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Venue</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${escapeHtml(params.venue)}, ${escapeHtml(params.city)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Ticket Tier</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${params.quantity}x ${escapeHtml(params.tierName)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Total Paid</td>
              <td align="right" style="padding:4px 0;color:#8fb7ff;font-weight:800;">${escapeHtml(amountLabel)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Order Reference</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-family:Consolas,'Courier New',monospace;font-weight:700;">${escapeHtml(params.orderReference)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div style="margin-top:20px;font-size:15px;font-weight:800;color:#0b1020;">
      Your Scannable Gate Passes (${params.tickets.length})
    </div>
    ${ticketCardsHtml}

    <div style="margin-top:22px;padding:14px 16px;border-radius:12px;background-color:#eff6ff;border:1px solid #bfdbfe;font-size:13px;color:#1e3a8a;">
      <strong>Gate tip:</strong> Keep your ticket link private. Each QR code scans once for admission. You can also view all passes anytime at
      <a href="${verifyOrderUrl}" style="color:#135bec;font-weight:700;">your order page</a>.
    </div>
  `;

  const plainTicketList = params.tickets
    .map(
      (t, i) =>
        `Pass #${i + 1}: ${t.ticket_code} (${t.holder_name}) -> ${siteUrl}/tickets/${encodeURIComponent(
          t.ticket_code
        )}`
    )
    .join("\n");

  const text = [
    `Hi ${params.buyerName},`,
    ``,
    `Your tickets for ${params.eventTitle} are confirmed!`,
    `Date: ${formattedDate}${params.doorsOpen ? ` (Doors ${params.doorsOpen})` : ""}`,
    `Venue: ${params.venue}, ${params.city}`,
    `Tier: ${params.quantity}x ${params.tierName}`,
    `Total Paid: ${amountLabel}`,
    `Order Reference: ${params.orderReference}`,
    ``,
    `Your QR Gate Passes:`,
    plainTicketList,
    ``,
    `View Order: ${verifyOrderUrl}`,
    `Support: ${SUPPORT_EMAIL} | WhatsApp: ${WHATSAPP_DISPLAY}`,
  ].join("\n");

  return sendResendEmail({
    from: getTicketsFrom(),
    to: params.buyerEmail,
    replyTo: SUPPORT_EMAIL,
    subject: `Your Tickets for ${params.eventTitle} (${params.orderReference})`,
    html: wrapEmailLayout({
      eyebrow: "Ticket Confirmed",
      heading: `You're in for ${params.eventTitle}`,
      bodyHtml,
    }),
    text,
  });
}

export async function sendAdminTransferAlertEmail(params: {
  orderReference: string;
  eventTitle: string;
  tierName: string;
  quantity: number;
  totalNgn: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  transferBank: string;
  senderName: string;
  transferNote: string;
  receiptPath: string;
}): Promise<SendEmailResult> {
  const siteUrl = getPublicBaseUrl();
  const adminUrl = getAdminBaseUrl();
  const fullReceiptUrl = params.receiptPath.startsWith("http")
    ? params.receiptPath
    : `${siteUrl}${params.receiptPath}`;
  const amountLabel = formatNaira(params.totalNgn);

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      A customer uploaded a bank transfer receipt and is waiting for verification.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #dbe4f3;border-radius:14px;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding:5px 0;color:#64748b;">Order Reference</td>
              <td align="right" style="padding:5px 0;font-family:Consolas,'Courier New',monospace;font-weight:800;color:#0b1020;">${escapeHtml(params.orderReference)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Amount Expected</td>
              <td align="right" style="padding:5px 0;font-weight:800;font-size:16px;color:#135bec;">${escapeHtml(amountLabel)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Event &amp; Tier</td>
              <td align="right" style="padding:5px 0;font-weight:700;color:#0b1020;">${escapeHtml(params.eventTitle)} (${params.quantity}x ${escapeHtml(params.tierName)})</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Bank Paid To</td>
              <td align="right" style="padding:5px 0;font-weight:700;color:#0b1020;">${escapeHtml(params.transferBank)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Sender Account Name</td>
              <td align="right" style="padding:5px 0;font-weight:700;color:#0b1020;">${escapeHtml(params.senderName)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#64748b;">Buyer Name / Email</td>
              <td align="right" style="padding:5px 0;color:#0b1020;">${escapeHtml(params.buyerName)} (${escapeHtml(params.buyerEmail)})</td>
            </tr>
            ${
              params.buyerPhone
                ? `<tr>
                    <td style="padding:5px 0;color:#64748b;">Buyer Phone</td>
                    <td align="right" style="padding:5px 0;color:#0b1020;">${escapeHtml(params.buyerPhone)}</td>
                  </tr>`
                : ""
            }
            ${
              params.transferNote
                ? `<tr>
                    <td style="padding:5px 0;color:#64748b;">Transfer Note</td>
                    <td align="right" style="padding:5px 0;color:#0b1020;">${escapeHtml(params.transferNote)}</td>
                  </tr>`
                : ""
            }
          </table>
        </td>
      </tr>
    </table>

    <div style="margin-top:20px;">
      <a href="${adminUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:10px;margin-right:10px;">
        Verify in Admin Console
      </a>
      <a href="${fullReceiptUrl}" style="display:inline-block;background-color:#0b1020;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 18px;border-radius:10px;">
        Open Uploaded Receipt
      </a>
    </div>

    <p style="margin:18px 0 0 0;font-size:12px;color:#64748b;">
      Once you click Verify &amp; Issue QR in Admin Console, the customer will automatically receive their confirmation email with QR gate passes.
    </p>
  `;

  const text = [
    `New Bank Transfer Receipt Uploaded`,
    `Order Reference: ${params.orderReference}`,
    `Amount Expected: ${amountLabel}`,
    `Event: ${params.eventTitle} (${params.quantity}x ${params.tierName})`,
    `Bank Paid To: ${params.transferBank}`,
    `Sender Name: ${params.senderName}`,
    `Buyer: ${params.buyerName} (${params.buyerEmail})${params.buyerPhone ? ` | ${params.buyerPhone}` : ""}`,
    params.transferNote ? `Note: ${params.transferNote}` : "",
    ``,
    `Open Receipt: ${fullReceiptUrl}`,
    `Verify in Admin Console: ${adminUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: getAdminAlertEmail(),
    replyTo: params.buyerEmail,
    subject: `Action Required: Verify Transfer ${amountLabel} (${params.orderReference})`,
    html: wrapEmailLayout({
      eyebrow: "Admin Verification Alert",
      heading: `New Transfer Receipt: ${amountLabel}`,
      bodyHtml,
    }),
    text,
  });
}

export async function sendTransferDeclinedEmail(params: {
  buyerName: string;
  buyerEmail: string;
  orderReference: string;
  eventTitle: string;
  totalNgn: number;
  reason: string;
}): Promise<SendEmailResult> {
  const siteUrl = getPublicBaseUrl();
  const retryUrl = `${siteUrl}/checkout/verify?reference=${encodeURIComponent(
    params.orderReference
  )}`;
  const waLink = getWhatsappLink();
  const amountLabel = formatNaira(params.totalNgn);

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      Hi <strong>${escapeHtml(params.buyerName)}</strong>,
    </p>
    <p style="margin:0 0 14px 0;">
      We could not verify your bank transfer of <strong>${escapeHtml(amountLabel)}</strong> for <strong>${escapeHtml(params.eventTitle)}</strong> (Ref: <span style="font-family:Consolas,'Courier New',monospace;font-weight:700;">${escapeHtml(params.orderReference)}</span>).
    </p>
    <div style="padding:14px 16px;border-radius:12px;background-color:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:13px;margin-bottom:18px;">
      <strong>Admin Note:</strong> ${escapeHtml(params.reason)}
    </div>
    <p style="margin:0 0 18px 0;">
      You can upload a clearer transfer receipt using the button below, or contact our team directly on WhatsApp with your reference.
    </p>
    <div>
      <a href="${retryUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:10px;margin-right:10px;">
        Re-Upload Receipt
      </a>
      <a href="${waLink}" style="display:inline-block;background-color:#0b1020;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 18px;border-radius:10px;">
        WhatsApp Support
      </a>
    </div>
  `;

  const text = [
    `Hi ${params.buyerName},`,
    ``,
    `We could not verify your bank transfer of ${amountLabel} for ${params.eventTitle} (Ref: ${params.orderReference}).`,
    `Reason: ${params.reason}`,
    ``,
    `Re-upload receipt: ${retryUrl}`,
    `WhatsApp Support: ${waLink} (${WHATSAPP_DISPLAY})`,
  ].join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: params.buyerEmail,
    replyTo: SUPPORT_EMAIL,
    subject: `Transfer Verification Issue for ${params.eventTitle} (${params.orderReference})`,
    html: wrapEmailLayout({
      eyebrow: "Transfer Verification Update",
      heading: "Action Needed on Your Transfer",
      bodyHtml,
    }),
    text,
  });
}

export async function sendAdminContactAlertEmail(params: {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  channel: string;
}): Promise<SendEmailResult> {
  const adminUrl = getAdminBaseUrl();
  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      New concierge message received on nostressentertainment.com.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #dbe4f3;border-radius:12px;font-size:13px;">
      <tr>
        <td style="padding:14px 16px;">
          <div><strong>From:</strong> ${escapeHtml(params.name)} (${escapeHtml(params.email)})</div>
          ${params.phone ? `<div style="margin-top:4px;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(params.phone)}</div>` : ""}
          <div style="margin-top:4px;"><strong>Subject:</strong> ${escapeHtml(params.subject)}</div>
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;white-space:pre-wrap;">${escapeHtml(params.message)}</div>
        </td>
      </tr>
    </table>
    <div style="margin-top:18px;">
      <a href="${adminUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:10px 16px;border-radius:9px;">
        Open Admin Inbox
      </a>
    </div>
  `;

  const text = [
    `New Concierge Inquiry (${params.channel})`,
    `From: ${params.name} <${params.email}>`,
    params.phone ? `Phone: ${params.phone}` : "",
    `Subject: ${params.subject}`,
    ``,
    params.message,
    ``,
    `Admin Inbox: ${adminUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: getAdminAlertEmail(),
    replyTo: params.email,
    subject: `Concierge Inquiry: ${params.subject}`,
    html: wrapEmailLayout({
      eyebrow: "Website Inquiry",
      heading: params.subject,
      bodyHtml,
    }),
    text,
  });
}

export async function sendAdminEventReviewAlertEmail(params: {
  kind: "new_event" | "event_edit";
  eventTitle: string;
  organizerName: string;
  organizerEmail: string;
  city: string;
  venue: string;
}): Promise<SendEmailResult> {
  const adminUrl = getAdminBaseUrl();
  const label =
    params.kind === "new_event"
      ? "New Event Submission Pending Review"
      : "Event Edit Request Pending Review";

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      <strong>${escapeHtml(params.organizerName)}</strong> (${escapeHtml(params.organizerEmail)}) submitted ${params.kind === "new_event" ? "a new event" : "changes to an event"} for HQ review.
    </p>
    <div style="padding:14px 16px;border-radius:12px;background-color:#f8fafc;border:1px solid #dbe4f3;font-size:13px;">
      <div><strong>Event:</strong> ${escapeHtml(params.eventTitle)}</div>
      <div style="margin-top:4px;"><strong>Location:</strong> ${escapeHtml(params.venue)}, ${escapeHtml(params.city)}</div>
    </div>
    <div style="margin-top:18px;">
      <a href="${adminUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:10px 16px;border-radius:9px;">
        Review in Admin Console
      </a>
    </div>
  `;

  const text = [
    label,
    `Event: ${params.eventTitle}`,
    `Organizer: ${params.organizerName} (${params.organizerEmail})`,
    `Location: ${params.venue}, ${params.city}`,
    `Review here: ${adminUrl}`,
  ].join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: getAdminAlertEmail(),
    replyTo: params.organizerEmail,
    subject: `${label}: ${params.eventTitle}`,
    html: wrapEmailLayout({
      eyebrow: "Admin Review Queue",
      heading: label,
      bodyHtml,
    }),
    text,
  });
}

export async function sendAdminPayoutAlertEmail(params: {
  reference: string;
  amountNgn: number;
  organizerName: string;
  organizerEmail: string;
  bankName: string;
  accountNumber: string;
}): Promise<SendEmailResult> {
  const adminUrl = getAdminBaseUrl();
  const amountLabel = formatNaira(params.amountNgn);

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      <strong>${escapeHtml(params.organizerName)}</strong> requested a payout settlement of <strong>${escapeHtml(amountLabel)}</strong>.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #dbe4f3;border-radius:12px;font-size:13px;">
      <tr>
        <td style="padding:14px 16px;">
          <div><strong>Reference:</strong> <span style="font-family:Consolas,'Courier New',monospace;">${escapeHtml(params.reference)}</span></div>
          <div style="margin-top:4px;"><strong>Amount:</strong> ${escapeHtml(amountLabel)}</div>
          <div style="margin-top:4px;"><strong>Bank:</strong> ${escapeHtml(params.bankName)}</div>
          <div style="margin-top:4px;"><strong>Account Number:</strong> <span style="font-family:Consolas,'Courier New',monospace;">${escapeHtml(params.accountNumber)}</span></div>
          <div style="margin-top:4px;"><strong>Organizer Email:</strong> ${escapeHtml(params.organizerEmail)}</div>
        </td>
      </tr>
    </table>
    <div style="margin-top:18px;">
      <a href="${adminUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:10px 18px;border-radius:9px;">
        Review Payout in Admin Console
      </a>
    </div>
  `;

  const text = [
    `Organizer Payout Request: ${amountLabel}`,
    `Reference: ${params.reference}`,
    `Organizer: ${params.organizerName} (${params.organizerEmail})`,
    `Bank: ${params.bankName}`,
    `Account Number: ${params.accountNumber}`,
    `Review in Admin Console: ${adminUrl}`,
  ].join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: getAdminAlertEmail(),
    replyTo: params.organizerEmail,
    subject: `Payout Request: ${amountLabel} by ${params.organizerName} (${params.reference})`,
    html: wrapEmailLayout({
      eyebrow: "Organizer Payout Request",
      heading: `Payout Request: ${amountLabel}`,
      bodyHtml,
    }),
    text,
  });
}

export async function sendPasswordResetEmail(params: {
  recipientName: string;
  recipientEmail: string;
  portalLabel: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<SendEmailResult> {
  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      Hi <strong>${escapeHtml(params.recipientName)}</strong>,
    </p>
    <p style="margin:0 0 16px 0;">
      We received a request to reset the password for your <strong>${escapeHtml(params.portalLabel)}</strong> account on No Stress Entertainment.
    </p>
    <div style="margin:22px 0;">
      <a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:10px;">
        Reset Your Password
      </a>
    </div>
    <p style="margin:0 0 12px 0;font-size:13px;color:#475569;">
      This one-time reset link expires in <strong>${params.expiresMinutes} minutes</strong>. If you did not request a password reset, you can safely ignore this email and your current password will stay unchanged.
    </p>
    <div style="margin-top:16px;padding:12px 14px;border-radius:10px;background-color:#f8fafc;border:1px solid #dbe4f3;font-size:12px;color:#475569;word-break:break-all;">
      Or copy and paste this link into your browser:<br />
      <a href="${escapeHtml(params.resetUrl)}" style="color:#135bec;">${escapeHtml(params.resetUrl)}</a>
    </div>
  `;

  const text = [
    `Hi ${params.recipientName},`,
    ``,
    `We received a request to reset the password for your ${params.portalLabel} account on No Stress Entertainment.`,
    `Reset link (expires in ${params.expiresMinutes} minutes):`,
    params.resetUrl,
    ``,
    `If you did not request this, ignore this email and your password will remain unchanged.`,
  ].join("\n");

  return sendResendEmail({
    from: getInfoFrom(),
    to: params.recipientEmail,
    replyTo: SUPPORT_EMAIL,
    subject: `Reset Your Password (${params.portalLabel})`,
    html: wrapEmailLayout({
      eyebrow: "Account Security",
      heading: "Password Reset Request",
      bodyHtml,
    }),
    text,
  });
}

export async function sendMerchConfirmationEmail(params: {
  buyerName: string;
  buyerEmail: string;
  orderReference: string;
  pickupCode: string;
  merchTitle: string;
  eventTitle: string;
  eventDate: string;
  venue: string;
  city: string;
  selectedVariant: string;
  selectedSize: string;
  quantity: number;
  totalNgn: number;
  deliveryMethod: string;
  deliveryAddress: string;
  fulfillmentNote: string;
}): Promise<SendEmailResult> {
  const siteUrl = getPublicBaseUrl();
  const formattedDate = formatEventDate(params.eventDate);
  const amountLabel = params.totalNgn <= 0 ? "FREE" : formatNaira(params.totalNgn);
  const verifyOrderUrl = `${siteUrl}/checkout/verify?reference=${encodeURIComponent(
    params.orderReference
  )}&mode=bank_transfer`;
  const variantLine = [params.selectedVariant, params.selectedSize ? `Size ${params.selectedSize}` : ""]
    .filter(Boolean)
    .join(" · ");
  const fulfillmentLabel =
    params.deliveryMethod === "delivery"
      ? `Delivery${params.deliveryAddress ? ` (${params.deliveryAddress})` : ""}`
      : `Venue Pickup (${params.venue}, ${params.city})`;

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">
      Hi <strong>${escapeHtml(params.buyerName)}</strong>,
    </p>
    <p style="margin:0 0 18px 0;">
      Your merch order for <strong>${escapeHtml(params.eventTitle)}</strong> has been verified and confirmed. Keep your pickup code ready when collecting your item or coordinating delivery with our team.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1020;border-radius:14px;color:#ffffff;">
      <tr>
        <td style="padding:18px 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#8fb7ff;">
            Merch Pickup / Verification Code
          </div>
          <div style="font-size:24px;font-weight:800;font-family:Consolas,'Courier New',monospace;letter-spacing:1.2px;margin-top:6px;color:#ffffff;">
            ${escapeHtml(params.pickupCode)}
          </div>
          <div style="font-size:12px;color:#94a3b8;margin-top:4px;">
            Reference: ${escapeHtml(params.orderReference)}
          </div>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;border-top:1px solid rgba(255,255,255,0.14);padding-top:12px;font-size:13px;color:#cbd5e1;">
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Item</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:700;">${params.quantity}x ${escapeHtml(params.merchTitle)}</td>
            </tr>
            ${
              variantLine
                ? `<tr>
                    <td style="padding:4px 0;color:#94a3b8;">Option / Size</td>
                    <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${escapeHtml(variantLine)}</td>
                  </tr>`
                : ""
            }
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Connected Event</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${escapeHtml(params.eventTitle)} (${escapeHtml(formattedDate)})</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Fulfillment</td>
              <td align="right" style="padding:4px 0;color:#ffffff;font-weight:600;">${escapeHtml(fulfillmentLabel)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#94a3b8;">Total Paid</td>
              <td align="right" style="padding:4px 0;color:#8fb7ff;font-weight:800;">${escapeHtml(amountLabel)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    ${
      params.fulfillmentNote
        ? `<div style="margin-top:18px;padding:14px 16px;border-radius:12px;background-color:#eff6ff;border:1px solid #bfdbfe;font-size:13px;color:#1e3a8a;">
            <strong>Collection / Delivery Note:</strong> ${escapeHtml(params.fulfillmentNote)}
          </div>`
        : ""
    }

    <div style="margin-top:20px;">
      <a href="${verifyOrderUrl}" style="display:inline-block;background-color:#135bec;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:11px 18px;border-radius:10px;">
        View Confirmed Merch Receipt
      </a>
    </div>
  `;

  const text = [
    `Hi ${params.buyerName},`,
    ``,
    `Your merch order for ${params.eventTitle} is confirmed!`,
    `Pickup Code: ${params.pickupCode}`,
    `Order Reference: ${params.orderReference}`,
    `Item: ${params.quantity}x ${params.merchTitle}${variantLine ? ` (${variantLine})` : ""}`,
    `Fulfillment: ${fulfillmentLabel}`,
    `Total Paid: ${amountLabel}`,
    params.fulfillmentNote ? `Note: ${params.fulfillmentNote}` : "",
    ``,
    `View Order: ${verifyOrderUrl}`,
    `Support: ${SUPPORT_EMAIL} | WhatsApp: ${WHATSAPP_DISPLAY}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendResendEmail({
    from: getTicketsFrom(),
    to: params.buyerEmail,
    replyTo: SUPPORT_EMAIL,
    subject: `Merch Confirmed: ${params.merchTitle} (${params.pickupCode})`,
    html: wrapEmailLayout({
      eyebrow: "Merch Order Confirmed",
      heading: "Your Merch Order is Confirmed",
      bodyHtml,
    }),
    text,
  });
}

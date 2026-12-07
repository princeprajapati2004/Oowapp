const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://oowapp.in";

const sharedStyles = `
  body { margin:0; padding:0; background:#f4f4f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; }
  .wrapper { max-width:600px; margin:32px auto; background:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 4px 24px rgba(0,0,0,0.08); }
  .header { background:linear-gradient(135deg,#059669 0%,#047857 100%); padding:36px 40px; text-align:center; }
  .header img { width:56px; height:56px; border-radius:12px; }
  .header h1 { margin:12px 0 0; color:#ffffff; font-size:24px; font-weight:700; letter-spacing:-0.5px; }
  .body { padding:40px; }
  .greeting { font-size:17px; color:#111827; font-weight:600; margin:0 0 12px; }
  .text { font-size:15px; color:#374151; line-height:1.6; margin:0 0 24px; }
  .otp-box { background:#f0fdf4; border:2px solid #bbf7d0; border-radius:12px; padding:24px; text-align:center; margin:0 0 24px; }
  .otp-code { font-size:42px; font-weight:700; letter-spacing:10px; color:#065f46; font-family:'Courier New',Courier,monospace; }
  .otp-expiry { font-size:13px; color:#059669; margin:8px 0 0; font-weight:500; }
  .warning { background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:14px 16px; font-size:13px; color:#92400e; margin:0 0 24px; }
  .divider { border:none; border-top:1px solid #f3f4f6; margin:24px 0; }
  .footer { background:#f9fafb; padding:24px 40px; text-align:center; border-top:1px solid #f3f4f6; }
  .footer p { font-size:12px; color:#9ca3af; margin:0 0 4px; }
  .footer a { color:#059669; text-decoration:none; }
`;

export type EmailTemplate = { html: string; text: string };

export function buildVerifyEmailTemplate(recipientName: string, otp: string): EmailTemplate {
  const name = recipientName || "there";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Verify your email — OOWAPP</title>
<style>${sharedStyles}</style></head>
<body>
<div class="wrapper">
  <div class="header">
    <img src="${BASE_URL}/logo_1.webp" alt="OOWAPP" />
    <h1>OOWAPP</h1>
  </div>
  <div class="body">
    <p class="greeting">Hello ${escapeHtml(name)},</p>
    <p class="text">Welcome to OOWAPP! To activate your account, please enter the verification code below.</p>
    <div class="otp-box">
      <div class="otp-code">${otp}</div>
      <p class="otp-expiry">This code expires in <strong>2 minutes</strong></p>
    </div>
    <div class="warning">
      <strong>Security notice:</strong> If you did not create an account on OOWAPP, please ignore this email. Do not share this code with anyone.
    </div>
    <p class="text" style="margin:0;font-size:13px;color:#6b7280;">Need help? Reply to this email and our team will assist you.</p>
  </div>
  <hr class="divider" />
  <div class="footer">
    <p>This is an automated message from OOWAPP</p>
    <p><a href="${BASE_URL}">oowapp.in</a></p>
    <p style="margin-top:8px;">© ${new Date().getFullYear()} OOWAPP. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;

  const text = `Hello ${name},

Welcome to OOWAPP! To activate your account, use the verification code below.

Your verification code: ${otp}

This code expires in 2 minutes.

Security notice: If you did not create an account on OOWAPP, please ignore this email. Do not share this code with anyone.

Need help? Reply to this email and our team will assist you.

---
OOWAPP · oowapp.in
© ${new Date().getFullYear()} OOWAPP. All rights reserved.`;

  return { html, text };
}

export function buildLoginOtpTemplate(recipientName: string, otp: string): EmailTemplate {
  const name = recipientName || "there";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Your login code — OOWAPP</title>
<style>${sharedStyles}</style></head>
<body>
<div class="wrapper">
  <div class="header">
    <img src="${BASE_URL}/logo_1.webp" alt="OOWAPP" />
    <h1>OOWAPP</h1>
  </div>
  <div class="body">
    <p class="greeting">Hello ${escapeHtml(name)},</p>
    <p class="text">Use the code below to sign in to your OOWAPP account.</p>
    <div class="otp-box">
      <div class="otp-code">${otp}</div>
      <p class="otp-expiry">This code expires in <strong>2 minutes</strong></p>
    </div>
    <div class="warning">
      <strong>Didn't request this?</strong> If you didn't try to sign in, you can safely ignore this email.
    </div>
    <p class="text" style="margin:0;font-size:13px;color:#6b7280;">For security, this code can only be used once and expires in 2 minutes.</p>
  </div>
  <hr class="divider" />
  <div class="footer">
    <p>This is an automated message from OOWAPP</p>
    <p><a href="${BASE_URL}">oowapp.in</a></p>
    <p style="margin-top:8px;">© ${new Date().getFullYear()} OOWAPP. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;

  const text = `Hello ${name},

Use the code below to sign in to your OOWAPP account.

Your login code: ${otp}

This code expires in 2 minutes and can only be used once.

Didn't request this? You can safely ignore this email.

---
OOWAPP · oowapp.in
© ${new Date().getFullYear()} OOWAPP. All rights reserved.`;

  return { html, text };
}

export function buildSubscriptionReceiptTemplate(opts: {
  planName: string;
  billingCycle: "MONTHLY" | "ANNUAL";
  totalAmountFormatted: string;
  invoiceNumber: string;
}): EmailTemplate {
  const cycleLabel = opts.billingCycle === "ANNUAL" ? "Annual" : "Monthly";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Subscription receipt — OOWAPP</title>
<style>${sharedStyles}</style></head>
<body>
<div class="wrapper">
  <div class="header">
    <img src="${BASE_URL}/logo_1.webp" alt="OOWAPP" />
    <h1>OOWAPP</h1>
  </div>
  <div class="body">
    <p class="greeting">Payment received — thank you!</p>
    <p class="text">
      Your <strong>${escapeHtml(opts.planName)}</strong> (${cycleLabel}) subscription is now active.
    </p>
    <div class="otp-box">
      <div style="font-size:28px;font-weight:700;color:#065f46;">${opts.totalAmountFormatted}</div>
      <p class="otp-expiry">Invoice ${escapeHtml(opts.invoiceNumber)}</p>
    </div>
    <p class="text" style="margin:0;font-size:13px;color:#6b7280;">
      You can view and download this invoice any time from Subscription &amp; Billing in your dashboard.
    </p>
  </div>
  <hr class="divider" />
  <div class="footer">
    <p>This is an automated message from OOWAPP</p>
    <p><a href="${BASE_URL}">oowapp.in</a></p>
    <p style="margin-top:8px;">© ${new Date().getFullYear()} OOWAPP. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;

  const text = `Payment received — thank you!

Your ${opts.planName} (${cycleLabel}) subscription is now active.
Amount: ${opts.totalAmountFormatted}
Invoice: ${opts.invoiceNumber}

You can view and download this invoice any time from Subscription & Billing in your dashboard.

---
OOWAPP · oowapp.in
© ${new Date().getFullYear()} OOWAPP. All rights reserved.`;

  return { html, text };
}

export type ExpiryReminderKind = "DAYS_7_BEFORE" | "DAYS_3_BEFORE" | "DAYS_1_BEFORE" | "ON_EXPIRY" | "GRACE_PERIOD";

const REMINDER_COPY: Record<ExpiryReminderKind, { subject: string; heading: string; body: (planName: string, days: number) => string }> = {
  DAYS_7_BEFORE: {
    subject: "Your OOWAPP subscription expires in 7 days",
    heading: "Your subscription expires in 7 days",
    body: (planName) => `Your <strong>${escapeHtml(planName)}</strong> plan expires in 7 days. Renew now to avoid any interruption to your business.`,
  },
  DAYS_3_BEFORE: {
    subject: "Your OOWAPP subscription expires in 3 days",
    heading: "Your subscription expires in 3 days",
    body: (planName) => `Your <strong>${escapeHtml(planName)}</strong> plan expires in 3 days. Renew now to keep every feature working without interruption.`,
  },
  DAYS_1_BEFORE: {
    subject: "Your OOWAPP subscription expires tomorrow",
    heading: "Your subscription expires tomorrow",
    body: (planName) => `Your <strong>${escapeHtml(planName)}</strong> plan expires tomorrow. Renew today to avoid losing access to your business tools.`,
  },
  ON_EXPIRY: {
    subject: "Your OOWAPP subscription has expired",
    heading: "Your subscription has expired",
    body: (planName) => `Your <strong>${escapeHtml(planName)}</strong> plan has expired. Renew now to restore access to your Oowapp dashboard.`,
  },
  GRACE_PERIOD: {
    subject: "Action needed: your OOWAPP subscription is in its grace period",
    heading: "You're in your grace period",
    body: (planName, days) => `Your <strong>${escapeHtml(planName)}</strong> plan expired, but you have ${days} day${days === 1 ? "" : "s"} left in your grace period with full access. Renew now before it ends.`,
  },
};

export function buildSubscriptionExpiryReminderTemplate(opts: {
  kind: ExpiryReminderKind;
  planName: string;
  graceDaysRemaining?: number;
}): EmailTemplate & { subject: string } {
  const copy = REMINDER_COPY[opts.kind];
  const bodyHtml = copy.body(opts.planName, opts.graceDaysRemaining ?? 0);
  const bodyText = bodyHtml.replace(/<\/?strong>/g, "");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtml(copy.subject)}</title>
<style>${sharedStyles}</style></head>
<body>
<div class="wrapper">
  <div class="header">
    <img src="${BASE_URL}/logo_1.webp" alt="OOWAPP" />
    <h1>OOWAPP</h1>
  </div>
  <div class="body">
    <p class="greeting">${escapeHtml(copy.heading)}</p>
    <p class="text">${bodyHtml}</p>
    <p class="text" style="margin:0;font-size:13px;color:#6b7280;">
      Manage your plan any time from Subscription in your dashboard, or reply to this email if you need help.
    </p>
  </div>
  <hr class="divider" />
  <div class="footer">
    <p>This is an automated message from OOWAPP</p>
    <p><a href="${BASE_URL}">oowapp.in</a></p>
    <p style="margin-top:8px;">© ${new Date().getFullYear()} OOWAPP. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;

  const text = `${copy.heading}

${bodyText}

Manage your plan any time from Subscription in your dashboard, or reply to this email if you need help.

---
OOWAPP · oowapp.in
© ${new Date().getFullYear()} OOWAPP. All rights reserved.`;

  return { subject: copy.subject, html, text };
}

export function buildSuperAdminLoginNotificationTemplate(superAdminName: string): EmailTemplate {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Super Admin login — OOWAPP</title>
<style>${sharedStyles}</style></head>
<body>
<div class="wrapper">
  <div class="header">
    <img src="${BASE_URL}/logo_1.webp" alt="OOWAPP" />
    <h1>OOWAPP</h1>
  </div>
  <div class="body">
    <p class="greeting">Hello ${escapeHtml(superAdminName)},</p>
    <p class="text">You have successfully logged in as Super Admin.</p>
    <div class="otp-box">
      <div style="font-size:28px;font-weight:700;color:#065f46;">✓ Login Successful</div>
      <p class="otp-expiry">Your session is now active</p>
    </div>
    <p class="text">If you did not perform this login or suspect unauthorized access, please change your password immediately.</p>
    <p class="text" style="margin:0;font-size:13px;color:#6b7280;">
      This is an automated notification for security purposes.
    </p>
  </div>
  <hr class="divider" />
  <div class="footer">
    <p>This is an automated message from OOWAPP</p>
    <p><a href="${BASE_URL}">oowapp.in</a></p>
    <p style="margin-top:8px;">© ${new Date().getFullYear()} OOWAPP. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;

  const text = `Hello ${superAdminName},

You have successfully logged in as Super Admin.

Your session is now active.

If you did not perform this login or suspect unauthorized access, please change your password immediately.

This is an automated notification for security purposes.

---
OOWAPP · oowapp.in
© ${new Date().getFullYear()} OOWAPP. All rights reserved.`;

  return { html, text };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

import nodemailer from "nodemailer";
import { EmailServiceError } from "@/lib/middleware/api-utils";

let _transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (_transporter) return _transporter;
  const host = process.env.SMTP_HOST;
  const portStr = process.env.SMTP_PORT;
  const name = process.env.SMTP_HELO_NAME;
  const user = process.env.NO_REPLY_EMAIL;
  const pass = process.env.NO_REPLY_EMAIL_PASSWORD;

  if (!host || !portStr || !user || !pass) {
    console.error('Missing required SMTP environment variables. Set SMTP_HOST, SMTP_PORT, NO_REPLY_EMAIL and NO_REPLY_EMAIL_PASSWORD.');
    throw new EmailServiceError('Email service is not configured. Please contact support.');
  }

  const port = Number(portStr);
  const secure = port === 465;

  _transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    // Port 587 uses STARTTLS — requireTLS ensures the upgrade happens before auth
    requireTLS: !secure,
    name,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });

  // Log transporter creation in server logs (non-sensitive values only)
  console.log(`Email transporter configured: host=${host}, port=${port}, name=${name ?? '<unset>'}, auth=yes`);
  return _transporter;
}

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<void> {
  const transporter = getTransporter();
  const fromAddress = process.env.NO_REPLY_EMAIL ?? "oowapp.tech@gmail.com";
  try {
    await transporter.sendMail({
      from: `"OOWAPP" <${fromAddress}>`,
      replyTo: fromAddress,
      to,
      subject,
      html,
      text,
      headers: {
        "X-Mailer": "OOWAPP Mailer",
        Precedence: "transactional",
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : JSON.stringify(err);
    console.error('sendEmail failed:', msg);
    if (err instanceof EmailServiceError) throw err;
    throw new EmailServiceError('Failed to send email. Please try again in a moment.');
  }
}

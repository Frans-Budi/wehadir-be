import { invitationTemplate, otpTemplate } from "./templates";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

export type OtpType = "sign-in" | "email-verification" | "forget-password" | "change-email";

export interface BrevoSender {
  name: string;
  email: string;
}

export function parseSender(raw: string): BrevoSender | { email: string } {
  const match = raw.match(/^\s*(.*?)\s*<\s*([^>]+)\s*>\s*$/);

  if (match) {
    const name = (match[1] ?? "").trim().replace(/^"|"$/g, "");
    const email = (match[2] ?? "").trim();

    return name ? { name, email } : { email };
  }

  return { email: raw.trim() };
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function mailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  if (!mailConfigured()) {
    console.warn(
      `[mail] BREVO_API_KEY/MAIL_FROM missing — skipped email to ${input.to}: ${input.subject}`,
    );
    return;
  }

  const response = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY as string,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: parseSender(process.env.MAIL_FROM ?? ""),
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`[mail] Brevo send failed (${response.status}): ${body.slice(0, 200)}`);
  }
}

export async function sendOtpEmail(input: {
  email: string;
  otp: string;
  type: OtpType;
}): Promise<void> {
  const { subject, html, text } = otpTemplate(input.otp, input.type);
  await sendEmail({ to: input.email, subject, html, text });
}

export async function sendInvitationEmail(input: {
  email: string;
  employeeName: string;
  companyName: string;
  temporaryPassword: string;
  loginUrl: string;
}): Promise<void> {
  const { subject, html, text } = invitationTemplate(input);
  await sendEmail({ to: input.email, subject, html, text });
}

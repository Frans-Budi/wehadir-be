import type { OtpType } from "./brevo";

interface Template {
  subject: string;
  html: string;
  text: string;
}

const OTP_TYPE_LABELS: Record<OtpType, string> = {
  "email-verification": "Verifikasi Email",
  "sign-in": "Masuk",
  "forget-password": "Atur Ulang Password",
  "change-email": "Ubah Email",
};

function baseLayout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#19335A;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="font-size:18px;margin:0 0 16px;">${title}</h1>
      ${bodyHtml}
      <p style="font-size:12px;color:#6b7280;margin:24px 0 0;">Email otomatis dari Wehadir, mohon jangan dibalas.</p>
    </div>
  </body>
</html>`;
}

export function otpTemplate(otp: string, type: OtpType): Template {
  const label = OTP_TYPE_LABELS[type];
  const title = `Kode ${label} Wehadir`;

  const bodyHtml = `
      <p style="font-size:14px;line-height:1.6;">Gunakan kode berikut untuk ${label.toLowerCase()} akun Wehadir Anda:</p>
      <div style="margin:16px 0;padding:20px 16px;background:#f4f6fa;border-radius:8px;text-align:center;-webkit-user-select:all;user-select:all;">
        <span style="font-size:32px;letter-spacing:8px;font-weight:700;color:#14B87A;">${otp}</span>
      </div>
      <p style="margin:0 0 16px;font-size:12px;color:#6b7280;">Tips: ketuk blok kode di atas untuk menyeleksi seluruh kode, lalu salin.</p>
      <p style="font-size:13px;line-height:1.6;color:#374151;">Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun, termasuk rekan HR.</p>`;

  return {
    subject: title,
    html: baseLayout(title, bodyHtml),
    text: `${title}\n\nKode Anda: ${otp}\n\nKode berlaku 10 menit. Jangan bagikan kode ini.`,
  };
}

export function invitationTemplate(input: {
  email: string;
  employeeName: string;
  companyName: string;
  temporaryPassword: string;
  loginUrl: string;
}): Template {
  const title = "Undangan Akun Wehadir";

  const bodyHtml = `
      <p style="font-size:14px;line-height:1.6;">Halo ${input.employeeName},</p>
      <p style="font-size:14px;line-height:1.6;">Anda terdaftar sebagai karyawan <strong>${input.companyName}</strong> di Wehadir. Gunakan akun berikut untuk masuk:</p>
      <p style="font-size:14px;line-height:1.8;margin:16px 0;padding:12px;background:#f4f6fa;border-radius:8px;">
        Email: <strong>${input.email}</strong><br>
        Password sementara: <strong>${input.temporaryPassword}</strong>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#374151;">Segera ganti password setelah masuk pertama. Jika Anda tidak merasa mendaftar, abaikan email ini.</p>
      <p style="margin:24px 0;"><a href="${input.loginUrl}" style="display:inline-block;padding:12px 24px;background:#19335A;color:#ffffff;border-radius:999px;text-decoration:none;font-size:14px;">Masuk ke Wehadir</a></p>`;

  return {
    subject: `Undangan akun Wehadir — ${input.companyName}`,
    html: baseLayout(title, bodyHtml),
    text: `Halo ${input.employeeName},\n\nAnda terdaftar sebagai karyawan ${input.companyName} di Wehadir.\n\nEmail: (alamat ini)\nPassword sementara: ${input.temporaryPassword}\n\nMasuk di: ${input.loginUrl}\n\nSegera ganti password setelah masuk pertama.`,
  };
}

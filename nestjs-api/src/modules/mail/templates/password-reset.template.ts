export interface PasswordResetTemplateInput {
  resetUrl: string;
  expiresAt: string;
  recipientEmail: string;
  brandName?: string;
}

export interface RenderedEmailTemplate {
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatExpiryUtc(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return `${parsed.toUTCString().replace('GMT', 'UTC')}`;
}

export function renderPasswordResetEmail(
  input: PasswordResetTemplateInput,
): RenderedEmailTemplate {
  const brand = input.brandName?.trim() || 'MTEcom';
  const formattedExpiry = formatExpiryUtc(input.expiresAt);
  const safeBrand = escapeHtml(brand);
  const safeUrl = escapeHtml(input.resetUrl);
  const safeEmail = escapeHtml(input.recipientEmail);
  const safeExpiry = escapeHtml(formattedExpiry);
  const year = new Date().getUTCFullYear();

  const subject = `Reset your ${brand} password`;

  const text = [
    `Reset your ${brand} password`,
    '',
    `We received a request to reset the password for your ${brand} account (${input.recipientEmail}).`,
    '',
    'Open the link below to choose a new password:',
    input.resetUrl,
    '',
    `This link is single-use and expires on ${formattedExpiry}.`,
    '',
    "If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.",
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#18181b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Reset your ${safeBrand} password. This link expires on ${safeExpiry}.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f4f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #f4f4f5;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#18181b;">
                    ${safeBrand}
                  </td>
                  <td align="right" style="font-size:12px;font-weight:500;color:#71717a;">
                    Account Security
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#18181b;">
                Reset your password
              </h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#3f3f46;">
                We received a request to reset the password for your ${safeBrand} account associated with
                <strong style="color:#18181b;">${safeEmail}</strong>.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">
                <tr>
                  <td align="center" bgcolor="#18181b" style="border-radius:8px;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#52525b;">
                This link is single-use and expires on <strong style="color:#18181b;">${safeExpiry}</strong>.
              </p>
              <div style="margin:20px 0 0 0;padding:14px 16px;background-color:#fafafa;border:1px solid #e4e4e7;border-radius:8px;">
                <p style="margin:0 0 6px 0;font-size:12px;font-weight:600;color:#52525b;">
                  Button not working? Copy and paste this URL into your browser:
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#27272a;word-break:break-all;">
                  <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline;">${safeUrl}</a>
                </p>
              </div>
              <hr style="border:none;border-top:1px solid #f4f4f5;margin:28px 0 20px 0;" />
              <p style="margin:0;font-size:13px;line-height:1.6;color:#71717a;">
                If you didn't request a password reset, you can safely ignore this email. Your password will not be changed unless you open the link above.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#fafafa;border-top:1px solid #f4f4f5;font-size:12px;color:#a1a1aa;text-align:center;">
              &copy; ${year} ${safeBrand}. Automated security notification.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

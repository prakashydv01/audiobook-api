// Sends email through Resend (https://resend.com). Set RESEND_API_KEY and MAIL_FROM to turn it on.
export const mailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM;

export async function sendMail(to: string, subject: string, text: string) {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
    });
    if (!res.ok) console.error("Mail failed", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("Mail error", error);
  }
}
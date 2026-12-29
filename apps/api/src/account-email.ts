export interface MailBindings {
  EMAIL?: {
    send(mail: { to: string; from: string; text: string; subject: string }): Promise<unknown>;
  };
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}
export async function deliver(
  env: MailBindings,
  to: string,
  purpose: "verify" | "reset",
  token: string,
) {
  const from = env.EMAIL_FROM;
  if (!from) throw Error("Sender unavailable");
  const verify = purpose === "verify";
  const subject = verify ? "Verifikasi email Magangkuy" : "Atur ulang kata sandi Magangkuy";
  const text = [
    subject,
    "",
    verify
      ? "Buka tautan ini dan masukkan kata sandi akun Magangkuy untuk mengonfirmasi email."
      : "Buka tautan ini untuk memilih kata sandi baru. Semua sesi akun akan berakhir.",
    "",
    `https://magangkuy.xyz/jelajah#${purpose}=${token}`,
    "",
    "Tautan pribadi ini berlaku sekali selama 15 menit. Jangan bagikan kepada siapa pun. Jika kamu tidak memintanya, abaikan email ini.",
  ].join("\n");
  const mail = { from, to, subject, text };
  if (env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(mail),
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw Error("Delivery unavailable");
  } else {
    if (!env.EMAIL) throw Error("Delivery unavailable");
    await env.EMAIL.send(mail);
  }
}

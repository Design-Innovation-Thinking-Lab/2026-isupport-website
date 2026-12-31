// Resolves true when the message was handed to the provider (or printed to the
// server log in development), false when it could not be sent. Callers use the
// result to tell the user; the failure reason stays in the server log.
export async function sendVerificationEmail(to: string, verifyUrl: string): Promise<boolean> {
  if (process.env.NODE_ENV === "production") {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("RESEND_API_KEY 未設定，無法寄送驗證信");
      return false;
    }
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL ?? "TW iSupport <noreply@twisupport.com>",
          to,
          subject: "請驗證您的 TW iSupport 帳號",
          html: `<p>感謝您註冊 TW iSupport！請點擊以下連結驗證您的電子信箱：</p><p><a href="${verifyUrl}">${verifyUrl}</a></p><p>此連結 24 小時內有效。</p>`,
        }),
      });
      if (!response.ok) {
        console.error("驗證信寄送失敗", { status: response.status });
        return false;
      }
      return true;
    } catch (err) {
      console.error("驗證信寄送失敗", err);
      return false;
    }
  } else {
    console.log(`\n✉️  Verification link for ${to}: ${verifyUrl}\n`);
    return true;
  }
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  if (process.env.NODE_ENV === "production") {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("RESEND_API_KEY 未設定，無法寄送密碼重設信");
      return;
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL ?? "TW iSupport <noreply@twisupport.com>",
          to,
          subject: "重設您的 TW iSupport 密碼",
          html: `<p>您提出了 TW iSupport 密碼重設請求，請點擊以下連結設定新密碼：</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>此連結一小時內有效。</p>`,
        }),
      });
      if (!response.ok) {
        console.error("密碼重設信寄送失敗", { status: response.status });
      }
    } catch {
      console.error("密碼重設信寄送失敗");
    }
  } else {
    console.log(`\n✉️  Password reset link for ${to}: ${resetUrl}\n`);
  }
}

// Same result contract as sendVerificationEmail: false when it was not sent.
export async function sendSetPasswordEmail(to: string, url: string): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n✉️  Set password link for ${to}: ${url}\n`);
    return true;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY 未設定，無法寄送設定密碼信");
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL ?? "TW iSupport <noreply@twisupport.com>",
        to,
        subject: "驗證信箱並設定您的 TW iSupport 密碼",
        html: `<p>您要為 TW iSupport 帳號設定電子信箱和密碼。請在已登入 TW iSupport 的瀏覽器打開以下連結：</p><p><a href="${url}">${url}</a></p><p>此連結一小時內有效。如果您沒有提出這個要求，請忽略這封信。</p>`,
      }),
    });
    if (!response.ok) {
      console.error("設定密碼信寄送失敗", { status: response.status });
      return false;
    }
    return true;
  } catch {
    console.error("設定密碼信寄送失敗");
    return false;
  }
}

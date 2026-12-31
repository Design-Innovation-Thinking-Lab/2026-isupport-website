export const RATE_LIMITS = {
  otpSendPerPhone: { limit: 1, windowSeconds: 60 },
  otpSendPerPhoneDaily: { limit: 5, windowSeconds: 60 * 60 * 24 },
  otpSendPerIp: { limit: 10, windowSeconds: 60 * 60 },
  otpVerifyPerPhone: { limit: 5, windowSeconds: 15 * 60 },
  registerPerIp: { limit: 5, windowSeconds: 60 * 60 },
  loginPerEmail: { limit: 10, windowSeconds: 15 * 60 },
  verifyEmailResendPerUser: { limit: 1, windowSeconds: 10 * 60 },
  verifyEmailResendPerEmail: { limit: 1, windowSeconds: 10 * 60 },
  verifyEmailResendPerIp: { limit: 10, windowSeconds: 60 * 60 },
  passwordResetRequestPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  passwordResetRequestPerIp: { limit: 10, windowSeconds: 60 * 60 },
  setPasswordPerUser: { limit: 5, windowSeconds: 60 * 60 },
  setPasswordPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  // 研究編號綁定：每個帳號 15 分鐘內最多 5 次嘗試（鍵 join:user:<userId>）
  joinBindPerUser: { limit: 5, windowSeconds: 15 * 60 },
  // 每個研究編號 24 小時內最多 10 次嘗試（鍵 join:study:<研究編號>），不分帳號。
  // 末 3 碼只有 1000 種：照這個上限，換再多帳號平均也要約 50 天才猜得到一個編號；
  // 受測者本人打錯幾次（每帳號 15 分鐘 5 次）還有餘裕，真的被鎖住最多等一天或聯絡研究團隊。
  joinBindPerStudyId: { limit: 10, windowSeconds: 24 * 60 * 60 },
} as const;

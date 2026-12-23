import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import LINE from "next-auth/providers/line";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { normalizeEmail } from "./email";
import { checkRateLimit } from "./rate-limit";
import { RATE_LIMITS } from "./rate-limit-policies";

// Thrown after the password matched an account whose email is not verified yet.
// next-auth surfaces `code` to the client `signIn(..., { redirect: false })`
// result, so the login page can explain why and offer a resend.
class EmailNotVerified extends CredentialsSignin {
  code = "email_not_verified";
}

// Real bcrypt hash (cost 12, same as registration) of a throwaway string; compared
// against when the account is missing so both paths take similar time.
const DUMMY_HASH = "$2b$12$bhuW8p3/D3QorbogOEo/kuWGE5Mhg3E8T7G1a3E0tUuLQm0PIRKXm";

// 登入紀錄的方式：LINE、簡訊驗證碼各自一種，其餘 credentials（信箱密碼）都記 email。
function loginMethodFor(provider: string): "line" | "phone" | "email" {
  if (provider === "line") return "line";
  if (provider === "phone") return "phone";
  return "email";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    LINE({
      clientId: process.env.LINE_CLIENT_ID ?? "",
      clientSecret: process.env.LINE_CLIENT_SECRET ?? "",
      // 預設 QR 碼畫面只在電腦版加，由 app/api/line-login/route.ts 依裝置帶入（手機掃不了自己的螢幕）。
    }),

    // Phone OTP credentials provider
    Credentials({
      id: "phone",
      credentials: {
        phone: { label: "Phone", type: "text" },
        code: { label: "OTP Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.code) return null;
        const phone = credentials.phone as string;
        const code = credentials.code as string;

        const { limit, windowSeconds } = RATE_LIMITS.otpVerifyPerPhone;
        const attempt = await checkRateLimit(`otp_verify:${phone}`, limit, windowSeconds);
        if (!attempt.ok) return null;

        const otp = await db.otpCode.findFirst({
          where: {
            phoneNumber: phone,
            used: false,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
        });
        if (!otp || !(await bcrypt.compare(code, otp.code))) return null;

        // Conditional update: only the request that flips used false -> true wins,
        // so two simultaneous logins with the same code cannot both succeed.
        const consumed = await db.otpCode.updateMany({
          where: { id: otp.id, used: false, expiresAt: { gt: new Date() } },
          data: { used: true },
        });
        if (consumed.count !== 1) return null;

        const dbUser = await db.user.findUnique({ where: { phoneNumber: phone } });
        if (!dbUser) return null;

        return { id: String(dbUser.id), isAdmin: dbUser.isAdmin ?? false };
      },
    }),

    // Email/password credentials (for admin and dev testing)
    Credentials({
      id: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = normalizeEmail(credentials.email as string);

        const { limit, windowSeconds } = RATE_LIMITS.loginPerEmail;
        const attempt = await checkRateLimit(`login:${email}`, limit, windowSeconds);
        if (!attempt.ok) return null;

        const user = await db.user.findUnique({
          where: { emailAddress: email },
        });
        if (!user || !user.passwordDigest) {
          await bcrypt.compare(credentials.password as string, DUMMY_HASH);
          return null;
        }

        const match = await bcrypt.compare(
          credentials.password as string,
          user.passwordDigest
        );
        if (!match) return null;

        // Checked only after the password matched, so someone without the
        // password cannot use the login page to learn which emails exist.
        if (!user.emailVerifiedAt) throw new EmailNotVerified();

        return {
          id: String(user.id),
          email: user.emailAddress ?? undefined,
          isAdmin: user.isAdmin ?? false,
        };
      },
    }),
  ],

  session: { strategy: "jwt" },

  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "line") {
        const lineId = account.providerAccountId;
        // LINE provider 是 OIDC（Auth.js `type: "oidc"`），profile 是 ID token 的 claims：
        // 名稱在 `name`、頭像在 `picture`、信箱在 `email`（LINE 官方 ID token 欄位同名）。
        const lineProfile = profile as
          | { name?: string; email?: string; picture?: string }
          | undefined;
        const lineName =
          typeof lineProfile?.name === "string" ? lineProfile.name.trim() || undefined : undefined;
        const emailAddress = lineProfile?.email
          ? normalizeEmail(lineProfile.email) || undefined
          : undefined;

        let dbUser = await db.user.findUnique({ where: { lineId } });
        if (!dbUser) {
          let emailAvailableForNewUser = emailAddress;

          if (emailAddress) {
            const emailUser = await db.user.findUnique({
              where: { emailAddress },
            });

            if (emailUser?.emailVerifiedAt) {
              try {
                dbUser = await db.user.update({
                  where: { id: emailUser.id },
                  data: { lineId, ...(lineName ? { lineDisplayName: lineName } : {}) },
                });
              } catch (error) {
                console.error("LINE account linking failed", {
                  existingUserId: emailUser.id,
                  error,
                });
                throw error;
              }
            } else if (emailUser) {
              console.warn("LINE account linking blocked", {
                reason: "email_not_verified",
                existingUserId: emailUser.id,
              });
              emailAvailableForNewUser = undefined;
            }
          }

          if (!dbUser) {
            dbUser = await db.user.create({
              data: {
                lineId,
                emailAddress: emailAvailableForNewUser,
                emailVerifiedAt: new Date(),
                ...(lineName ? { lineDisplayName: lineName } : {}),
              },
            });
          }
        } else if (lineName && dbUser.lineDisplayName !== lineName) {
          // 既有 LINE 帳號：名稱和資料庫不同才更新；名稱是空的不覆蓋舊值。
          // 寫名稱失敗只記 console，不擋登入。
          try {
            await db.user.update({
              where: { id: dbUser.id },
              data: { lineDisplayName: lineName },
            });
          } catch (error) {
            console.error("Failed to update LINE display name", { userId: dbUser.id, error });
          }
        }
        user.id = String(dbUser.id);
        (user as { isAdmin?: boolean }).isAdmin = dbUser.isAdmin ?? false;
        (user as { displayName?: string }).displayName = lineName;
      }
      return true;
    },

    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.isAdmin = (user as { isAdmin?: boolean }).isAdmin ?? false;
      }
      return token;
    },

    session({ session, token }) {
      session.user.id = token.userId as string;
      (session.user as { isAdmin?: boolean }).isAdmin = token.isAdmin as boolean;
      return session;
    },
  },

  events: {
    // 只在登入成功後觸發，所以密碼錯誤不會留紀錄。
    // user.id 此時已是資料庫編號：LINE 在 callbacks.signIn 改過，credentials 的 authorize 回傳的就是資料庫編號。
    // 紀錄寫入失敗只記 console，不擋登入。
    async signIn({ user, account }) {
      const userId = Number(user?.id);
      if (!account || !Number.isInteger(userId)) return;
      try {
        await db.loginEvent.create({
          data: { userId, method: loginMethodFor(account.provider) },
        });
      } catch (error) {
        console.error("Failed to record login event", { userId, error });
      }
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },
});

import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";

/**
 * LINE 登入的起點：登入、註冊、加入研究三個按鈕都用一般 HTML 表單 POST 到這裡，
 * 這裡回 303 直接轉到 LINE 授權網址。
 *
 * 為什麼不用伺服器動作（server action）：頁面 hydrate 後，React 會攔下伺服器動作的表單，
 * 收到外部轉址時由前端 JavaScript 呼叫 location.assign 跳轉。LINE 文件寫明 iOS 上
 * 用 JavaScript 導向授權網址時 Universal Links 不會喚起 LINE app，自動登入失敗，
 * 使用者只看到信箱或 QR 碼登入畫面（手機上無法掃自己螢幕上的 QR 碼）。
 * 一般表單送出加伺服器 303 轉址是瀏覽器自己的導覽，中間沒有 JavaScript。
 * https://developers.line.biz/en/docs/line-login/how-to-handle-auto-login-failure/
 */

type Target = "login" | "join" | "register";

const BACK_TO: Record<Target, string> = {
  login: "/login",
  join: "/join",
  register: "/register",
};

function isTarget(value: unknown): value is Target {
  return value === "login" || value === "join" || value === "register";
}

function lineCredentialsConfigured() {
  return Boolean(process.env.LINE_CLIENT_ID?.trim() && process.env.LINE_CLIENT_SECRET?.trim());
}

/** 手機與平板：不指定預設 QR 碼畫面（自動登入失敗時，掃自己螢幕上的 QR 碼是死路）。 */
function isMobile(userAgent: string | null): boolean {
  return /iPhone|iPad|iPod|Android|Mobile/i.test(userAgent ?? "");
}

function redirectToFor(target: Target, form: FormData): string {
  if (target === "login") return "/";
  if (target === "join") return "/join";
  const params = new URLSearchParams();
  const userType = form.get("userType");
  const caregiverType = form.get("caregiverType");
  if (typeof userType === "string" && userType) params.set("userType", userType);
  if (typeof caregiverType === "string" && caregiverType) params.set("caregiverType", caregiverType);
  return `/api/auth/profile-setup?${params.toString()}`;
}

export async function POST(request: Request) {
  const self = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== self.origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const form = await request.formData();
  const target = form.get("target");
  if (!isTarget(target)) {
    return new NextResponse("Bad Request", { status: 400 });
  }

  if (!lineCredentialsConfigured()) {
    return NextResponse.redirect(new URL(`${BACK_TO[target]}?error=line_not_configured`, self), 303);
  }

  // 電腦版維持預設 QR 碼登入（用手機 LINE 掃電腦螢幕）；手機版交給 LINE 自動登入。
  const authorizationParams = isMobile(request.headers.get("user-agent"))
    ? undefined
    : { initial_amr_display: "lineqr" };

  const url: string = await signIn(
    "line",
    { redirectTo: redirectToFor(target, form), redirect: false },
    authorizationParams
  );
  return NextResponse.redirect(url, 303);
}

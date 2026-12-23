// 後台與會員頁共用的顯示名稱：LINE 名稱 → 信箱 @ 前段 → 電話 → 「用戶 {id}」。
// 研究者在後台要靠名字認人，所以 LINE 登入的人以 LINE 名稱優先。

export type DisplayNameSource = {
  id: number;
  lineDisplayName?: string | null;
  emailAddress?: string | null;
  phoneNumber?: string | null;
};

export function userDisplayName(user: DisplayNameSource): string {
  const lineName = user.lineDisplayName?.trim();
  if (lineName) return lineName;
  if (user.emailAddress) return user.emailAddress.split("@")[0];
  return user.phoneNumber ?? `用戶 ${user.id}`;
}

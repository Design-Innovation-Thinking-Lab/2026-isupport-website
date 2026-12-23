import Link from "next/link";

/**
 * 目標頁底部的入口（原型外籍看護頁）：「看全部照顧資源」按鈕，下面一行「照顧累了的時候」加「照顧者的心理支持」。
 * 放在申請長照色帶上方；沒有色帶的頁面放在最下面。
 * all 為 false 時只放第二行（確認失智頁沒有「看全部照顧資源」）；carer 為 false 時只放第一行（心理支持頁本身）。
 */
export default function AllResourcesLink({ all = true, carer = true }: { all?: boolean; carer?: boolean }) {
  return (
    <div className="tw-wrap tw-end" data-all-resources={all ? "" : undefined}>
      {all && (
        <div className="tw-all">
          <Link href="/resources/all" className="tw-btn tw-btn-line">
            看全部照顧資源
          </Link>
        </div>
      )}
      {carer && (
        <p className="tw-carer" data-carer="">
          照顧累了的時候
          <Link href="/resources/goal/support" className="tw-lbtn">
            照顧者的心理支持
          </Link>
        </p>
      )}
    </div>
  );
}

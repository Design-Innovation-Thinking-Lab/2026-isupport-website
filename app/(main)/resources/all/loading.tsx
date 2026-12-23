export default function ResourcesLoading() {
  return (
    <div className="tw-page tw-goal tw-allpage" aria-busy="true">
      {/* 頁首色帶的骨架 */}
      <div className="tw-ghero tw-skel-head">
        <div role="status" className="tw-skel" style={{ width: "10em", height: "2rem" }} />
        <div className="tw-skel" style={{ width: "min(26em, 90%)", height: "1rem" }} />
      </div>

      <div className="tw-wrap tw-rbody">
        {/* 地圖的骨架 */}
        <div className="tw-card tw-skel" style={{ height: "420px" }} />

        {/* 分類加三欄卡片的骨架 */}
        {[0, 1].map((section) => (
          <div key={section} className="tw-xcat">
            <div className="tw-skel" style={{ width: "9em", height: "1.4rem" }} />
            <div className="tw-xgrid">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="tw-xcard tw-skel" style={{ minHeight: "160px" }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

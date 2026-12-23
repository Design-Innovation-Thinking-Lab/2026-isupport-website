export default function MemberLoading() {
  return (
    <div className="tw-page tw-goal tw-member" aria-busy="true">
      {/* 頁首色帶的骨架：頭像、姓名、信箱 */}
      <div role="status" className="tw-ghero tw-memhead tw-skel-head">
        <div className="tw-skel" style={{ width: "112px", height: "112px", borderRadius: "50%" }} />
        <div className="tw-skel" style={{ width: "9em", height: "1.6rem" }} />
        <div className="tw-skel" style={{ width: "14em", height: "1rem" }} />
      </div>

      <div className="tw-wrap tw-rbody">
        {/* 兩張卡片的骨架 */}
        {[0, 1].map((i) => (
          <div key={i} className="tw-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="tw-skel" style={{ width: "9em", height: "1.3rem" }} />
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="tw-skel" style={{ width: "100%", height: "1.1rem" }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

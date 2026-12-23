import VideoCarouselGrid from "./VideoCarouselGrid";
import VideoCarouselClient from "./VideoCarouselClient";

const VIDEOS = [
  { title: "尋求並接受幫助", ytId: "Cw8mHJ0Lnu8" },
  { title: "照顧好您自己", ytId: "QRiOq7r-o_I" },
  { title: "為將來做預先規劃", ytId: "9lbgga9VoyE" },
  { title: "保持積極樂觀的心情", ytId: "HAwPQgfJbyo" },
  { title: "保持愉快的生活", ytId: "NrxSCbqRPs8" },
  { title: "促進溝通", ytId: "qqpM5AMJgVo" },
];

export default function VideoCarousel() {
  const first3 = VIDEOS.slice(0, 3);
  const rest3 = VIDEOS.slice(3);

  return (
    <>
      <div className="home-section-head">
        <div>
          <h3 style={{ fontSize: "28px" }}>精選影片</h3>
          <p className="section-sub">共六支影片，介紹核心照護技巧</p>
        </div>
      </div>
      <VideoCarouselGrid videos={first3} startIndex={0} />
      <VideoCarouselClient videos={rest3} startIndex={3} />
    </>
  );
}

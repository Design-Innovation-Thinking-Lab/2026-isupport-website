type Video = { title: string; ytId: string };

interface Props {
  videos: Video[];
  startIndex?: number;
}

export default function VideoCarouselGrid({ videos, startIndex = 0 }: Props) {
  return (
    <div className="home-grid-3">
      {videos.map((video, i) => (
        <div key={video.ytId} className="video-card">
          <a href={`https://youtu.be/${video.ytId}`} target="_blank" rel="noopener noreferrer">
            <div className="video-thumb">
              <img
                src={`https://i.ytimg.com/vi/${video.ytId}/hqdefault.jpg`}
                alt={`影片第 ${startIndex + i + 1} 集縮圖`}
                loading="lazy"
                width={480}
                height={360}
              />
              <div className="video-overlay">
                <div className="video-play">▶</div>
              </div>
            </div>
          </a>
          <p className="video-eyebrow">影片 第 {startIndex + i + 1} 集</p>
          <h3 className="video-title">{video.title}</h3>
        </div>
      ))}
    </div>
  );
}

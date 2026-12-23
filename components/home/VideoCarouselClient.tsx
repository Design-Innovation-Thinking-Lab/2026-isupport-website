"use client";

import { useState } from "react";
import VideoCarouselGrid from "./VideoCarouselGrid";

type Video = { title: string; ytId: string };

interface Props {
  videos: Video[];
  startIndex: number;
}

export default function VideoCarouselClient({ videos, startIndex }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      {expanded && <VideoCarouselGrid videos={videos} startIndex={startIndex} />}
      <button
        onClick={() => setExpanded((e) => !e)}
        style={{
          display: "block",
          margin: "1.5rem auto 0",
          padding: "0.55rem 1.5rem",
          borderRadius: "999px",
          border: "1px solid var(--color-border)",
          background: "white",
          cursor: "pointer",
          fontWeight: 500,
          fontSize: "0.9rem",
          color: "var(--color-text-main)",
        }}
      >
        {expanded ? "收合 ↑" : "查看更多"}
      </button>
    </>
  );
}

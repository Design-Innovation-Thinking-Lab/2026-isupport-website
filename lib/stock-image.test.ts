import { afterEach, describe, expect, it, vi } from "vitest";
import { stockImage } from "./stock-image";

describe("stockImage", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("沒設圖庫網址時讀本機 public/ 的同路徑檔案", () => {
    vi.stubEnv("NEXT_PUBLIC_STOCK_IMAGE_BASE_URL", "");
    expect(stockImage("/images/soco/soco_16169.png")).toBe("/images/soco/soco_16169.png");
  });

  it("設了圖庫網址時接在網址後面，結尾多的斜線與空白會去掉", () => {
    vi.stubEnv("NEXT_PUBLIC_STOCK_IMAGE_BASE_URL", " https://x.supabase.co/storage/v1/object/public/stock/ ");
    expect(stockImage("/images/photo/25739.jpg")).toBe(
      "https://x.supabase.co/storage/v1/object/public/stock/images/photo/25739.jpg",
    );
  });
});

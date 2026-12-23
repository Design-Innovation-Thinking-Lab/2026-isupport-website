"use client";
import dynamic from "next/dynamic";
const TourModal = dynamic(() => import("./TourModal"), { ssr: false });
export default function TourModalDynamic() {
  return <TourModal />;
}

import type { Metadata } from "next";
import { Explore } from "@/features/guides/Explore";

export const metadata: Metadata = { title: "Explore guides" };

// Public: anyone can browse published guides.
export default function Page() {
  return <Explore />;
}

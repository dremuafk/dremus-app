import type { Metadata } from "next";
import InnerPageShell from "./components/InnerPageShell";
import NotFoundClient from "./components/NotFoundClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Page not found",
  description: "That address is not on Dremu's App.",
  path: "/404/",
  index: false,
});

export default function NotFound() {
  return (
    <InnerPageShell>
      <NotFoundClient />
    </InnerPageShell>
  );
}

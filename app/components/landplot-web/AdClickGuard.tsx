"use client";

import { useEffect } from "react";
import { installAdOpenPatch } from "@/lib/landplot-web/ad-click";

/** Keep house-ad taps on a new focused tab. Network ads keep their own clicks. */
export default function AdClickGuard() {
  useEffect(() => installAdOpenPatch(), []);
  return null;
}

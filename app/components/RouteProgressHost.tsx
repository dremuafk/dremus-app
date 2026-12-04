"use client";

import { Suspense } from "react";
import RouteProgress from "./RouteProgress";

/** Suspense boundary required because RouteProgress reads search params. */
export default function RouteProgressHost() {
  return (
    <Suspense fallback={null}>
      <RouteProgress />
    </Suspense>
  );
}

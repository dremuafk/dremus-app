/** Google Maps JS API key — set via NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (GitHub secret / .env.local). */
export const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";

export type MapStyle = "hybrid" | "satellite" | "roadmap" | "terrain";

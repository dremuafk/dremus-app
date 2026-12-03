/** Google Maps JS API key (same family as the Android mapper manifest key). */
export const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
  "AIzaSyCpEfssPPVCBAy4f5qnsQaYpZkRaiVb5lA";

export type MapStyle = "hybrid" | "satellite" | "roadmap" | "terrain";

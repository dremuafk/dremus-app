import { isIosDevice } from "./install-app";

/** Short name printed beside the report logo so a PDF shows where it was made. */
export function reportSourceLabel(): string {
  if (typeof navigator === "undefined") return "Online";
  if (isIosDevice()) return "iPhone";
  if (/Android/i.test(navigator.userAgent)) return "Android";
  return "Online";
}

export function reportSourceCaption(): string {
  return `Generated from ${reportSourceLabel()}`;
}

/** Phone vs computer wording for the hosted LandPlot Mapper web app. */

export type DeviceCopy = {
  isPhone: boolean;
  device: "phone" | "computer";
  thisDevice: string;
  onThisDevice: string;
  saveOnThisDevice: string;
  savedOnThisDevice: string;
  noPlotsYet: string;
  everyPlotAsk: string;
  howWorkIsKept: string;
  savedDisplayHint: string;
};

function phoneFromNavigator(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

export function deviceCopy(isPhone = phoneFromNavigator()): DeviceCopy {
  const device = isPhone ? "phone" : "computer";
  const thisDevice = isPhone ? "this phone" : "this pc";
  const onThisDevice = isPhone ? "on this phone" : "on this pc";
  return {
    isPhone,
    device,
    thisDevice,
    onThisDevice,
    saveOnThisDevice: isPhone ? "Save on the phone" : "Save on this pc",
    savedOnThisDevice: isPhone
      ? "Saved on this phone. Nothing was uploaded."
      : "Saved on this computer. Nothing was uploaded.",
    noPlotsYet: isPhone
      ? "No plots are stored on this phone yet."
      : "No plots are stored on this computer yet.",
    everyPlotAsk: `Save one plot, or every plot ${onThisDevice}?`,
    howWorkIsKept: isPhone
      ? "Plots stay on this phone. The app does not ask for an account, and a plot leaves the phone only when you save or share a file. Map pictures, advertisements, and an optional photo reading use an internet connection."
      : "Plots stay on this computer. The app does not ask for an account, and a plot leaves the computer only when you save or share a file. Map pictures, advertisements, and an optional photo reading use an internet connection.",
    savedDisplayHint: `Saved ${onThisDevice}. Used for the coordinate list and as the home map destination when no plot is saved.`,
  };
}

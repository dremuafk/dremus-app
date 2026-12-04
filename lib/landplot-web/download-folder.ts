/**
 * Remember a default folder for report PDFs and other exports.
 * Handle is kept in IndexedDB so later saves reuse the same place.
 */

const DB_NAME = "landplot-web-download-v1";
const STORE = "handles";
const DIR_KEY = "reportPdfFolder";
const DB_VERSION = 1;

type DirHandle = FileSystemDirectoryHandle;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("IndexedDB open failed."));
  });
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as Window & { showDirectoryPicker?: unknown })
      .showDirectoryPicker === "function"
  );
}

export async function getStoredDownloadFolder(): Promise<DirHandle | null> {
  try {
    const db = await openDb();
    try {
      return await new Promise<DirHandle | null>((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(DIR_KEY);
        req.onsuccess = () => {
          const value = req.result as DirHandle | undefined;
          resolve(value ?? null);
        };
        req.onerror = () =>
          reject(req.error ?? new Error("Folder load failed."));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function storeDownloadFolder(handle: DirHandle): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(handle, DIR_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Folder save failed."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Folder save aborted."));
    });
  } finally {
    db.close();
  }
}

export async function clearStoredDownloadFolder(): Promise<void> {
  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(DIR_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error("Folder clear failed."));
      });
    } finally {
      db.close();
    }
  } catch {
    /* ignore */
  }
}

export async function ensureWritePermission(dir: DirHandle): Promise<boolean> {
  const opts = { mode: "readwrite" as const };
  const anyDir = dir as DirHandle & {
    queryPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
    requestPermission?: (o: {
      mode: "readwrite";
    }) => Promise<PermissionState>;
  };
  if (typeof anyDir.queryPermission === "function") {
    const q = await anyDir.queryPermission(opts);
    if (q === "granted") return true;
  }
  if (typeof anyDir.requestPermission === "function") {
    const r = await anyDir.requestPermission(opts);
    return r === "granted";
  }
  return true;
}

/** Prove the site can create a file in this folder before remembering it. */
export async function verifyFolderWritable(dir: DirHandle): Promise<boolean> {
  const probeName = `.landplot-write-test-${Date.now()}.tmp`;
  try {
    const ok = await ensureWritePermission(dir);
    if (!ok) return false;
    const file = await dir.getFileHandle(probeName, { create: true });
    const writable = await file.createWritable();
    await writable.write("landplot-ok");
    await writable.close();
    try {
      await dir.removeEntry(probeName);
    } catch {
      /* best-effort cleanup */
    }
    return true;
  } catch {
    try {
      await dir.removeEntry(probeName);
    } catch {
      /* ignore */
    }
    return false;
  }
}

async function showPicker(): Promise<DirHandle | null> {
  if (!supportsDirectoryPicker()) return null;
  try {
    const w = window as unknown as {
      showDirectoryPicker: (opts?: {
        id?: string;
        mode?: "read" | "readwrite";
        startIn?: string;
      }) => Promise<DirHandle>;
    };
    return await w.showDirectoryPicker({
      id: "landplot-report-pdfs",
      mode: "readwrite",
      startIn: "downloads",
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    throw err;
  }
}

export type ChooseFolderResult =
  | { status: "saved"; folderName: string }
  | { status: "cancelled" }
  | { status: "denied"; message: string }
  | { status: "unsupported" };

/**
 * Ask the user for a folder, verify write permission, then store it as default.
 */
export async function chooseExportFolder(): Promise<ChooseFolderResult> {
  if (!supportsDirectoryPicker()) {
    return { status: "unsupported" };
  }
  const dir = await showPicker();
  if (!dir) return { status: "cancelled" };

  const permitted = await ensureWritePermission(dir);
  if (!permitted) {
    return {
      status: "denied",
      message: "Permission to save in that folder was not granted.",
    };
  }
  const writable = await verifyFolderWritable(dir);
  if (!writable) {
    return {
      status: "denied",
      message: "This browser cannot write files in that folder.",
    };
  }

  await storeDownloadFolder(dir);
  return { status: "saved", folderName: dir.name || "chosen folder" };
}

export async function getExportFolderLabel(): Promise<string | null> {
  const dir = await getStoredDownloadFolder();
  if (!dir) return null;
  const ok = await ensureWritePermission(dir);
  if (!ok) return null;
  return dir.name || "Saved folder";
}

export type SaveToFolderResult =
  | { status: "saved"; folderName: string; fileName?: string }
  | { status: "cancelled" }
  | { status: "unsupported" };

let lastSavedFileName: string | null = null;

type FileHandle = FileSystemFileHandle;

let lastSavedFileHandle: FileHandle | null = null;

/**
 * Open the save folder as close to Explorer as the web platform allows.
 * Tries native reveal APIs first, then opens a file dialog already inside
 * that folder so the user can see the saved PDF.
 */
export async function openExportFolder(): Promise<
  "opened" | "cancelled" | "unavailable"
> {
  if (!supportsDirectoryPicker()) return "unavailable";
  const dir = await getStoredDownloadFolder();
  if (!dir) return "unavailable";
  const ok = await ensureWritePermission(dir);
  if (!ok) return "unavailable";

  // Experimental Chromium: reveal file/folder in the OS file manager.
  const reveal = async (handle: FileHandle | DirHandle | null) => {
    if (!handle) return false;
    const anyHandle = handle as FileHandle & {
      showInDirectory?: () => Promise<void>;
    };
    if (typeof anyHandle.showInDirectory === "function") {
      try {
        await anyHandle.showInDirectory();
        return true;
      } catch {
        /* not supported / blocked */
      }
    }
    return false;
  };

  if (await reveal(lastSavedFileHandle)) return "opened";
  if (await reveal(dir)) return "opened";

  // Resolve the last saved file handle if we only remembered the name.
  if (!lastSavedFileHandle && lastSavedFileName) {
    try {
      lastSavedFileHandle = await dir.getFileHandle(lastSavedFileName);
      if (await reveal(lastSavedFileHandle)) return "opened";
    } catch {
      /* file may have been moved */
    }
  }

  try {
    const w = window as unknown as {
      showOpenFilePicker?: (opts?: {
        id?: string;
        startIn?: DirHandle | string;
        multiple?: boolean;
        types?: Array<{
          description?: string;
          accept: Record<string, string[]>;
        }>;
      }) => Promise<FileHandle[]>;
      showDirectoryPicker: (opts?: {
        id?: string;
        mode?: "read" | "readwrite";
        startIn?: DirHandle | string;
      }) => Promise<DirHandle>;
    };

    // Opens the OS file dialog already inside the save folder (shows the PDF).
    if (typeof w.showOpenFilePicker === "function") {
      await w.showOpenFilePicker({
        id: "landplot-open-saved",
        startIn: dir,
        multiple: false,
        types: [
          {
            description: "Saved reports",
            accept: {
              "application/pdf": [".pdf"],
              "text/csv": [".csv"],
              "application/vnd.google-earth.kml+xml": [".kml"],
              "application/vnd.google-earth.kmz": [".kmz"],
            },
          },
        ],
      });
      return "opened";
    }

    await w.showDirectoryPicker({
      id: "landplot-report-pdfs",
      mode: "readwrite",
      startIn: dir,
    });
    return "opened";
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return "cancelled";
    }
    return "unavailable";
  }
}

/**
 * Save a blob into the remembered download folder.
 * First time (or if permission is lost): asks the user to choose a folder.
 */
export async function saveBlobToDownloadFolder(
  blob: Blob,
  fileName: string,
): Promise<SaveToFolderResult> {
  if (!supportsDirectoryPicker()) {
    return { status: "unsupported" };
  }

  let dir = await getStoredDownloadFolder();
  if (dir) {
    const ok = await ensureWritePermission(dir);
    if (!ok) dir = null;
  }
  if (!dir) {
    const picked = await chooseExportFolder();
    if (picked.status === "cancelled") return { status: "cancelled" };
    if (picked.status !== "saved") return { status: "unsupported" };
    dir = await getStoredDownloadFolder();
    if (!dir) return { status: "cancelled" };
  }

  try {
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    lastSavedFileName = fileName;
    lastSavedFileHandle = fileHandle;
    return {
      status: "saved",
      folderName: dir.name || "chosen folder",
      fileName,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { status: "cancelled" };
    }
    await clearStoredDownloadFolder();
    const again = await chooseExportFolder();
    if (again.status !== "saved") {
      return again.status === "cancelled"
        ? { status: "cancelled" }
        : { status: "unsupported" };
    }
    const next = await getStoredDownloadFolder();
    if (!next) return { status: "cancelled" };
    const fileHandle = await next.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    lastSavedFileName = fileName;
    lastSavedFileHandle = fileHandle;
    return {
      status: "saved",
      folderName: next.name || "chosen folder",
      fileName,
    };
  }
}

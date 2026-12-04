/**
 * Remember a default folder for report PDFs (File System Access API).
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

function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as Window & { showDirectoryPicker?: unknown })
      .showDirectoryPicker === "function"
  );
}

async function ensureWritePermission(dir: DirHandle): Promise<boolean> {
  const opts = { mode: "readwrite" as const };
  // queryPermission / requestPermission exist on FileSystemHandle in supporting browsers.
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

async function pickDownloadFolder(): Promise<DirHandle | null> {
  if (!supportsDirectoryPicker()) return null;
  try {
    const w = window as unknown as {
      showDirectoryPicker: (opts?: {
        id?: string;
        mode?: "read" | "readwrite";
        startIn?: string;
      }) => Promise<DirHandle>;
    };
    const dir = await w.showDirectoryPicker({
      id: "landplot-report-pdfs",
      mode: "readwrite",
      startIn: "downloads",
    });
    await storeDownloadFolder(dir);
    return dir;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    throw err;
  }
}

export type SaveToFolderResult =
  | { status: "saved"; folderName: string }
  | { status: "cancelled" }
  | { status: "unsupported" };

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
    dir = await pickDownloadFolder();
    if (!dir) return { status: "cancelled" };
  }

  try {
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return { status: "saved", folderName: dir.name || "chosen folder" };
  } catch (err) {
    // Stale handle / permission — clear and ask once more.
    if (err instanceof DOMException && err.name === "AbortError") {
      return { status: "cancelled" };
    }
    await clearStoredDownloadFolder();
    const again = await pickDownloadFolder();
    if (!again) return { status: "cancelled" };
    const fileHandle = await again.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return { status: "saved", folderName: again.name || "chosen folder" };
  }
}

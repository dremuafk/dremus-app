/**
 * Remember a default folder for report PDFs and other exports.
 * Handle + folder name are kept in IndexedDB so later saves reuse the same place.
 */

const DB_NAME = "landplot-web-download-v1";
const STORE = "handles";
const DIR_KEY = "reportPdfFolder";
const DIR_META_KEY = "reportPdfFolderMeta";
const DB_VERSION = 1;

type DirHandle = FileSystemDirectoryHandle;

type FolderMeta = {
  name: string;
};

export type FolderPermissionState = "granted" | "prompt" | "denied" | "none";

export type ExportFolderStatus = {
  folderName: string | null;
  permission: FolderPermissionState;
  supported: boolean;
};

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

async function getStoredFolderMeta(): Promise<FolderMeta | null> {
  try {
    const db = await openDb();
    try {
      return await new Promise<FolderMeta | null>((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(DIR_META_KEY);
        req.onsuccess = () => {
          const value = req.result as FolderMeta | undefined;
          if (value && typeof value.name === "string" && value.name.trim()) {
            resolve({ name: value.name });
            return;
          }
          resolve(null);
        };
        req.onerror = () =>
          reject(req.error ?? new Error("Folder meta load failed."));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

async function storeFolderMeta(meta: FolderMeta): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(meta, DIR_META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Folder meta save failed."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Folder meta save aborted."));
    });
  } finally {
    db.close();
  }
}

export async function storeDownloadFolder(handle: DirHandle): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.put(handle, DIR_KEY);
      store.put({ name: handle.name || "chosen folder" }, DIR_META_KEY);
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
        const store = tx.objectStore(STORE);
        store.delete(DIR_KEY);
        store.delete(DIR_META_KEY);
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

/** Read current permission without prompting the user. */
export async function queryWritePermission(
  dir: DirHandle,
): Promise<FolderPermissionState> {
  const opts = { mode: "readwrite" as const };
  const anyDir = dir as DirHandle & {
    queryPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
  };
  if (typeof anyDir.queryPermission === "function") {
    try {
      const q = await anyDir.queryPermission(opts);
      if (q === "granted") return "granted";
      if (q === "denied") return "denied";
      return "prompt";
    } catch {
      return "prompt";
    }
  }
  return "granted";
}

/**
 * Request write permission (must run from a user gesture after refresh).
 * Does not open the folder picker.
 */
export async function ensureWritePermission(dir: DirHandle): Promise<boolean> {
  const opts = { mode: "readwrite" as const };
  const anyDir = dir as DirHandle & {
    queryPermission?: (o: { mode: "readwrite" }) => Promise<PermissionState>;
    requestPermission?: (o: {
      mode: "readwrite";
    }) => Promise<PermissionState>;
  };
  if (typeof anyDir.queryPermission === "function") {
    try {
      const q = await anyDir.queryPermission(opts);
      if (q === "granted") return true;
    } catch {
      /* fall through to request */
    }
  }
  // Denied or prompt: ask again from a Save / Export click.
  if (typeof anyDir.requestPermission === "function") {
    try {
      const r = await anyDir.requestPermission(opts);
      return r === "granted";
    } catch {
      return false;
    }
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

let pickerBlocked = false;

async function showPicker(): Promise<DirHandle | null> {
  pickerBlocked = false;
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
    // PDF building is async, so Chrome may refuse the folder picker without a fresh click.
    if (
      err instanceof DOMException &&
      (err.name === "NotAllowedError" || err.name === "SecurityError")
    ) {
      pickerBlocked = true;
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
  if (!dir) return pickerBlocked ? { status: "unsupported" } : { status: "cancelled" };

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

/**
 * Re-grant write access to the remembered folder (user-gesture required after refresh).
 * Does not ask the user to pick a folder again.
 */
export async function regrantExportFolderAccess(): Promise<
  | { status: "granted"; folderName: string }
  | { status: "denied"; message: string }
  | { status: "missing" }
  | { status: "unsupported" }
> {
  if (!supportsDirectoryPicker()) return { status: "unsupported" };
  const dir = await getStoredDownloadFolder();
  if (!dir) return { status: "missing" };
  const ok = await ensureWritePermission(dir);
  if (!ok) {
    return {
      status: "denied",
      message: "Permission to save in that folder was not granted.",
    };
  }
  const name = dir.name || (await getStoredFolderMeta())?.name || "Saved folder";
  await storeFolderMeta({ name });
  return { status: "granted", folderName: name };
}

/**
 * Folder name for Settings — survives refresh even when the browser
 * wants a fresh permission click before writing again.
 */
export async function getExportFolderLabel(): Promise<string | null> {
  const status = await getExportFolderStatus();
  return status.folderName;
}

export async function getExportFolderStatus(): Promise<ExportFolderStatus> {
  if (!supportsDirectoryPicker()) {
    return { folderName: null, permission: "none", supported: false };
  }

  const dir = await getStoredDownloadFolder();
  const meta = await getStoredFolderMeta();

  if (!dir) {
    return {
      folderName: meta?.name ?? null,
      permission: meta?.name ? "prompt" : "none",
      supported: true,
    };
  }

  const permission = await queryWritePermission(dir);
  const folderName =
    dir.name || meta?.name || (permission === "granted" ? "Saved folder" : null);

  // Keep the human-readable name even when Chrome resets permission to "prompt".
  if (folderName && (!meta || meta.name !== folderName)) {
    try {
      await storeFolderMeta({ name: folderName });
    } catch {
      /* ignore */
    }
  }

  return {
    folderName: folderName || meta?.name || null,
    permission,
    supported: true,
  };
}

export type SaveToFolderResult =
  | { status: "saved"; folderName: string; fileName?: string }
  | { status: "cancelled" }
  | { status: "unsupported" }
  | { status: "denied"; message: string };

let lastSavedFileName: string | null = null;

type FileHandle = FileSystemFileHandle;

let lastSavedFileHandle: FileHandle | null = null;

export type ExportFolderFile = {
  name: string;
  kind: "file" | "directory";
};

export type ExportFolderListing = {
  folderName: string;
  files: ExportFolderFile[];
  lastSavedFileName: string | null;
};

/**
 * List files in the remembered save folder (for an in-app folder browser).
 * Browsers cannot launch Explorer; this is the reliable way to “open” the folder.
 */
export async function listExportFolderFiles(): Promise<
  ExportFolderListing | null
> {
  if (!supportsDirectoryPicker()) return null;
  const dir = await getStoredDownloadFolder();
  if (!dir) return null;
  const ok = await ensureWritePermission(dir);
  if (!ok) return null;

  const files: ExportFolderFile[] = [];
  try {
    const anyDir = dir as DirHandle & {
      entries?: () => AsyncIterableIterator<[string, FileSystemHandle]>;
      values?: () => AsyncIterableIterator<FileSystemHandle>;
    };
    if (typeof anyDir.entries === "function") {
      for await (const [name, handle] of anyDir.entries()) {
        files.push({
          name,
          kind: handle.kind === "directory" ? "directory" : "file",
        });
      }
    } else if (typeof anyDir.values === "function") {
      for await (const handle of anyDir.values()) {
        files.push({
          name: handle.name,
          kind: handle.kind === "directory" ? "directory" : "file",
        });
      }
    } else {
      return null;
    }
  } catch {
    return null;
  }

  files.sort((a, b) => {
    if (a.name === lastSavedFileName) return -1;
    if (b.name === lastSavedFileName) return 1;
    return a.name.localeCompare(b.name);
  });

  return {
    folderName: dir.name || "Saved folder",
    files,
    lastSavedFileName,
  };
}

/** Read a file from the save folder and trigger a browser open/download. */
export async function openExportFolderFile(
  fileName: string,
): Promise<"opened" | "unavailable"> {
  const dir = await getStoredDownloadFolder();
  if (!dir) return "unavailable";
  const ok = await ensureWritePermission(dir);
  if (!ok) return "unavailable";
  try {
    const fileHandle = await dir.getFileHandle(fileName);
    const file = await fileHandle.getFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return "opened";
  } catch {
    return "unavailable";
  }
}

/**
 * Best-effort native reveal; most browsers still cannot open Explorer.
 * Prefer listExportFolderFiles() for a real folder view in the app.
 */
export async function openExportFolder(): Promise<
  "opened" | "cancelled" | "unavailable" | "browse"
> {
  if (!supportsDirectoryPicker()) return "unavailable";
  const dir = await getStoredDownloadFolder();
  if (!dir) return "unavailable";
  const ok = await ensureWritePermission(dir);
  if (!ok) return "unavailable";

  const anyHandle = (lastSavedFileHandle || dir) as FileHandle & {
    showInDirectory?: () => Promise<void>;
  };
  if (typeof anyHandle.showInDirectory === "function") {
    try {
      await anyHandle.showInDirectory();
      return "opened";
    } catch {
      /* fall through to in-app browse */
    }
  }

  // Signal the UI to show the in-app folder browser instead of a file picker.
  return "browse";
}

async function writeBlobToDir(
  dir: DirHandle,
  blob: Blob,
  fileName: string,
): Promise<FileHandle> {
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
  return fileHandle;
}

/**
 * Save a blob into the remembered download folder.
 * First time: asks for a folder. After refresh: only re-asks permission
 * (browser popup), not the folder picker, unless the handle was cleared.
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
    if (!ok) {
      // Keep the remembered folder; do not force a new picker.
      return {
        status: "denied",
        message:
          "Permission to save in your chosen folder was not granted. Allow access in Settings, or choose the folder again.",
      };
    }
  } else {
    const picked = await chooseExportFolder();
    if (picked.status === "cancelled") return { status: "cancelled" };
    if (picked.status !== "saved") {
      return picked.status === "denied"
        ? { status: "denied", message: picked.message }
        : { status: "unsupported" };
    }
    dir = await getStoredDownloadFolder();
    if (!dir) return { status: "cancelled" };
  }

  try {
    const fileHandle = await writeBlobToDir(dir, blob, fileName);
    lastSavedFileName = fileName;
    lastSavedFileHandle = fileHandle;
    const folderName =
      dir.name || (await getStoredFolderMeta())?.name || "chosen folder";
    await storeFolderMeta({ name: folderName });
    return {
      status: "saved",
      folderName,
      fileName,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { status: "cancelled" };
    }
    // Write failed with a stored handle — ask once more to pick a folder.
    const again = await chooseExportFolder();
    if (again.status !== "saved") {
      if (again.status === "cancelled") return { status: "cancelled" };
      if (again.status === "denied") {
        return { status: "denied", message: again.message };
      }
      return { status: "unsupported" };
    }
    const next = await getStoredDownloadFolder();
    if (!next) return { status: "cancelled" };
    try {
      const fileHandle = await writeBlobToDir(next, blob, fileName);
      lastSavedFileName = fileName;
      lastSavedFileHandle = fileHandle;
      return {
        status: "saved",
        folderName: next.name || "chosen folder",
        fileName,
      };
    } catch {
      return {
        status: "denied",
        message: "Could not write the file to the chosen folder.",
      };
    }
  }
}

/**
 * Plot pictures live in IndexedDB (large local quota).
 * Plot metadata stays in localStorage so quotas aren't blown by photos.
 */

const DB_NAME = "landplot-web-pictures-v1";
const STORE = "byPlot";
const DB_VERSION = 1;

type PicRecord = { plotId: string; pictures: string[] };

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
        db.createObjectStore(STORE, { keyPath: "plotId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed."));
  });
}

export async function savePlotPictures(
  plotId: string,
  pictures: string[],
): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      if (!pictures.length) {
        store.delete(plotId);
      } else {
        const row: PicRecord = { plotId, pictures: [...pictures] };
        store.put(row);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Picture save failed."));
      tx.onabort = () => reject(tx.error ?? new Error("Picture save aborted."));
    });
  } finally {
    db.close();
  }
}

export async function loadPlotPictures(plotId: string): Promise<string[]> {
  const db = await openDb();
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(plotId);
      req.onsuccess = () => {
        const row = req.result as PicRecord | undefined;
        resolve(Array.isArray(row?.pictures) ? row.pictures : []);
      };
      req.onerror = () =>
        reject(req.error ?? new Error("Picture load failed."));
    });
  } finally {
    db.close();
  }
}

export async function deletePlotPictures(plotId: string): Promise<void> {
  await savePlotPictures(plotId, []);
}

/** Attach IndexedDB pictures onto plots loaded from localStorage. */
export async function hydratePlotPictures<
  T extends { id: string; pictures?: string[] },
>(plots: T[]): Promise<T[]> {
  if (!plots.length) return plots;
  try {
    const next = await Promise.all(
      plots.map(async (p) => {
        const fromDb = await loadPlotPictures(p.id);
        if (fromDb.length) return { ...p, pictures: fromDb };
        // Migrate any pictures still embedded in localStorage.
        if (p.pictures?.length) {
          try {
            await savePlotPictures(p.id, p.pictures);
          } catch {
            /* keep embedded until next save */
          }
          return p;
        }
        return { ...p, pictures: [] };
      }),
    );
    return next;
  } catch {
    return plots;
  }
}

/** Persist pictures for one plot; safe no-op when IndexedDB is missing. */
export async function persistPicturesSafe(
  plotId: string,
  pictures: string[],
): Promise<boolean> {
  try {
    await savePlotPictures(plotId, pictures);
    return true;
  } catch {
    return false;
  }
}

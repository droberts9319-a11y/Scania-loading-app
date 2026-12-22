import type { CalVersion, Roi, Session, Settings } from "./model.ts";

export type Meta = {
  settings: Settings;
  rois: Roi[];
  calibration: CalVersion;
  calibrationHistory: CalVersion[];
  activeSessionId: string | null;
};

const DB_NAME = "scania-load-assist";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("sessions")) db.createObjectStore("sessions", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPersisted(): Promise<{ meta: Meta | null; sessions: Session[] }> {
  const db = await openDb();
  const meta = await reqToPromise(db.transaction("kv").objectStore("kv").get("meta") as IDBRequest<Meta | undefined>);
  const sessions = await reqToPromise(
    db.transaction("sessions").objectStore("sessions").getAll() as IDBRequest<Session[]>,
  );
  db.close();
  return { meta: meta ?? null, sessions: sessions ?? [] };
}

export async function saveMeta(meta: Meta): Promise<void> {
  const db = await openDb();
  await reqToPromise(db.transaction("kv", "readwrite").objectStore("kv").put(meta, "meta"));
  db.close();
}

export async function saveSession(session: Session): Promise<void> {
  const db = await openDb();
  await reqToPromise(db.transaction("sessions", "readwrite").objectStore("sessions").put(session));
  db.close();
}

export async function deleteSessionRecord(id: string): Promise<void> {
  const db = await openDb();
  await reqToPromise(db.transaction("sessions", "readwrite").objectStore("sessions").delete(id));
  db.close();
}

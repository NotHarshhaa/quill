/**
 * Images pasted or dropped into a note. They are stored in IndexedDB, because
 * localStorage only holds a few megabytes, and notes refer to them with a
 * `quill-media://<id>` address.
 */

const DB_NAME = "quill_media_db";
const STORE_NAME = "images";
const DB_VERSION = 1;
const SCHEME = "quill-media://";

interface MediaRecord {
  id: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

/** An image inside a backup file. */
export interface BackupImage {
  id: string;
  name: string;
  /** `data:` address with the whole image. */
  data: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("This browser cannot store images"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open the image store"));
  });
}

async function readRecord(id: string): Promise<MediaRecord | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.transaction!.oncomplete = () => db.close();
  });
}

async function writeRecord(record: MediaRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// One address per image, so showing a picture twice does not load it twice.
const objectUrls = new Map<string, string>();

export function isStoredImage(src: string): boolean {
  return src.startsWith(SCHEME);
}

export const mediaRepository = {
  /** Store an image and return its `quill-media://` address. */
  async saveImage(file: Blob, name: string): Promise<string> {
    const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await writeRecord({
      id,
      name,
      type: file.type || "image/png",
      size: file.size,
      blob: file,
      createdAt: Date.now(),
    });
    objectUrls.set(id, URL.createObjectURL(file));
    return SCHEME + id;
  },

  /** An address the browser can show, or null when the image is not on this device. */
  async resolveMediaUrl(src: string): Promise<string | null> {
    if (!isStoredImage(src)) return src;
    const id = src.slice(SCHEME.length).trim();
    const known = objectUrls.get(id);
    if (known) return known;
    const record = await readRecord(id);
    if (!record) return null;
    const url = URL.createObjectURL(record.blob);
    objectUrls.set(id, url);
    return url;
  },

  /** The images that these note texts use, ready for a backup file. */
  async exportImages(contents: string[]): Promise<BackupImage[]> {
    const ids = new Set(
      contents.flatMap((text) => Array.from(text.matchAll(/quill-media:\/\/(\w+)/g), (m) => m[1]))
    );
    const images: BackupImage[] = [];
    for (const id of ids) {
      const record = await readRecord(id);
      if (record) images.push({ id, name: record.name, data: await toDataUrl(record.blob) });
    }
    return images;
  },

  async importImages(images: BackupImage[]): Promise<void> {
    for (const image of images) {
      const blob = await (await fetch(image.data)).blob();
      await writeRecord({
        id: image.id,
        name: image.name,
        type: blob.type,
        size: blob.size,
        blob,
        createdAt: Date.now(),
      });
    }
  },
};

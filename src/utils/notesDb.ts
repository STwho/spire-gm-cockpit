import { PrepNoteFile } from '../types/spire';

const DB_NAME = 'spire_gm_prep_notes_db';
const DB_VERSION = 1;
const STORE_NAME = 'notes';

function openNotesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function getAllPrepNotes(): Promise<PrepNoteFile[]> {
  const db = await openNotesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result as PrepNoteFile[]) || [];
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      resolve(list);
    };
    req.onerror = () => reject(req.error || new Error('Failed to read notes'));
  });
}

export async function savePrepNote(note: PrepNoteFile): Promise<void> {
  const db = await openNotesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save note'));
  });
}

export async function deletePrepNote(id: string): Promise<void> {
  const db = await openNotesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete note'));
  });
}

export function estimateNoteTokens(kind: 'text' | 'pdf', content: string, sizeBytes: number): number {
  if (kind === 'pdf') {
    // Rough heuristic for PDF document processing in Gemini (~258 tokens per page / ~1 token per 200 bytes)
    return Math.max(500, Math.round(sizeBytes / 180));
  }
  // Rough mixed CJK/English token estimation (~1 char CJK ~ 1-1.5 tokens, ~4 chars EN ~ 1 token)
  const cjkMatches = content.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
  const nonCjk = Math.max(0, content.length - cjkMatches);
  return Math.max(1, Math.round(cjkMatches * 1.25 + nonCjk / 3.8));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

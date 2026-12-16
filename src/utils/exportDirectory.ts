const IDB_NAME = 'resume_agent_fs_v1';
const IDB_STORE = 'handles';
const EXPORT_DIR_KEY = 'export_directory_handle';

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
};

let cachedDirHandle: FileSystemDirectoryHandle | null = null;

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveExportDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  cachedDirHandle = handle;
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(handle, EXPORT_DIR_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore persistence failures
  }
}

export async function getSavedExportDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  if (cachedDirHandle) return cachedDirHandle;
  try {
    const db = await openHandleDb();
    const handle = await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(EXPORT_DIR_KEY);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    cachedDirHandle = handle;
    return handle;
  } catch {
    return null;
  }
}

export async function clearExportDirectoryHandle(): Promise<void> {
  cachedDirHandle = null;
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(EXPORT_DIR_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export type PickDirectoryResult =
  | { status: 'ok'; handle: FileSystemDirectoryHandle; name: string }
  | { status: 'cancelled' }
  | { status: 'unsupported'; reason: string };

export async function pickExportDirectory(): Promise<PickDirectoryResult> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
  if (typeof picker !== 'function') {
    return {
      status: 'unsupported',
      reason: '当前浏览器不支持直接授权本地文件夹，可手动填写路径标识。',
    };
  }
  try {
    const handle = await picker({ id: 'resume-agent-export', mode: 'readwrite' });
    await saveExportDirectoryHandle(handle);
    return { status: 'ok', handle, name: handle.name };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'cancelled' };
    }
    return {
      status: 'unsupported',
      reason: '当前运行环境（如内嵌预览窗口）受限，无法直接弹出系统目录选择器，已保留手动输入路径。',
    };
  }
}

export async function tryWriteFileToSavedDirectory(
  filename: string,
  content: string
): Promise<boolean> {
  try {
    const handle = await getSavedExportDirectoryHandle();
    if (!handle) return false;

    const permissionHandle = handle as FileSystemDirectoryHandle & {
      queryPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
      requestPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
    };

    if (permissionHandle.queryPermission) {
      let state = await permissionHandle.queryPermission({ mode: 'readwrite' });
      if (state !== 'granted' && permissionHandle.requestPermission) {
        state = await permissionHandle.requestPermission({ mode: 'readwrite' });
      }
      if (state !== 'granted') return false;
    }

    const fileHandle = await handle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

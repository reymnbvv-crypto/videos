/** 僅在勾選續算時保留已壓縮的視訊。音訊從本次的混音重建，不跨段拼接。 */
const DATABASE = 'codereel-export-v1';

function storageError(cause) {
  const message = cause?.name === 'QuotaExceededError'
    ? '瀏覽器儲存空間不足。請清理舊的續算資料，或關閉續算後再匯出。'
    : '無法使用瀏覽器的續算儲存空間。可關閉續算後再匯出。';
  return new Error(message, { cause });
}

async function withDatabase(run) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('jobs', { keyPath: 'key' });
      open.result.createObjectStore('segments');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  }).catch(cause => { throw storageError(cause); });
  db.onversionchange = () => db.close();
  try { return await run(db); }
  finally { db.close(); }
}

// 等到交易提交才報告進度，寫入空間不足時索引和片段會一起回復。
function transaction(db, write, use) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['jobs', 'segments'], write ? 'readwrite' : 'readonly');
    tx.onabort = () => reject(storageError(tx.error));
    const fail = cause => {
      reject(cause);
      tx.abort();
    };
    try {
      const request = use(tx.objectStore('jobs'), tx.objectStore('segments'), fail);
      tx.oncomplete = () => resolve(request?.result);
    } catch (cause) { fail(storageError(cause)); }
  });
}

function exclusive(key, run) {
  if (!key || typeof key !== 'string') throw new Error('缺少匯出續算識別碼。');
  if (!navigator.locks) return withDatabase(run);
  return navigator.locks.request('codereel-export:' + key, { ifAvailable: true }, lock => {
    if (!lock) throw new Error('另一個分頁正在使用同一份續算資料。');
    return withDatabase(run);
  });
}

export async function getExportCheckpoint(key) {
  return (await withDatabase(db => transaction(db, false, jobs => jobs.get(key)))) ?? null;
}

export async function listExportCheckpoints(prefix = '') {
  const jobs = await withDatabase(db => transaction(db, false, store => store.getAll()));
  return jobs.filter(job => job.key.startsWith(prefix)).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function clearExportCheckpoint(key) {
  return exclusive(key, db => transaction(db, true, (jobs, segments) => {
    jobs.delete(key);
    segments.delete(IDBKeyRange.bound([key, 0], [key, Number.MAX_SAFE_INTEGER]));
  }));
}

export async function withExportCheckpoint(key, totalFrames, run, mix) {
  return exclusive(key, async db => {
    let job = await transaction(db, false, jobs => jobs.get(key));
    if (job && (job.totalFrames !== totalFrames || !Number.isSafeInteger(job.frames)
        || job.frames < 1 || job.frames > totalFrames)) {
      throw new Error('續算資料的格數不符，請清除這份暫存後再試。');
    }
    return run({
      frames: job?.frames ?? 0,
      read: start => transaction(db, false, (_, segments) => segments.get([key, start])),
      async append(packets) {
        const start = job?.frames ?? 0;
        const frames = start + packets.length;
        const bytes = packets.reduce((n, p) => n + p.data.byteLength, job?.bytes ?? 0);
        const next = { key, frames, totalFrames, updatedAt: Date.now(), bytes, mix };
        await transaction(db, true, (jobs, segments, fail) => {
          const check = jobs.get(key);
          check.onsuccess = () => {
            // 未提供 Web Locks 的瀏覽器仍在同一筆讀寫交易內核對進度。
            if (check.result?.frames !== job?.frames || check.result?.updatedAt !== job?.updatedAt) {
              fail(new Error('其他分頁已更動這份續算資料。請重新開啟匯出面板。'));
              return;
            }
            try {
              segments.add(packets, [key, start]);
              jobs.put(next);
            } catch (cause) { fail(storageError(cause)); }
          };
        });
        job = next;
      },
    });
  });
}

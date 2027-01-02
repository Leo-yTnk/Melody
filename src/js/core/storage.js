'use strict';
class StorageManager {
  useMemory() {
    this.memory = new Map(['tracks', 'audio', 'state', 'events'].map(name => [name, new Map()]));
  }
  async open() {
    // Safari previews can launch standalone HTML at an opaque data: URL.
    if (location.protocol === 'data:' || self.origin === 'null' && location.protocol !== 'file:') {
      this.useMemory();
      return;
    }
    try {
      this.db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('lyria.local.v1', 1);
        request.onupgradeneeded = () => {
          for (const name of ['tracks', 'audio', 'state', 'events']) request.result.createObjectStore(name);
        };
        let abandoned = false;
        const fail = error => {
          clearTimeout(timeout);
          abandoned = true;
          reject(error);
        };
        const unavailable = message => new DOMException(message, 'InvalidStateError');
        const timeout = setTimeout(() => fail(unavailable('Armazenamento não respondeu.')), 4500);
        request.onsuccess = () => {
          clearTimeout(timeout);
          if (abandoned) request.result.close();
          else resolve(request.result);
        };
        request.onerror = () => fail(request.error);
        request.onblocked = () => fail(unavailable('Outra aba está usando a biblioteca.'));
      });
    } catch (error) {
      const unavailable = ['SecurityError', 'NotAllowedError', 'InvalidStateError', 'UnknownError', 'NotSupportedError', 'ReferenceError'].includes(error.name);
      if (!unavailable) throw error;
      this.useMemory();
    }
  }
  get temporary() {
    return !!this.memory;
  }
  async read(name, key) {
    const [value] = await this.readMany([[name, key]]);
    return value;
  }
  async readMany(entries) {
    if (this.temporary) {
      return structuredClone(entries.map(([name, key]) => {
        const store = this.memory.get(name);
        return key === undefined ? [...store.values()] : store.get(key);
      }));
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([...new Set(entries.map(([name]) => name))], 'readonly');
      tx.onabort = () => reject(tx.error || Error('Leitura interrompida'));
      const requests = entries.map(([name, key]) => {
        const store = tx.objectStore(name);
        return key === undefined ? store.getAll() : store.get(key);
      });
      tx.oncomplete = () => resolve(requests.map(request => request.result));
    });
  }
  async write(ops) {
    if (!ops.length) return;
    if (this.temporary) {
      const changes = structuredClone(ops);
      for (const [name, key, value] of changes) {
        const store = this.memory.get(name);
        if (value === undefined) store.delete(key);
        else store.set(key, value);
      }
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([...new Set(ops.map(([name]) => name))], 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('Gravação interrompida'));
      try {
        for (const [name, key, value] of ops) {
          const store = tx.objectStore(name);
          if (value === undefined) store.delete(key);
          else store.put(value, key);
        }
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }
  async patchTracks(changes) {
    if (!changes.length) return;
    if (this.temporary) {
      const store = this.memory.get('tracks');
      for (const [id, fields] of structuredClone(changes)) {
        if (store.has(id)) store.set(id, {...store.get(id), ...fields});
      }
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('Gravação interrompida'));
      for (const [id, fields] of changes) {
        const read = store.get(id);
        read.onsuccess = () => {
          if (read.result) store.put({...read.result, ...fields}, id);
        };
      }
    });
  }
  save(k, v) {
    return this.write([['state', k, v]]);
  }
}
const db = new StorageManager(),
  defaults = {
    theme: 'Automática',
    density: 'Normal',
    size: 16,
    blur: 4,
    accent: '#a33a35',
    start: 'home',
    continuous: true,
    resume: true,
    mode: 'Clássico',
    rate: 1,
    volume: 1,
    shortcuts: ['library', 'studio', 'universe'],
    layer: [true, true, true],
    lysize: 26,
    align: 'left',
    dedup: true,
    masterEnabled: false, masterMode: "balanced", masterAmount: 70, eqHeadroom: true
  };


// PDF.js uses this collection method both in the viewer and in the worker.
// Only the reading frame and its worker load this fallback.
for (const collection of [Map, WeakMap]) {
  if (typeof collection.prototype.getOrInsertComputed === 'function') continue;
  Object.defineProperty(collection.prototype, 'getOrInsertComputed', {
    configurable: true, writable: true,
    value: function getOrInsertComputed(key, make) {
      if (typeof make !== 'function') throw new TypeError('Expected a callback');
      if (this.has(key)) return this.get(key);
      const value = make(key);
      this.set(key, value);
      return value;
    }
  });
}

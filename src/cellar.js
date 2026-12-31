// ---- Keeps finished sounds in the browser (IndexedDB) for the next visit. Where that isn't possible, the band works them out again. ----
// The mark of the sounds kept: dsp.js as it was. A test says when it has to change, and then the old ones are thrown away.
export const SOUNDS = '17bavun';
export function openCellar(name) {
  const cellar = { state: 'opening', stock: null, keep() {} }, none = why => { if (cellar.state !== 'none') log('info', 'sounds not kept', String(why?.message ?? why)); cellar.state = 'none'; cellar.keep = () => {}; };
  try {
    const ask = indexedDB.open(name, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore('sounds');
    ask.onerror = event => { event.preventDefault(); none(ask.error); }; ask.onblocked = () => none('blocked');
    ask.onsuccess = () => {
      try {
        const db = ask.result, shelf = db.transaction('sounds', 'readwrite'), store = shelf.objectStore('sounds'), names = store.getAllKeys(), all = store.getAll(); let stock = null;
        db.onversionchange = () => { db.close(); none('changed elsewhere'); };
        all.onsuccess = () => {
          stock = new Map(names.result.map((key, i) => [key, all.result[i]]));
          if (stock.get('mark') !== SOUNDS) { store.clear(); store.put(SOUNDS, 'mark'); stock = new Map(); } stock.delete('mark');
        };
        shelf.oncomplete = () => { cellar.stock = stock; cellar.state = 'open'; cellar.keep = (key, data) => { try { const t = db.transaction('sounds', 'readwrite'); t.objectStore('sounds').put(data, key); t.onabort = () => none(t.error); } catch (e) { none(e); } }; };
        shelf.onabort = () => none(shelf.error);
      } catch (e) { none(e); }
    };
  } catch (e) { none(e); }
  return cellar;
}

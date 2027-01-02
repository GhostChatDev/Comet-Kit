// Undo and Redo for the one hero, kept on the device so every hero page shares them.
const KEY = "comet.past", KEEP = 30;

/** `good(hero)`: can this page show it? An entry that it can not is passed over. */
export function createHistory(store, good = (hero) => Boolean(hero)) {
  const read = () => {
    try {
      const kept = JSON.parse(store.getItem(KEY));
      if (Array.isArray(kept?.past) && Array.isArray(kept.next)) return kept;
    } catch { /* unreadable: start empty */ }
    return { past: [], next: [] };
  };
  let memory = read(), keeps = true; // memory still works where the device keeps nothing
  // Another tab may have made heroes since: its steps count too.
  const fresh = () => { if (keeps) memory = read(); return memory; };
  const write = () => { try { store.setItem(KEY, JSON.stringify(memory)); keeps = true; } catch { keeps = false; /* full or blocked */ } };
  const step = (from, to, now) => {
    fresh();
    while (memory[from].length && !good(memory[from].at(-1))) memory[from].pop();
    if (!memory[from].length) { write(); return null; }
    const hero = memory[from].pop();
    memory[to].push(now);
    write();
    return hero;
  };
  return {
    push(hero) {
      memory = { past: [...fresh().past, hero].slice(-KEEP), next: [] };
      write();
    },
    undo: (now) => step("past", "next", now),
    redo: (now) => step("next", "past", now),
    can: () => { const { past, next } = fresh(); return { undo: past.some(good), redo: next.some(good) }; },
  };
}

// Undo and Redo for the one hero, kept on the device so every hero page shares them.
const KEY = "comet.past", KEEP = 30;

export function createHistory(store) {
  const read = () => {
    try {
      const kept = JSON.parse(store.getItem(KEY));
      if (Array.isArray(kept?.past) && Array.isArray(kept.next)) return kept;
    } catch { /* unreadable: start empty */ }
    return { past: [], next: [] };
  };
  let memory = read(); // still works where the device keeps nothing
  const write = () => { try { store.setItem(KEY, JSON.stringify(memory)); } catch { /* full or blocked */ } };
  const step = (from, to, now) => {
    if (!memory[from].length) return null;
    const hero = memory[from].pop();
    memory[to].push(now);
    write();
    return hero;
  };
  return {
    push(hero) {
      memory = { past: [...memory.past, hero].slice(-KEEP), next: [] };
      write();
    },
    undo: (now) => step("past", "next", now),
    redo: (now) => step("next", "past", now),
    can: () => ({ undo: memory.past.length > 0, redo: memory.next.length > 0 }),
  };
}

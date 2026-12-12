import { createStore, keys, promisifyRequest } from "idb-keyval";

export const personalStore = createStore("foco-device", "personal");
export const deviceKey = (user: string | null, key: string) => JSON.stringify([user, key]);
const guestKey = (key: IDBValidKey) => typeof key === "string" && key.startsWith("[null,");

export async function hasGuestPersonal() {
  try {
    return (await keys(personalStore)).some(guestKey);
  } catch {
    return false;
  }
}

type Entry = { id: string };
type Practice = {
  active: Entry | null;
  history: Entry[];
  favorites: string[];
  reasons: Record<string, string>;
};
function unique(a: Entry[], b: Entry[]) {
  const ids = new Set(a.map((item) => item.id));
  return a.concat(b.filter((item) => !ids.has(item.id)));
}

function combine(key: string, current: unknown, visitor: unknown) {
  if (current == null) return visitor;
  if (key === "materials" || key === "exams") return unique(current as Entry[], visitor as Entry[]);
  if (key === "threads") return { ...(visitor as object), ...(current as object) };
  if (key === "practice") {
    const a = current as Practice,
      b = visitor as Practice;
    if (a.active && b.active && a.active.id !== b.active.id)
      throw Error("Há um simulado em cada perfil. Finalize o da sua conta antes de mesclar.");
    return {
      active: a.active ?? b.active,
      history: unique(a.history, b.history),
      favorites: [...new Set([...a.favorites, ...b.favorites])],
      reasons: { ...b.reasons, ...a.reasons },
    };
  }
  return current;
}

// Ler e mover tudo na mesma transação. Em conflito, nenhuma chave é removida.
export async function moveGuestPersonal(userId: string) {
  const changes = await personalStore("readwrite", async (store) => {
    const guests = (await promisifyRequest(store.getAllKeys())).filter(guestKey) as string[];
    const entries = await Promise.all(
      guests.map(async (source) => {
        const key = JSON.parse(source)[1] as string;
        const target = deviceKey(userId, key);
        const [current, visitor] = await Promise.all([
          promisifyRequest(store.get(target)),
          promisifyRequest(store.get(source)),
        ]);
        return { source, target, value: combine(key, current, visitor) };
      }),
    );
    if (entries.length) {
      const done = promisifyRequest(store.transaction);
      for (const entry of entries) {
        store.put(entry.value, entry.target);
        store.delete(entry.source);
      }
      await done;
    }
    return entries;
  });
  for (const { source, target, value } of changes) {
    window.dispatchEvent(new CustomEvent("foco-device-update", { detail: { id: target, value } }));
    window.dispatchEvent(
      new CustomEvent("foco-device-update", { detail: { id: source, value: undefined } }),
    );
  }
  return changes.length;
}

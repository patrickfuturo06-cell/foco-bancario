"use client";

import { useCallback, useState, useSyncExternalStore, type SetStateAction } from "react";
import { get, set, update } from "idb-keyval";
import { useApp } from "@/components/AppProvider";

import { personalStore as store, deviceKey } from "./device-store";
type Cell = { revision: number; value: unknown; loaded: boolean; listeners: Set<() => void> };
const cells = new Map<string, Cell>();
const empty = () => undefined;
let channel: BroadcastChannel | undefined;
function getChannel() {
  if (!channel && typeof window !== "undefined" && typeof BroadcastChannel === "function") {
    channel = new BroadcastChannel("foco-personal");
    channel.onmessage = async ({ data: id }) => {
      const cell = cells.get(id);
      if (!cell) return;
      const rev = cell.revision;
      try {
        const value = await get(id, store);
        if (cell.revision === rev) {
          cell.value = value;
          cell.loaded = true;
          cell.listeners.forEach((fn) => fn());
        }
      } catch {
        warn();
      }
    };
  }
  return channel;
}

function warn() {
  window.dispatchEvent(new Event("foco-storage-error"));
}

function subscribe(id: string, notify: () => void) {
  let cell = cells.get(id);
  if (!cell) {
    const next: Cell = { revision: 0, value: undefined, loaded: false, listeners: new Set() };
    cells.set(id, next);
    cell = next;
    Promise.resolve()
      .then(() => get(id, store))
      .then((value) => {
        next.value = value;
        next.loaded = true;
        next.listeners.forEach((fn) => fn());
      })
      .catch(() => {
        warn();
      });
  }
  function refresh(e: Event) {
    const detail = (e as CustomEvent).detail;
    if (detail.id !== id || !cell) return;
    cell.value = detail.value;
    cell.loaded = true;
    notify();
  }
  getChannel();
  window.addEventListener("foco-device-update", refresh);
  cell.listeners.add(notify);
  return () => {
    window.removeEventListener("foco-device-update", refresh);
    cell.listeners.delete(notify);
    if (!cell.listeners.size) cells.delete(id);
  };
}

// A troca de conta muda a chave antes da leitura. Nunca gravar o valor inicial
// enquanto o IndexedDB ainda estiver carregando o conteúdo existente.
export type DeviceSetter<T> = (action: SetStateAction<T>, durable?: boolean) => Promise<boolean>;
export function useDeviceState<T>(key: string, initial: T): [T, DeviceSetter<T>, boolean] {
  const { user, ready, scopeSignal } = useApp();
  const id = deviceKey(user?.id ?? null, key);
  const [fallback] = useState(() => initial);
  const listen = useCallback((fn: () => void) => (ready ? subscribe(id, fn) : () => {}), [id, ready]);
  const snapshot = useCallback(() => {
    const cell = cells.get(id);
    return ready && cell?.loaded ? (cell.value === undefined ? fallback : (cell.value as T)) : undefined;
  }, [id, ready, fallback]);
  const value = useSyncExternalStore(listen, snapshot, empty);
  const write = useCallback<DeviceSetter<T>>(
    async (action, durable = false) => {
      const cell = cells.get(id);
      if (!ready || !cell?.loaded || scopeSignal?.aborted) return false;
      const apply = (value: unknown): T =>
        typeof action === "function"
          ? (action as (prev: T) => T)(value === undefined ? fallback : (value as T))
          : action;
      const publish = (value: T) => {
        cell.value = value;
        cell.listeners.forEach((fn) => fn());
      };
      const revision = ++cell.revision;
      const before = cell.value;
      const optimistic = durable ? before : apply(before);
      if (!durable) publish(optimistic as T);
      try {
        let saved!: T;
        // A leitura e a gravação usam a mesma transação do IndexedDB entre abas.
        if (typeof action !== "function") {
          saved = action;
          await set(id, saved, store);
        } else
          await update<T>(
            id,
            (current) => {
              saved = apply(current);
              return saved;
            },
            store,
          );
        if (cell.revision === revision) publish(saved);
        getChannel()?.postMessage(id);
        return !scopeSignal?.aborted;
      } catch {
        warn();
        return false;
      }
    },
    [id, ready, fallback, scopeSignal],
  );
  return [value === undefined ? fallback : value, write, value !== undefined];
}

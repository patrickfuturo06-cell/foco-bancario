import { describe, expect, it } from "vitest";
import { get, set, clear } from "idb-keyval";
import { personalStore, hasGuestPersonal, moveGuestPersonal, deviceKey } from "@/storage/device-store";

describe("Dados pessoais no aparelho", () => {
  it("une coleções, preserva escolhas da conta e retira registros do convidado", async () => {
    await clear(personalStore);
    const guest = deviceKey(null, "practice"),
      user = deviceKey("abc", "practice");
    const data = { history: [], reasons: {}, active: null };
    await set(guest, { ...data, favorites: ["q1"], active: { id: "trial" } }, personalStore);
    await set(user, { ...data, favorites: ["q2"] }, personalStore);
    await set(deviceKey(null, "materials"), [{ id: "pdf" }], personalStore);
    await set(deviceKey("abc", "materials"), [{ id: "aula" }], personalStore);
    expect(await hasGuestPersonal()).toBe(true);
    await moveGuestPersonal("abc");
    expect(await hasGuestPersonal()).toBe(false);
    expect(await get(guest, personalStore)).toBeUndefined();
    expect(await get(user, personalStore)).toMatchObject({
      active: { id: "trial" },
      favorites: ["q2", "q1"],
    });
    expect(await get(deviceKey("abc", "materials"), personalStore)).toHaveLength(2);
  });
  it("preserva os dois simulados se houver duas provas abertas", async () => {
    await clear(personalStore);
    await set(deviceKey("abc", "practice"), { active: { id: "trial" } }, personalStore);
    const guest = deviceKey(null, "practice");
    await set(guest, { active: { id: "other" } }, personalStore);
    await expect(moveGuestPersonal("abc")).rejects.toThrow(/simulado/i);
    expect(await get(guest, personalStore)).toMatchObject({ active: { id: "other" } });
    await clear(personalStore);
  });
});

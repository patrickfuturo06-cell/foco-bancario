"use client";

import { createContext, useEffect, useState, type ReactNode } from "react";
import { useDeviceState } from "@/storage/use-device-state";
import { getLocalDateKey } from "@/domain/study-engine";
import { reminderDue, type ExamPlan } from "@/domain/planner";
import { useApp } from "./AppProvider";

export const BoardContext = createContext("Cesgranrio");
export const defaultReminder = { time: "19:00", enabled: false, lastDay: "" };

export function DeviceTools({ children }: { children: ReactNode }) {
  const { settings, dailyStats, scopeSignal } = useApp();
  const [exam] = useDeviceState<ExamPlan | null>("exam", null);
  const [reminder, setReminder, loaded] = useDeviceState("reminder", defaultReminder);
  const [storageError, setStorageError] = useState(false);
  const [prompt, setPrompt] = useState(false);
  useEffect(() => {
    const onError = () => setStorageError(true);
    window.addEventListener("foco-storage-error", onError);
    return () => window.removeEventListener("foco-storage-error", onError);
  }, []);
  useEffect(() => {
    if (!loaded || !reminder.enabled || dailyStats.fullGoalMet) return;
    function check() {
      const now = new Date();
      if (scopeSignal.aborted || !reminderDue(reminder.time, reminder.lastDay, now)) return;
      setReminder({ ...reminder, lastDay: getLocalDateKey(now) });
      setPrompt(true);
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        const body = "Hora de retomar seus estudos.";
        try {
          new Notification("Foco Bancário", { body, tag: "foco-diario" });
        } catch {
          navigator.serviceWorker
            ?.getRegistration()
            .then((r) => r?.showNotification("Foco Bancário", { body, tag: "foco-diario" }))
            .catch(() => {});
        }
      }
    }
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [loaded, reminder, setReminder, scopeSignal, dailyStats.fullGoalMet]);
  const board =
    exam?.trackId === settings.activeTrackId
      ? exam.board || "Meu edital"
      : settings.activeTrackId === "bancario-comercial"
        ? "Cesgranrio"
        : "Minha trilha";
  return (
    <BoardContext.Provider value={board}>
      {storageError && (
        <p role="alert" className="p-3 text-center bg-[var(--danger-soft)]">
          Falha no armazenamento do navegador. As alterações pessoais podem ser perdidas ao sair.
          Verifique o espaço disponível.{" "}
          <button className="underline" onClick={() => window.location.reload()}>
            Tentar novamente ao recarregar
          </button>
        </p>
      )}
      {prompt && (
        <div role="status" className="p-3 text-center bg-[var(--surface)]">
          Hora de estudar.{" "}
          <button className="underline" onClick={() => setPrompt(false)}>
            Dispensar
          </button>
        </div>
      )}
      {children}
    </BoardContext.Provider>
  );
}

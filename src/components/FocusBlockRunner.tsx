"use client";

import { Supplement } from "./VideoLessons";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button, Card, cn } from "@/components/ui/primitives";
import styles from "./FocusBlockRunner.module.css";
import { getBlockContent, getUniqueSessionAttempts } from "@/domain/study-engine";
import { optionOrder } from "@/domain/option-order";
import type {
  ExplainErrorResponse,
  Flashcard,
  Module,
  Question,
  QuestionAttempt,
  ReviewItem,
  ReviewRating,
  SessionStage,
  StudySession,
  TheoryCard,
} from "@/domain/types";

interface FocusBlockRunnerProps {
  session: StudySession;
  modules: Module[];
  attempts?: QuestionAttempt[];
  reviews?: ReviewItem[];
  subjectName: string;
  aiAvailable: boolean;
  remoteAiAllowed?: boolean;
  supabaseConfigured?: boolean;
  scopeEpoch?: number;
  scopeKey?: string;
  scopeSignal?: AbortSignal;
  isScopeActive?: (epoch: number) => boolean;
  getAccessToken?: () => Promise<string | null>;
  onSaveSession: (session: StudySession) => Promise<void>;
  onRecordAttempt: (attempt: QuestionAttempt) => Promise<void>;
  onRateReview: (
    seed: {
      itemType: ReviewItem["itemType"];
      itemId: string;
      subjectId: string;
      moduleId: string | null;
      frontOverride?: string | null;
      backOverride?: string | null;
    },
    rating: ReviewRating
  ) => Promise<void>;
  onFlushSeconds: (startIso: string, endIso: string, seconds: number) => Promise<void>;
  onExit: () => void;
  onStartQuickReview?: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;
const AUTO_PAUSE_HIDDEN_MS = 30_000;

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function FocusBlockRunner(props: FocusBlockRunnerProps) {
  const instanceKey =
    props.scopeKey !== undefined
      ? `${props.scopeKey}:${props.session.id}`
      : props.scopeEpoch !== undefined
        ? `epoch:${props.scopeEpoch}:${props.session.id}`
        : props.session.id;
  return <FocusBlockRunnerInner key={instanceKey} {...props} />;
}

function FocusBlockRunnerInner({
  session,
  modules,
  attempts = [],
  reviews = [],
  subjectName,
  aiAvailable,
  remoteAiAllowed = true,
  supabaseConfigured = false,
  scopeEpoch,
  scopeSignal,
  isScopeActive,
  getAccessToken,
  onSaveSession,
  onRecordAttempt,
  onRateReview,
  onFlushSeconds,
  onExit,
  onStartQuickReview,
}: FocusBlockRunnerProps) {
  // Revalidar só na montagem evita remover o próprio cartão durante a avaliação.
  // Preservar o prefixo concluído mantém o índice do próximo item nos checkpoints.
  const [reviewIds] = useState(() => {
    const ids=session.itemSnapshot.flashcardIds;
    if(session.status!=="in_progress")return ids;
    const done=session.currentStage==="flashcards"?session.stageIndex:0;
    const now=Date.now();
    const blocked=new Set(reviews.filter(r=>r.deletedAt || Date.parse(r.dueAt)>now).map(r=>r.itemId));
    return ids.filter((id,i)=>i<done || !blocked.has(id));
  });
  // Resolve snapshot items cleanly into maps
  const { theoryCards, questions, flashcards } = useMemo(() => {
    const { subjectModules, reviewCards } = getBlockContent(
      session.trackId, session.subjectId, modules, reviews
    );
    const theoryMap = new Map<string, TheoryCard>();
    const questionMap = new Map<string, { question: Question; moduleId: string }>();
    const flashcardMap = new Map<
      string,
      { card: Flashcard; itemType: ReviewItem["itemType"]; moduleId: string | null }
    >();

    for (const mod of subjectModules) {
      for (const t of mod.theoryCards) theoryMap.set(t.id, t);
      for (const q of mod.questions) questionMap.set(q.id, { question: q, moduleId: mod.id });
      for (const f of mod.flashcards) {
        flashcardMap.set(f.id, { card: f, itemType: "flashcard", moduleId: mod.id });
      }
    }
    for (const rev of reviewCards) {
      if (rev.frontOverride && rev.backOverride && !flashcardMap.has(rev.itemId)) {
        flashcardMap.set(rev.itemId, {
          card: { id: rev.itemId, front: rev.frontOverride, back: rev.backOverride },
          itemType: rev.itemType,
          moduleId: rev.moduleId,
        });
      }
    }

    return {
      theoryCards: session.itemSnapshot.theoryCardIds
        .map((id) => theoryMap.get(id))
        .filter((x): x is TheoryCard => Boolean(x)),
      questions: session.itemSnapshot.questionIds
        .map((id) => questionMap.get(id))
        .filter((x): x is { question: Question; moduleId: string } => Boolean(x)),
      flashcards: reviewIds
        .map((id) => flashcardMap.get(id))
        .filter(
          (x): x is { card: Flashcard; itemType: ReviewItem["itemType"]; moduleId: string | null } =>
            Boolean(x)
        ),
    };
  }, [modules, reviews, reviewIds, session.itemSnapshot, session.subjectId, session.trackId]);
  const totalSteps = theoryCards.length + questions.length + flashcards.length;
  const hasBlockMaterial = totalSteps > 0;

  const [stage, setStage] = useState<SessionStage>(session.currentStage);
  const [stageIndex, setStageIndex] = useState<number>(session.stageIndex);
  const [activeSeconds, setActiveSeconds] = useState<number>(session.activeSeconds);
  const [paused, setPaused] = useState<boolean>(false);
  const [autoPausedNotice, setAutoPausedNotice] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(session.status === "completed");
  const [breakCountdown, setBreakCountdown] = useState<number | null>(null);

  // Question interaction and persistence states
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [localAttempts, setLocalAttempts] = useState<QuestionAttempt[]>([]);
  const [savingAttempt, setSavingAttempt] = useState<boolean>(false);
  const [advancing, setAdvancing] = useState<boolean>(false);
  const [finishing, setFinishing] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [aiExplainLoading, setAiExplainLoading] = useState<boolean>(false);
  const [aiExplanation, setAiExplanation] = useState<ExplainErrorResponse | null>(null);
  const [aiExplainError, setAiExplainError] = useState<string | null>(null);
  const savingAttemptRef = useRef<boolean>(false);
  const advancingRef = useRef<boolean>(false);
  const finishingRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(session.status === "completed");
  const completedAtRef = useRef<string | null>(session.completedAt);
  const checkpointQueueRef = useRef<Promise<void>>(Promise.resolve());
  const mountedRef = useRef<boolean>(true);
  const explainControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      explainControllerRef.current?.abort();
    };
  }, []);

  const sessionAttemptsByQuestion = useMemo(() => {
    const unique = getUniqueSessionAttempts(
      [...attempts, ...localAttempts],
      session.id,
      session.itemSnapshot.questionIds
    );
    return new Map(unique.map((attempt) => [attempt.questionId, attempt]));
  }, [attempts, localAttempts, session.id, session.itemSnapshot.questionIds]);

  // Flashcard state
  const [cardFlipped, setCardFlipped] = useState<boolean>(false);

  // Refs for stable callbacks, exact last active tick, and anti-inflation visibility pause
  const unflushedSecondsRef = useRef<number>(0);
  const sliceStartIsoRef = useRef<string>(new Date().toISOString());
  const lastActiveIsoRef = useRef<string>(new Date().toISOString());
  const hiddenSinceRef = useRef<number | null>(null);
  const activeSecondsRef = useRef<number>(session.activeSeconds);
  const stageRef = useRef<SessionStage>(session.currentStage);
  const stageIndexRef = useRef<number>(session.stageIndex);
  const sessionRef = useRef<StudySession>(session);
  const onFlushRef = useRef(onFlushSeconds);
  const onSaveRef = useRef(onSaveSession);

  useEffect(() => {
    activeSecondsRef.current = activeSeconds;
  }, [activeSeconds]);

  useEffect(() => {
    stageRef.current = stage;
    stageIndexRef.current = stageIndex;
  }, [stage, stageIndex]);

  useEffect(() => {
    if (session.status === "completed") {
      completedRef.current = true;
      completedAtRef.current = session.completedAt ?? completedAtRef.current;
      sessionRef.current = session;
    } else if (!completedRef.current) {
      sessionRef.current = session;
    }
  }, [session]);

  useEffect(() => {
    onFlushRef.current = onFlushSeconds;
    onSaveRef.current = onSaveSession;
  }, [onFlushSeconds, onSaveSession]);

  const flushPendingTime = useCallback(async (explicitEndIso?: string) => {
    const delta = unflushedSecondsRef.current;
    if (delta <= 0) return;
    const startIso = sliceStartIsoRef.current;
    const endIso = explicitEndIso ?? lastActiveIsoRef.current;
    unflushedSecondsRef.current = 0;
    sliceStartIsoRef.current = new Date().toISOString();
    await onFlushRef.current(startIso, endIso, delta);
  }, []);

  const persistCheckpoint = useCallback((overrides?: Partial<StudySession>) => {
    const run = checkpointQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const nowIso = new Date().toISOString();
        const isCompleted = completedRef.current || overrides?.status === "completed";
        if (isCompleted) {
          completedRef.current = true;
          completedAtRef.current =
            overrides?.completedAt ??
            completedAtRef.current ??
            sessionRef.current.completedAt ??
            nowIso;
        }
        const nextSession: StudySession = {
          ...sessionRef.current,
          itemSnapshot:{...sessionRef.current.itemSnapshot,flashcardIds:reviewIds},
          activeSeconds: activeSecondsRef.current,
          currentStage: stageRef.current,
          stageIndex: stageIndexRef.current,
          updatedAt: nowIso,
          ...overrides,
          ...(isCompleted
            ? {
                status: "completed" as const,
                completedAt: completedAtRef.current,
              }
            : {}),
        };
        sessionRef.current = nextSession;
        await onSaveRef.current(nextSession);
      });
    checkpointQueueRef.current = run.catch(() => undefined);
    return run;
  }, [reviewIds]);

  const flushAndPersistSequentially = useCallback(
    async (explicitEndIso?: string) => {
      await flushPendingTime(explicitEndIso);
      await persistCheckpoint();
    },
    [flushPendingTime, persistCheckpoint]
  );

  // Main 1-second timer (only ticks while visible, unpaused, and not completed)
  useEffect(() => {
    if (paused || completed || !hasBlockMaterial) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const tickIso = new Date().toISOString();
      if (unflushedSecondsRef.current === 0) {
        sliceStartIsoRef.current = new Date(Date.now() - 1000).toISOString();
      }
      lastActiveIsoRef.current = tickIso;
      setActiveSeconds((prev) => prev + 1);
      unflushedSecondsRef.current += 1;
      if (unflushedSecondsRef.current >= 15) {
        void flushAndPersistSequentially(tickIso).catch(() => undefined);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [completed, flushAndPersistSequentially, hasBlockMaterial, paused]);

  // Immediate flush on hide + auto-pause if tab stays hidden > 30s (Review Focus #2 + Important #4)
  useEffect(() => {
    if (completed || !hasBlockMaterial) return;
    let hiddenPauseTimer: ReturnType<typeof setTimeout> | null = null;

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenSinceRef.current = Date.now();
        // Flush seconds already accumulated BEFORE tab became hidden, anchored to lastActiveIso
        void flushAndPersistSequentially(lastActiveIsoRef.current).catch(() => undefined);
        hiddenPauseTimer = setTimeout(() => {
          setPaused(true);
          setAutoPausedNotice(true);
          void persistCheckpoint().catch(() => undefined);
        }, AUTO_PAUSE_HIDDEN_MS);
      } else {
        if (hiddenPauseTimer) {
          clearTimeout(hiddenPauseTimer);
          hiddenPauseTimer = null;
        }
        if (hiddenSinceRef.current !== null) {
          const hiddenElapsed = Date.now() - hiddenSinceRef.current;
          hiddenSinceRef.current = null;
          if (hiddenElapsed > AUTO_PAUSE_HIDDEN_MS) {
            setPaused(true);
            setAutoPausedNotice(true);
            void persistCheckpoint().catch(() => undefined);
          } else {
            const nowIso = new Date().toISOString();
            sliceStartIsoRef.current = nowIso;
            lastActiveIsoRef.current = nowIso;
          }
        }
      }
    };

    const handlePageHide = () => {
      void flushAndPersistSequentially(lastActiveIsoRef.current).catch(() => undefined);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      if (hiddenPauseTimer) clearTimeout(hiddenPauseTimer);
      void flushPendingTime(lastActiveIsoRef.current).catch(() => undefined);
    };
  }, [completed, flushAndPersistSequentially, flushPendingTime, hasBlockMaterial, persistCheckpoint]);

  // 5-minute break countdown after completion
  useEffect(() => {
    if (breakCountdown === null || breakCountdown <= 0) return;
    const id = window.setInterval(() => {
      setBreakCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [breakCountdown]);

  const targetSeconds = session.targetMinutes * 60;
  const remainingSeconds = Math.max(0, targetSeconds - activeSeconds);
  const overtimeReached = activeSeconds >= targetSeconds;

  const stages = [
    { id: "theory", name: "Teoria", count: theoryCards.length },
    { id: "questions", name: "Questão", count: questions.length },
    { id: "flashcards", name: "Revisão", count: flashcards.length },
  ].filter(s => s.count > 0);
  const stageNumber = stages.findIndex(s => s.id === stage);
  const current = stages[stageNumber];
  const completedSteps = stages.slice(0, stageNumber).reduce((sum, s) => sum + s.count, stageIndex);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: "nearest" });
  }, [stage, stageIndex, completed]);

  const finishBlock = async () => {
    if (finishingRef.current || completedRef.current || savingAttemptRef.current) return;
    finishingRef.current = true;
    setFinishing(true);
    setActionError(null);
    const nowIso = new Date().toISOString();
    completedRef.current = true;
    completedAtRef.current = nowIso;
    try {
      await flushPendingTime();
      await persistCheckpoint({
        status: "completed",
        completedAt: nowIso,
      });
      setCompleted(true);
    } catch {
      completedRef.current = false;
      completedAtRef.current = null;
      sessionRef.current = {
        ...sessionRef.current,
        status: "in_progress",
        completedAt: null,
      };
      setActionError("Não foi possível concluir o bloco agora. Tente novamente.");
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  const handleSafeExit = async () => {
    try {
      await flushPendingTime();
      await persistCheckpoint();
    } catch {
      // Allow exiting safely even if a transient storage write fails
    }
    onExit();
  };

  const handleTogglePause = async () => {
    if (paused) {
      setPaused(false);
      setAutoPausedNotice(false);
      sliceStartIsoRef.current = new Date().toISOString();
    } else {
      setPaused(true);
      try {
        await flushPendingTime();
        await persistCheckpoint();
      } catch {
        setActionError("Cronômetro pausado, mas houve falha ao salvar o checkpoint local.");
      }
    }
  };

  const handleNextTheory = async () => {
    if (finishingRef.current || savingAttemptRef.current) return;
    setActionError(null);
    if (stageIndex + 1 < theoryCards.length) {
      const nextIdx = stageIndex + 1;
      stageRef.current = "theory";
      stageIndexRef.current = nextIdx;
      setStageIndex(nextIdx);
      try {
        await persistCheckpoint({ currentStage: "theory", stageIndex: nextIdx });
      } catch {
        setActionError("Não foi possível salvar o progresso da leitura.");
      }
    } else if (questions.length > 0) {
      stageRef.current = "questions";
      stageIndexRef.current = 0;
      setStage("questions");
      setStageIndex(0);
      try {
        await persistCheckpoint({ currentStage: "questions", stageIndex: 0 });
      } catch {
        setActionError("Não foi possível salvar a transição para questões.");
      }
    } else if (flashcards.length > 0) {
      stageRef.current = "flashcards";
      stageIndexRef.current = 0;
      setStage("flashcards");
      setStageIndex(0);
      try {
        await persistCheckpoint({ currentStage: "flashcards", stageIndex: 0 });
      } catch {
        setActionError("Não foi possível salvar a transição para revisão.");
      }
    } else {
      await finishBlock();
    }
  };

  const currentQuestionEntry = stage === "questions" ? questions[stageIndex] : undefined;
  const displayOrder = currentQuestionEntry ? optionOrder(session.id, currentQuestionEntry.question.id) : [];
  const currentAttempt = currentQuestionEntry
    ? sessionAttemptsByQuestion.get(currentQuestionEntry.question.id)
    : undefined;
  const isQuestionAnswered = Boolean(currentAttempt);
  const effectiveSelectedOption = currentAttempt ? currentAttempt.selectedOption : selectedOption;

  const handleConfirmQuestion = async () => {
    if (
      !currentQuestionEntry ||
      selectedOption === null ||
      isQuestionAnswered ||
      savingAttemptRef.current ||
      advancingRef.current ||
      finishingRef.current
    ) {
      return;
    }
    const questionId = currentQuestionEntry.question.id;
    const newAttempt: QuestionAttempt = {
      id: makeUuid(),
      sessionId: session.id,
      moduleId: currentQuestionEntry.moduleId,
      questionId,
      selectedOption,
      isCorrect: selectedOption === currentQuestionEntry.question.correctIndex,
      answeredAt: new Date().toISOString(),
    };

    savingAttemptRef.current = true;
    setSavingAttempt(true);
    setActionError(null);

    try {
      await onRecordAttempt(newAttempt);
      try {
        await flushPendingTime();
        await persistCheckpoint();
      } catch {
        setActionError("Resposta salva, mas houve falha ao atualizar o checkpoint da sessão.");
      }
      setLocalAttempts((prev) =>
        prev.some((a) => a.sessionId === session.id && a.questionId === questionId)
          ? prev
          : [...prev, newAttempt]
      );
    } catch {
      setActionError("Não foi possível salvar sua resposta. Tente novamente.");
    } finally {
      savingAttemptRef.current = false;
      setSavingAttempt(false);
    }
  };

  const handleExplainError = async () => {
    if (!currentQuestionEntry || effectiveSelectedOption === null || !aiAvailable) return;
    const originEpoch = scopeEpoch;
    const originSignal = scopeSignal;
    const isStillActive = () => {
      if (!mountedRef.current) return false;
      if (originSignal?.aborted) return false;
      if (originEpoch !== undefined && isScopeActive && !isScopeActive(originEpoch)) return false;
      return true;
    };
    if (!remoteAiAllowed || !isStillActive()) {
      setAiExplainError("Modo offline ou sessão somente local: confirme sua conta online para usar a IA.");
      return;
    }

    const reqController = new AbortController();
    explainControllerRef.current?.abort();
    explainControllerRef.current = reqController;
    const onScopeAbort = () => reqController.abort();
    if (originSignal) {
      if (originSignal.aborted) {
        reqController.abort();
        return;
      }
      originSignal.addEventListener("abort", onScopeAbort, { once: true });
    }

    setAiExplainLoading(true);
    setAiExplainError(null);
    try {
      const token = getAccessToken ? await getAccessToken() : null;
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      if (supabaseConfigured && !token) {
        setAiExplainError("Sessão ausente ou expirada. Entre novamente para usar a IA.");
        return;
      }
      const res = await fetch("/api/ai/explain-error", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          subjectName,
          statement: currentQuestionEntry.question.statement,
          selectedOption: currentQuestionEntry.question.options[effectiveSelectedOption],
          correctOption:
            currentQuestionEntry.question.options[currentQuestionEntry.question.correctIndex],
          explanation: currentQuestionEntry.question.explanation,
        }),
        signal: reqController.signal,
      });
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      const data = await res.json();
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      if (!res.ok) {
        setAiExplainError(data.message ?? "Não foi possível gerar a explicação agora.");
        return;
      }
      setAiExplanation(data as ExplainErrorResponse);
    } catch (err) {
      if (
        reqController.signal.aborted ||
        !isStillActive() ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      setAiExplainError("Erro de conexão ao consultar a IA.");
    } finally {
      originSignal?.removeEventListener("abort", onScopeAbort);
      if (explainControllerRef.current === reqController) {
        explainControllerRef.current = null;
      }
      if (mountedRef.current) {
        setAiExplainLoading(false);
      }
    }
  };

  const handleNextQuestion = async () => {
    if (advancingRef.current || finishingRef.current || savingAttemptRef.current) return;
    advancingRef.current = true;
    setAdvancing(true);
    setActionError(null);
    try {
      if (stageIndex + 1 < questions.length) {
        const nextIdx = stageIndex + 1;
        await persistCheckpoint({ currentStage: "questions", stageIndex: nextIdx });
        stageRef.current = "questions";
        stageIndexRef.current = nextIdx;
        setSelectedOption(null);
        setAiExplanation(null);
        setAiExplainError(null);
        setStageIndex(nextIdx);
      } else if (flashcards.length > 0) {
        await persistCheckpoint({ currentStage: "flashcards", stageIndex: 0 });
        stageRef.current = "flashcards";
        stageIndexRef.current = 0;
        setSelectedOption(null);
        setAiExplanation(null);
        setAiExplainError(null);
        setStage("flashcards");
        setStageIndex(0);
      } else {
        await finishBlock();
      }
    } catch {
      setActionError("Não foi possível avançar para o próximo passo. Tente novamente.");
    } finally {
      advancingRef.current = false;
      setAdvancing(false);
    }
  };

  const currentFlashcardEntry = stage === "flashcards" ? flashcards[stageIndex] : undefined;

  const handleRateFlashcard = async (rating: ReviewRating) => {
    if (!currentFlashcardEntry || advancingRef.current || finishingRef.current || savingAttemptRef.current) {
      return;
    }
    advancingRef.current = true;
    setAdvancing(true);
    setActionError(null);
    try {
      await onRateReview(
        {
          itemType: currentFlashcardEntry.itemType,
          itemId: currentFlashcardEntry.card.id,
          subjectId: session.subjectId,
          moduleId: currentFlashcardEntry.moduleId,
          frontOverride: currentFlashcardEntry.card.front,
          backOverride: currentFlashcardEntry.card.back,
        },
        rating
      );
      setCardFlipped(false);

      if (stageIndex + 1 < flashcards.length) {
        const nextIdx = stageIndex + 1;
        stageRef.current = "flashcards";
        stageIndexRef.current = nextIdx;
        setStageIndex(nextIdx);
        await persistCheckpoint({ currentStage: "flashcards", stageIndex: nextIdx });
      } else {
        await finishBlock();
      }
    } catch {
      setActionError("Não foi possível salvar sua revisão agora. Tente novamente.");
    } finally {
      advancingRef.current = false;
      setAdvancing(false);
    }
  };

  if (completed) {
    const answeredCount = sessionAttemptsByQuestion.size;
    let correctCount = 0;
    for (const attempt of sessionAttemptsByQuestion.values()) {
      if (attempt.isCorrect) correctCount += 1;
    }
    const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : null;

    return (
      <div className={styles.runner}>
        <section className={styles.result}>
          <span className="inline-flex size-16 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
            <CheckCircle2 className="size-9" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h1 ref={heading} tabIndex={-1} className={styles.title}>Bloco concluído</h1>
            <p className="text-sm text-[var(--ink-muted)] max-w-md">
              {subjectName}
            </p>
          </div>

          <div className="grid w-full max-w-sm grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-xs text-[var(--ink-muted)]">Tempo ativo</div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--ink)]">
                {formatTimer(activeSeconds)}
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-xs text-[var(--ink-muted)]">
                {answeredCount ? `Acertos (${correctCount}/${answeredCount})` : "Sem questões respondidas"}
              </div>
              <div className="text-xl font-extrabold font-mono-num text-[var(--ink)]">
                {accuracy !== null ? `${accuracy}%` : "—"}
              </div>
            </div>
          </div>

          {breakCountdown !== null ? (
            <div className="rounded-2xl bg-[var(--accent-soft)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)]">
              {breakCountdown > 0
                ? `Pausa guiada: ${formatTimer(breakCountdown)} — descanse os olhos`
                : "Pausa concluída! Pronto para o próximo bloco."}
            </div>
          ) : null}

          <div className="flex flex-col w-full max-w-sm gap-2.5">
            <Button size="lg" className={styles.primary} onClick={onExit}>
              Voltar para Agora
            </Button>
            {breakCountdown === null ? (
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setBreakCountdown(300)}>
                Pausa (5 min)
              </Button>
            ) : null}
            {onStartQuickReview ? (
              <Button variant="secondary" size="lg" className="flex-1" onClick={onStartQuickReview}>
                +5 min revisão
              </Button>
            ) : null}
          </div>
        </section>
      </div>
    );
  }

  if (stage==="flashcards" && !currentFlashcardEntry && session.itemSnapshot.flashcardIds.length>0) {
    return <Card className="flex flex-col items-center gap-4">
      <h1>Revisões em dia</h1>
      <p>Os cartões restantes já foram revisados ou removidos.</p>
      <Button disabled={finishing} onClick={finishBlock}>Concluir bloco</Button>
      {actionError && <p role="alert">{actionError}</p>}
    </Card>;
  }

  if (!hasBlockMaterial) {
    return (
      <Card className="flex flex-col items-center gap-4 py-10 text-center">
        <h1 className="text-xl font-bold text-[var(--ink)]">Conteúdo indisponível</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          O material deste bloco não está disponível. Volte à tela Agora para descartá-lo.
        </p>
        <Button onClick={onExit}>Voltar para Agora</Button>
      </Card>
    );
  }

  return (
    <div className={styles.runner}>
      <header className={styles.toolbar}>
        <button
          type="button"
          onClick={handleSafeExit}
          className="pressable"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Sair e salvar
        </button>

        <div className="flex items-center gap-3">
          <span className="font-mono-num font-semibold" role="timer" aria-label={overtimeReached ? "Tempo extra" : "Tempo restante"}>
            {overtimeReached ? `+${formatTimer(activeSeconds - targetSeconds)}` : formatTimer(remainingSeconds)}
          </span>
          <button
            type="button"
            onClick={handleTogglePause}
            aria-label={paused ? "Retomar cronômetro" : "Pausar cronômetro"}
            className="pressable"
          >
            {paused ? <Play aria-hidden="true" className="size-3.5 fill-current" /> : <Pause aria-hidden="true" className="size-3.5" />}
            {paused ? "Retomar" : "Pausa"}
          </button>
        </div>
      </header>

      <div className={styles.context}>
        <div className={styles.caption}>
          <span>{subjectName}</span>
          {current && <span>
            {stage === "questions"
              ? `Etapa ${stageNumber + 1}/${stages.length} · Questões`
              : `Etapa ${stageNumber + 1}/${stages.length} · ${current.name} ${stageIndex + 1}/${current.count}`}
          </span>}
        </div>
        <div role="progressbar" aria-label="Progresso do bloco" aria-valuemin={0} aria-valuemax={totalSteps}
          aria-valuenow={completedSteps} aria-valuetext={`${completedSteps} de ${totalSteps} itens concluídos`} className={styles.progress}>
          {stages.map((s, index) => (
            <span key={s.id} style={{ flex: s.count }} data-current={s.id === stage}>
              <i style={{ transform: `scaleX(${index < stageNumber ? 1 : index > stageNumber ? 0 : stageIndex / s.count})` }} />
            </span>
          ))}
        </div>
      </div>

      {paused ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-ink)]"
        >
          <span>
            {autoPausedNotice
              ? "Bloco pausado automaticamente porque a aba ficou em segundo plano."
              : "Cronômetro pausado. Seu tempo até aqui já está seguro."}
          </span>
          <Button size="sm" onClick={handleTogglePause}>
            Retomar
          </Button>
        </div>
      ) : null}

      {overtimeReached ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--success-soft)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--success)]"
        >
          <span>Tempo do bloco atingido — conclua este item ou finalize quando quiser.</span>
          <Button
            size="sm"
            variant="secondary"
            disabled={savingAttempt || advancing || finishing}
            onClick={finishBlock}
          >
            {finishing ? "Finalizando..." : "Finalizar bloco"}
          </Button>
        </div>
      ) : null}

      {actionError && stage !== "questions" ? (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]"
        >
          {actionError}
        </div>
      ) : null}

      {/* STAGE 1: MICRO-THEORY */}
      {stage === "theory" && theoryCards[stageIndex] ? (
        <article className={styles.lesson}>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            {theoryCards[stageIndex].title}
          </h1>
          <p className={styles.reading}>
            {theoryCards[stageIndex].body}
          </p>
          <aside className={styles.trap}>
            <h2><AlertTriangle className="size-4" aria-hidden="true" /> Pegadinha da banca</h2>
            <p>{theoryCards[stageIndex].examTrap}</p>
          </aside>
          {session.sessionType === "module" && session.moduleId && <Supplement key={stageIndex} moduleId={session.moduleId} />}
          <Button
            size="lg"
            className={styles.primary}
            disabled={advancing || finishing || savingAttempt}
            onClick={handleNextTheory}
          >
            {stageIndex + 1 < theoryCards.length ? "Próximo cartão"
              : questions.length ? "Ir para questões" : flashcards.length ? "Ir para revisão" : "Finalizar bloco"}
            <ArrowRight className="size-4.5" aria-hidden="true" />
          </Button>
        </article>
      ) : null}

      {/* STAGE 2: CESGRANRIO QUESTIONS */}
      {stage === "questions" && currentQuestionEntry ? (
        <article className={styles.exercise}>
          <div className={styles.caption}>
            <span>{modules.find(m => m.id === currentQuestionEntry.moduleId)?.source === "curated"
              ? "Questão estilo Cesgranrio · autoral" : "Questão do módulo"}</span>
            <span className="font-mono-num">
              {stageIndex + 1} / {questions.length}
            </span>
          </div>

          <h1 ref={heading} tabIndex={-1} className={styles.question}>
            {currentQuestionEntry.question.statement}
          </h1>

          <div className="flex flex-col gap-2.5" role="group" aria-label="Alternativas">
            {displayOrder.map((idx, position) => {
              const opt = currentQuestionEntry.question.options[idx];
              const isSelected = effectiveSelectedOption === idx;
              const isCorrectOption = idx === currentQuestionEntry.question.correctIndex;
              let toneClass =
                "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent-bright)]";
              if ((!isQuestionAnswered || savingAttempt) && isSelected) {
                toneClass =
                  "border-[var(--accent-bright)] bg-[var(--accent-soft)] text-[var(--ink)] ring-1 ring-[var(--accent-bright)]";
              } else if (isQuestionAnswered && !savingAttempt && isCorrectOption) {
                toneClass = "border-[var(--success)] bg-[var(--success-soft)] text-[var(--ink)]";
              } else if (isQuestionAnswered && !savingAttempt && isSelected && !isCorrectOption) {
                toneClass = "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--ink)]";
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isQuestionAnswered || savingAttempt || advancing || finishing}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (!isQuestionAnswered && !savingAttempt && !advancing && !finishing) {
                      setSelectedOption(idx);
                    }
                  }}
                  className={cn(
                    "pressable flex w-full items-center gap-3 border text-left cursor-pointer disabled:cursor-default",
                    styles.choice,
                    toneClass
                  )}
                >
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] text-xs font-bold font-mono-num text-[var(--ink)]">
                    {OPTION_LETTERS[position]}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {isQuestionAnswered && !savingAttempt && (isCorrectOption
                    ? <CheckCircle2 className="size-5 text-[var(--success)]" aria-label="Correta" />
                    : isSelected && <XCircle className="size-5 text-[var(--danger)]" aria-label="Incorreta" />)}
                </button>
              );
            })}
          </div>

          {actionError ? (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]"
            >
              {actionError}
            </div>
          ) : null}

          {!isQuestionAnswered || savingAttempt ? (
            <Button
              size="lg"
              className={styles.primary}
              disabled={selectedOption === null || savingAttempt || advancing || finishing}
              aria-busy={savingAttempt}
              onClick={handleConfirmQuestion}
            >
              {savingAttempt ? "Salvando resposta…" : "Confirmar resposta"}
            </Button>
          ) : (
            <div className="flex flex-col gap-4 pt-2 border-t border-[var(--border)]">
              <div role="status" className="flex items-start gap-2.5">
                {effectiveSelectedOption === currentQuestionEntry.question.correctIndex ? (
                  <CheckCircle2 className="size-5 shrink-0 text-[var(--success)] mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="size-5 shrink-0 text-[var(--danger)] mt-0.5" aria-hidden="true" />
                )}
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-bold text-[var(--ink)]">
                    {effectiveSelectedOption === currentQuestionEntry.question.correctIndex
                      ? "Acertou!"
                      : `Gabarito: letra ${OPTION_LETTERS[displayOrder.indexOf(currentQuestionEntry.question.correctIndex)]}`}
                  </span>
                  <p className="leading-relaxed text-[var(--ink)]">
                    {currentQuestionEntry.question.explanation}
                  </p>
                </div>
              </div>

              {/* Contextual 1-click AI Error Unblocker */}
              <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex flex-col gap-2.5">
                {aiAvailable ? (
                  !remoteAiAllowed ? (
                    <p className="text-xs text-[var(--ink-muted)]">
                      Destravar erro com IA indisponível no modo offline ou sem confirmação online (o gabarito comentado acima segue completo).
                    </p>
                  ) : !aiExplanation ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[var(--ink-muted)]">
                        Ficou em dúvida nesta alternativa?
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={aiExplainLoading}
                        onClick={handleExplainError}
                      >
                        <Sparkles className="size-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
                        {aiExplainLoading ? "Explicando…" : "Destravar erro com IA"}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 text-sm">
                      <span className="text-xs font-bold text-[var(--accent-ink)]">
                        Explicação direta da IA
                      </span>
                      <p className="text-[var(--ink)]">
                        <strong>Pegadinha:</strong> {aiExplanation.trap}
                      </p>
                      <p className="text-[var(--ink)]">
                        <strong>Regra direta:</strong> {aiExplanation.rule}
                      </p>
                      <p className="text-[var(--ink-muted)]">
                        <strong>Exemplo rápido:</strong> {aiExplanation.quickExample}
                      </p>
                    </div>
                  )
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">
                    IA não configurada para explicações adicionais.
                  </p>
                )}
                {aiExplainError ? (
                  <p role="alert" className="text-xs text-[var(--danger)]">{aiExplainError}</p>
                ) : null}
              </div>

              <Button
                size="lg"
                className={styles.primary}
                disabled={savingAttempt || advancing || finishing}
                onClick={handleNextQuestion}
              >
                {stageIndex + 1 < questions.length
                  ? "Próxima questão"
                  : flashcards.length > 0
                    ? "Ir para revisão"
                    : finishing
                      ? "Finalizando..."
                      : "Finalizar bloco"}
                <ArrowRight className="size-4.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </article>
      ) : null}

      {/* STAGE 3: SPACED REPETITION FLASHCARDS */}
      {stage === "flashcards" && currentFlashcardEntry ? (
        <article className={styles.lesson}>
          <div className={styles.flashcard}>
            <h1 ref={heading} tabIndex={-1} className={styles.title}>
              {currentFlashcardEntry.card.front}
            </h1>
            {cardFlipped ? (
              <div role="status" className="border-t border-[var(--border)] pt-5">
                <p className={styles.reading}>
                  {currentFlashcardEntry.card.back}
                </p>
              </div>
            ) : null}
          </div>

          {!cardFlipped ? (
            <Button size="lg" className={styles.primary} onClick={() => setCardFlipped(true)}>
              Mostrar resposta
            </Button>
          ) : (
            <div className={styles.ratings} role="group" aria-label="Como foi lembrar a resposta?">
              <Button
                variant="danger"
                size="md"
                disabled={advancing || finishing}
                onClick={() => handleRateFlashcard("again")}
              >
                Rever logo
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={advancing || finishing}
                onClick={() => handleRateFlashcard("hard")}
              >
                Foi difícil
              </Button>
              <Button
                variant="primary"
                size="md"
                className={styles.primary}
                disabled={advancing || finishing}
                onClick={() => handleRateFlashcard("easy")}
              >
                Dominei
              </Button>
            </div>
          )}
        </article>
      ) : null}
    </div>
  );
}

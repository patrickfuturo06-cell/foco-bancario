"use client";

import Link from "next/link";

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  Mic,
  MicOff,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, Card, ProgressBar } from "@/components/ui/primitives";
import type { SolvedQuestion, SolvedQuestionResponse, Subject } from "@/domain/types";
import { compressQuestionImage } from "@/storage/image-compress";

interface QuestionScannerViewProps {
  subjects: Subject[];
  aiAvailable: boolean;
  remoteAiAllowed?: boolean;
  supabaseConfigured?: boolean;
  scopeEpoch?: number;
  scopeKey?: string;
  scopeSignal?: AbortSignal;
  isScopeActive?: (epoch: number) => boolean;
  history: SolvedQuestion[];
  getAccessToken?: () => Promise<string | null>;
  onSaveSolved: (solved: SolvedQuestion) => Promise<void>;
  onSaveAsFlashcard: (
    solved: SolvedQuestion,
    flashcard: { front: string; back: string }
  ) => Promise<void>;
  onDeleteSolved: (id: string) => Promise<void>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sq-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function QuestionScannerView(props: QuestionScannerViewProps) {
  const instanceKey =
    props.scopeKey ??
    (props.scopeEpoch !== undefined ? `epoch:${props.scopeEpoch}` : "default");
  return <QuestionScannerViewInner key={instanceKey} {...props} />;
}

function QuestionScannerViewInner({
  subjects,
  aiAvailable,
  remoteAiAllowed = true,
  supabaseConfigured = false,
  scopeEpoch,
  scopeSignal,
  isScopeActive,
  history,
  getAccessToken,
  onSaveSolved,
  onSaveAsFlashcard,
  onDeleteSolved,
}: QuestionScannerViewProps) {
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "matematica-financeira");
  const [text, setText] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const w = window as unknown as Record<string, unknown>;
      return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    },
    () => false
  );
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const solveControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      solveControllerRef.current?.abort();
    };
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<{
    solved: SolvedQuestion;
    suggestedFlashcard: { front: string; back: string };
  } | null>(null);
  const [savingFlashcard, setSavingFlashcard] = useState(false);

  const processSelectedFile = async (file: File) => {
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressQuestionImage(file);
      setImageBlob(compressed.blob);
      setImageMime(compressed.mimeType);
      setPreviewUrl(compressed.previewDataUrl);
      setImageInfo(`${compressed.width}×${compressed.height} · ${Math.round(compressed.blob.size / 1024)} KB`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível preparar a imagem.");
    } finally {
      setCompressing(false);
    }
  };

  // Support Ctrl+V clipboard screenshot paste on desktop
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void processSelectedFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
    e.target.value = "";
  };

  const clearImage = () => {
    setImageBlob(null);
    setPreviewUrl(null);
    setImageInfo(null);
  };

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as Record<string, new () => SpeechRecognitionInstance>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiAvailable || submitting) return;
    if (!text.trim() && !imageBlob) {
      setErrorMsg("Envie uma foto/print da questão ou digite sua dúvida.");
      return;
    }
    const originEpoch = scopeEpoch;
    const originSignal = scopeSignal;
    const isStillActive = () => {
      if (!mountedRef.current) return false;
      if (originSignal?.aborted) return false;
      if (originEpoch !== undefined && isScopeActive && !isScopeActive(originEpoch)) return false;
      return true;
    };
    if (!remoteAiAllowed || !isStillActive()) {
      setErrorMsg("Modo offline ou sessão somente local: confirme sua conta online para usar a IA.");
      return;
    }

    const reqController = new AbortController();
    solveControllerRef.current?.abort();
    solveControllerRef.current = reqController;
    const onScopeAbort = () => reqController.abort();
    if (originSignal) {
      if (originSignal.aborted) {
        reqController.abort();
        return;
      }
      originSignal.addEventListener("abort", onScopeAbort, { once: true });
    }

    setErrorMsg(null);
    setSubmitting(true);
    setProgressValue(28);

    const progressTimer = window.setInterval(() => {
      setProgressValue((p) => (p < 88 ? p + 12 : p));
    }, 450);

    try {
      const subjectName = subjects.find((s) => s.id === subjectId)?.name ?? subjectId;
      const formData = new FormData();
      formData.append("subjectId", subjectId);
      formData.append("subjectName", subjectName);
      if (text.trim()) formData.append("text", text.trim());
      if (notes.trim()) formData.append("notes", notes.trim());
      if (imageBlob) {
        formData.append("image", new File([imageBlob], "questao.jpg", { type: imageMime }));
      }

      const token = getAccessToken ? await getAccessToken() : null;
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      if (supabaseConfigured && !token) {
        setErrorMsg("Sessão ausente ou expirada. Entre novamente para usar a IA.");
        return;
      }

      const res = await fetch("/api/ai/solve-question", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
        signal: reqController.signal,
      });
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }

      const payload = await res.json();
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      if (!res.ok) {
        setErrorMsg(payload.message ?? "Não foi possível resolver a questão.");
        return;
      }

      const data = payload as SolvedQuestionResponse;
      const nowIso = new Date().toISOString();
      const solved: SolvedQuestion = {
        id: makeUuid(),
        subjectId,
        userPrompt: text.trim(),
        userNotes: notes.trim(),
        extractedQuestion: data.extractedQuestion,
        directAnswer: data.directAnswer,
        confidence: data.confidence,
        steps: data.steps,
        trapOrRule: data.trapOrRule,
        savedAsFlashcard: false,
        localThumbnailDataUrl: previewUrl,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };

      setProgressValue(100);
      await onSaveSolved(solved);
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      setLatestResult({ solved, suggestedFlashcard: data.suggestedFlashcard });
      setText("");
      setNotes("");
      clearImage();
    } catch (err) {
      if (
        reqController.signal.aborted ||
        !isStillActive() ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      setErrorMsg("Falha de rede ao enviar a questão. Verifique sua conexão.");
    } finally {
      window.clearInterval(progressTimer);
      originSignal?.removeEventListener("abort", onScopeAbort);
      if (solveControllerRef.current === reqController) {
        solveControllerRef.current = null;
      }
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const handleSaveFlashcard = async () => {
    if (!latestResult || latestResult.solved.savedAsFlashcard || savingFlashcard) return;
    const originEpoch = scopeEpoch;
    const originSignal = scopeSignal;
    const isStillActive = () => {
      if (!mountedRef.current) return false;
      if (originSignal?.aborted) return false;
      if (originEpoch !== undefined && isScopeActive && !isScopeActive(originEpoch)) return false;
      return true;
    };
    if (!isStillActive()) return;
    setSavingFlashcard(true);
    try {
      await onSaveAsFlashcard(latestResult.solved, latestResult.suggestedFlashcard);
      if (!isStillActive()) return;
      setLatestResult({
        ...latestResult,
        solved: { ...latestResult.solved, savedAsFlashcard: true },
      });
    } finally {
      if (mountedRef.current) {
        setSavingFlashcard(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
          Escaneie sua <span className="text-[var(--accent-bright)]">Questão</span>
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Tire foto, cole um print (Ctrl+V) ou digite a dúvida para receber passo a passo e salvar na revisão.
        </p>
      </header>

      {supabaseConfigured && !remoteAiAllowed && <Link href="/login?next=/scanner" className="underline">Entrar na conta</Link>}
      {!aiAvailable ? (
        <Card className="border-[var(--accent-bright)]/40 bg-[var(--accent-soft)]/60 flex items-start gap-3">
          <AlertCircle className="size-5 shrink-0 text-[var(--accent-ink)] mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1 text-sm">
            <strong className="text-[var(--ink)]">IA não configurada neste ambiente</strong>
            <p className="text-[var(--ink-muted)]">
              O Scanner precisa de uma conexão com a IA. Você pode continuar estudando os blocos, as questões e as revisões salvas.
            </p>
          </div>
        </Card>
      ) : !remoteAiAllowed ? (
        <Card className="border-[var(--accent-bright)]/40 bg-[var(--accent-soft)]/60 flex items-start gap-3">
          <AlertCircle className="size-5 shrink-0 text-[var(--accent-ink)] mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1 text-sm">
            <strong className="text-[var(--ink)]">IA indisponível no modo offline ou somente local</strong>
            <p className="text-[var(--ink-muted)]">
              Entre e confirme sua conta online para enviar questões à IA. Seu histórico resolvido neste aparelho segue acessível abaixo.
            </p>
          </div>
        </Card>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Image capture card styled like the approved reference */}
        <Card className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[var(--ink)]">Foto ou print da questão</span>
            {imageInfo ? <Badge tone="accent">{imageInfo}</Badge> : null}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Selecionar foto da questão"
          />

          {previewUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Prévia da questão capturada"
                className="max-h-64 w-full object-contain bg-black/5"
              />
              <button
                type="button"
                onClick={clearImage}
                aria-label="Remover imagem"
                className="pressable absolute top-2.5 right-2.5 inline-flex size-9 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-6 text-center">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--accent-bright)] shadow-xs">
                <Camera className="size-6" aria-hidden="true" />
              </span>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-xs">
                Fotografe uma conta de Matemática Financeira ou cole um print da tela com <strong className="text-[var(--ink)]">Ctrl+V</strong>.
              </p>
              <Button
                variant="primary"
                size="md"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="size-4" aria-hidden="true" />
                {compressing ? "Otimizando foto..." : "Escolher foto ou câmera"}
              </Button>
            </div>
          )}

          {/* Text + optional voice input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="scanner-text" className="text-sm font-bold text-[var(--ink)]">
                Enunciado ou dúvida (opcional se enviou foto)
              </label>
              {speechSupported ? (
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={listening ? "Parar ditado por voz" : "Ditar dúvida por voz"}
                  className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                >
                  {listening ? (
                    <>
                      <MicOff className="size-3.5 text-[var(--danger)]" />
                      Ouvindo...
                    </>
                  ) : (
                    <>
                      <Mic className="size-3.5 text-[var(--accent-bright)]" />
                      Falar
                    </>
                  )}
                </button>
              ) : null}
            </div>
            <textarea
              id="scanner-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Cole o enunciado ou escreva sua dúvida aqui..."
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70 resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="scanner-subject" className="text-xs font-bold text-[var(--ink)]">
                Matéria
              </label>
              <select
                id="scanner-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value="outra">Outra matéria</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="scanner-notes" className="text-xs font-bold text-[var(--ink)]">
                Onde travou? (opcional)
              </label>
              <input
                id="scanner-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: confundi taxa efetiva com nominal"
                className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70"
              />
            </div>
          </div>

          {submitting ? (
            <div className="flex flex-col gap-2">
              <ProgressBar value={progressValue} max={100} label="Analisando questão com IA" />
              <span className="text-center text-xs font-semibold text-[var(--accent-ink)]">
                Resolvendo passo a passo... ({progressValue}%)
              </span>
            </div>
          ) : null}

          {errorMsg ? (
            <p role="alert" className="rounded-2xl bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[var(--danger)]">
              {errorMsg}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!aiAvailable || !remoteAiAllowed || submitting || compressing}
          >
            <Sparkles className="size-4.5" aria-hidden="true" />
            {submitting ? "Analisando..." : "Resolver passo a passo"}
          </Button>
        </Card>
      </form>

      {/* Latest structured AI solution */}
      {latestResult ? (
        <Card className="border-[var(--accent-bright)]/50 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="success">Resposta pronta</Badge>
            <Badge tone={latestResult.solved.confidence === "alta" ? "accent" : "neutral"}>
              Confiança: {latestResult.solved.confidence}
            </Badge>
          </div>

          <div className="rounded-2xl bg-[var(--accent-soft)] p-4">
            <span className="text-xs font-bold text-[var(--accent-ink)]">Resposta direta</span>
            <p className="mt-1 text-lg font-extrabold text-[var(--ink)]">
              {latestResult.solved.directAnswer}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-bold text-[var(--ink)]">Passo a passo</span>
            <ol className="flex flex-col gap-2 list-decimal pl-5 text-sm leading-relaxed text-[var(--ink)]">
              {latestResult.solved.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-sm">
            <strong className="text-[var(--ink)]">Regra / Pegadinha: </strong>
            <span className="text-[var(--ink-muted)]">{latestResult.solved.trapOrRule}</span>
          </div>

          <Button
            variant={latestResult.solved.savedAsFlashcard ? "secondary" : "primary"}
            size="md"
            disabled={latestResult.solved.savedAsFlashcard || savingFlashcard}
            onClick={handleSaveFlashcard}
          >
            {latestResult.solved.savedAsFlashcard ? (
              <>
                <BookmarkCheck className="size-4" aria-hidden="true" />
                Salvo na revisão espaçada
              </>
            ) : (
              <>
                <BookmarkPlus className="size-4" aria-hidden="true" />
                Salvar na revisão
              </>
            )}
          </Button>
        </Card>
      ) : null}

      {/* History of solved questions */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--ink)]">Histórico de dúvidas resolvidas</h2>
          <span className="text-xs font-mono-num text-[var(--ink-muted)]">{history.length}</span>
        </div>

        {history.length === 0 ? (
          <Card className="py-6 text-center text-sm text-[var(--ink-muted)]">
            Suas questões escaneadas aparecerão aqui sincronizadas entre celular e computador.
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {history.map((item) => (
              <Card key={item.id} className="flex flex-col gap-2.5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold text-[var(--accent-ink)]">
                      {subjects.find((s) => s.id === item.subjectId)?.name ?? item.subjectId}
                    </span>
                    <p className="text-sm font-bold text-[var(--ink)] line-clamp-2">
                      {item.extractedQuestion}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Excluir dúvida"
                    onClick={() => onDeleteSolved(item.id)}
                    className="pressable inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <p className="text-sm font-semibold text-[var(--success)]">
                  Resposta: {item.directAnswer}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">{item.trapOrRule}</p>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Play, Pause, Square } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import s from "./professor.module.css";

export function Reader({ text }: { text: string }) {
  const { scopeSignal } = useApp();
  const engine = typeof window !== "undefined" && window.SpeechSynthesisUtterance && window.speechSynthesis;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voice = voices.find(v => v.localService && v.lang === "pt-BR")
    ?? voices.find(v => v.localService) ?? voices[0];
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const chunks = useMemo(() => text.split(/\n+|(?<=[.!?])\s+/).flatMap(line =>
    line.match(/.{1,180}(?:\s+|$)|.{180}/gu) ?? []).filter(line => line.trim()), [text]);

  useEffect(() => {
    if (!engine) return;
    function stop() {
      if (!current.current || !engine) return;
      current.current = null;
      engine.cancel();
    }
    const load = () => setVoices(engine.getVoices().filter(v => /^pt[-_]?/i.test(v.lang)));
    load();
    engine.addEventListener("voiceschanged", load);
    scopeSignal.addEventListener("abort", stop);
    return () => {
      engine.removeEventListener("voiceschanged", load);
      scopeSignal.removeEventListener("abort", stop);
      stop();
    };
  }, [scopeSignal, engine]);

  function pause(position: number) {
    current.current = null;
    if (engine) engine.cancel();
    setPlaying(false);
    setIndex(position);
  }

  function play(position: number) {
    if (!engine || scopeSignal.aborted) return;
    setError(false);
    setIndex(position);
    setPlaying(true);
    const utterance = new SpeechSynthesisUtterance(chunks[position]);
    current.current = utterance;
    utterance.lang = "pt-BR";
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.onend = () => {
      if (current.current !== utterance || scopeSignal.aborted) return;
      if (position + 1 < chunks.length) play(position + 1);
      else pause(0);
    };
    utterance.onerror = () => {
      if (current.current !== utterance) return;
      pause(position);
      setError(true);
    };
    engine.speak(utterance);
  }

  return <>
    <h3>Podcast de revisão</h3>
    {engine ? <>
      <p>{voice?.localService ? "Voz local · " + voice.name + " · disponível offline"
        : "Sem voz local em português detectada. Ao ouvir, o navegador pode enviar o texto a um serviço de voz online."}</p>
      <div className={s.actions}>
        {playing ? <button className={s.primary} onClick={() => pause(index)}><Pause size={16} aria-hidden/>Pausar</button>
          : <button className={s.primary} onClick={() => play(index)}><Play size={16} aria-hidden/>{index ? "Continuar" : "Ouvir revisão"}</button>}
        <button disabled={!playing && !index} onClick={() => pause(0)}><Square size={15} aria-hidden/>Parar</button>
        <select aria-label="Velocidade da voz" disabled={playing} value={rate} onChange={e => setRate(Number(e.target.value))}>
          {[0.75, 1, 1.25, 1.5, 2].map(r => <option value={r} key={r}>{r.toLocaleString("pt-BR")}×</option>)}
        </select>
      </div>
      <label>Trecho {index + 1} de {chunks.length}
        <input type="range" min={1} max={chunks.length} value={index + 1} onChange={e => pause(Number(e.target.value) - 1)}/>
      </label>
      <p className={s.prose}>{chunks[index]}</p>
      {error && <p role="alert">Não foi possível reproduzir. Verifique a voz em português do dispositivo.</p>}
    </> : <p>Este navegador não oferece leitura em voz alta. Use a transcrição abaixo.</p>}
    <details><summary>Transcrição</summary><p className={s.prose}>{text}</p></details>
  </>;
}

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: SpeechRecognitionResultList }) => void;
  onend: () => void;
  onerror: () => void;
}
type SpeechBrowser = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function Dictation({ onText }: { onText: (t: string) => void }) {
  const { scopeSignal } = useApp();
  const browser = typeof window === "undefined" ? undefined : window as SpeechBrowser;
  const API = browser?.SpeechRecognition ?? browser?.webkitSpeechRecognition;
  const current = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    function abort() {
      const mic = current.current;
      current.current = null;
      mic?.abort();
    }
    scopeSignal.addEventListener("abort", abort);
    return () => {
      scopeSignal.removeEventListener("abort", abort);
      abort();
    };
  }, [scopeSignal]);
  if (!API) return null;
  function dictate() {
    if (!API || scopeSignal.aborted) return;
    if (current.current) {
      const mic = current.current;
      current.current = null;
      setListening(false);
      mic.abort();
      return;
    }
    setError(false);
    try {
      const mic = new API();
      current.current = mic;
      mic.lang = "pt-BR";
      mic.onresult = event => {
        if (current.current === mic && !scopeSignal.aborted) onText(event.results[0][0].transcript);
      };
      mic.onend = () => {
        if (current.current !== mic) return;
        current.current = null;
        setListening(false);
      };
      mic.onerror = () => { if (current.current === mic) setError(true); };
      mic.start();
      setListening(true);
    } catch {
      current.current = null;
      setError(true);
    }
  }
  return <>
    <button onClick={dictate} type="button"><Mic size={16} aria-hidden/>{listening ? "Cancelar ditado" : "Ditar"}</button>
    <p>{error ? "Não foi possível ouvir. Confira o microfone e as permissões." : "O ditado pode usar um serviço online do navegador."}</p>
  </>;
}

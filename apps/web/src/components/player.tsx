"use client";
import { useRef, useState } from "react";
/** Sound with a drawn waveform. The browser's own range input gives keyboard and touch control. */
export function Player({ src, peaks, seconds, label, play, pause }: { src: string; peaks: number[]; seconds: number; label: string; play: string; pause: string }) {
  const audio = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [at, setAt] = useState(0), n = peaks.length || 1;
  return <figure className="mt-6" aria-label={label}>
    <audio ref={audio} src={src} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} onEnded={() => setAt(0)} />
    <div className="flex items-center gap-4"><button type="button" className="act shrink-0" onClick={() => (on ? audio.current?.pause() : void audio.current?.play())}>{on ? pause : play}</button>
      <div className="relative h-14 grow has-focus-visible:outline-2 has-focus-visible:outline-lamp"><svg viewBox={`0 0 ${n * 3} 40`} preserveAspectRatio="none" className="h-full w-full" aria-hidden>{peaks.map((p, i) => <rect key={i} x={i * 3} width={1.6} y={20 - Math.max(1, p * 19)} height={Math.max(2, p * 38)} fill={i / n < at / Math.max(0.1, seconds) ? "#ffb055" : "#a9b8ae88"} />)}</svg>
        <input type="range" aria-label={label} className="absolute inset-0 w-full cursor-pointer opacity-0" min={0} max={seconds || 1} step={0.1} value={at} onChange={(e) => { const v = Number(e.target.value); setAt(v); if (audio.current) audio.current.currentTime = v; }} /></div></div>
  </figure>;
}

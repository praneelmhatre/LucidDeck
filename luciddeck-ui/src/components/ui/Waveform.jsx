// src/components/Waveform.jsx
import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";

/**
 * Props:
 *  - file: File | Blob (required)
 *  - height: number (px) default 64
 *  - barWidth: number default 2
 *  - barRadius: number default 2
 *  - waveColor: string default "#94a3b8"  (slate-400)
 *  - progressColor: string default "#818cf8" (indigo-400)
 *  - cursorColor: string default "#64748b"   (slate-500)
 */
export default function Waveform({
  file,
  height = 64,
  barWidth = 2,
  barRadius = 2,
  waveColor = "#94a3b8",
  progressColor = "#818cf8",
  cursorColor = "#64748b",
}) {
  const containerRef = useRef(null);
  const waveRef = useRef(null);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState({ cur: 0, dur: 0 });

  // Build & destroy wavesurfer when file or sizing props change
  useEffect(() => {
    if (!file || !containerRef.current) return;

    let disposed = false;

    const setup = () => {
      if (disposed) return;

      // Clean any previous instance
      if (waveRef.current) {
        try {
          waveRef.current.destroy();
        } catch {}
        waveRef.current = null;
      }

      const wave = WaveSurfer.create({
        container: containerRef.current,
        height,
        barWidth,
        barRadius,
        responsive: true,
        cursorWidth: 1,
        waveColor,
        progressColor,
        cursorColor,
        normalize: true,
        partialRender: true,
        backend: "WebAudio",
        interact: true,
      });

      // Events
      wave.on("ready", () => {
        setIsReady(true);
        setTime({ cur: 0, dur: wave.getDuration() || 0 });
      });

      wave.on("audioprocess", () => {
        if (!wave.isPlaying()) return;
        setTime((t) => ({ ...t, cur: wave.getCurrentTime() }));
      });

      wave.on("seek", (p) => {
        setTime((t) => ({ ...t, cur: p * (wave.getDuration() || 0) }));
      });

      wave.on("finish", () => setIsPlaying(false));

      // ✅ Most reliable on first selection: load the File/Blob directly
      wave.loadBlob(file);

      waveRef.current = wave;
    };

    // Defer creation until after the container has a computed width
    const raf = requestAnimationFrame(setup);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      if (waveRef.current) {
        try {
          waveRef.current.destroy();
        } catch {}
        waveRef.current = null;
      }
      setIsReady(false);
      setIsPlaying(false);
      setTime({ cur: 0, dur: 0 });
    };
  }, [
    file,
    height,
    barWidth,
    barRadius,
    waveColor,
    progressColor,
    cursorColor,
  ]);

  const togglePlay = () => {
    const ws = waveRef.current;
    if (!ws || !isReady) return;
    ws.playPause();
    setIsPlaying(ws.isPlaying());
  };

  const fmt = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60)
      .toString()
      .padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div className="mt-3 w-full">
      <div
        className="relative rounded-lg bg-white/5 ring-1 ring-white/10 overflow-hidden"
        onDoubleClick={togglePlay}
      >
        {/* Loading skeleton shown until waveform is ready */}
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center gap-1 px-4">
            {Array.from({ length: 40 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-white/20 animate-pulse"
                style={{ height: `${20 + Math.sin(i * 0.8) * 14}px`, animationDelay: `${i * 30}ms` }}
              />
            ))}
          </div>
        )}
        <div ref={containerRef} className="w-full" style={isReady ? {} : { opacity: 0 }} />
      </div>

      {/* Controls */}
      <div className="mt-2 flex items-center justify-between text-xs text-white/70">
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            disabled={!isReady}
            className="rounded-md px-2 py-1 bg-white/10 hover:bg-white/15 disabled:opacity-50"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <span className="tabular-nums">
            {isReady ? `${fmt(time.cur)} / ${fmt(time.dur)}` : "Loading…"}
          </span>
        </div>
        <span className="opacity-60">Double-click waveform to play/pause</span>
      </div>
    </div>
  );
}

// import { useEffect, useMemo, useRef, useState } from "react";
// import WaveSurfer from "wavesurfer.js";

// export default function Waveform({
//   file, // File object from your Upload
//   height = 64,
//   barWidth = 2,
//   barRadius = 2,
// }) {
//   const containerRef = useRef(null);
//   const waveRef = useRef(null);
//   const [isReady, setIsReady] = useState(false);
//   const [isPlaying, setIsPlaying] = useState(false);
//   const [time, setTime] = useState({ cur: 0, dur: 0 });

//   // Create object URL for the file (and clean it up)
//   const src = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
//   useEffect(() => () => src && URL.revokeObjectURL(src), [src]);

//   // Build/tear down wavesurfer
//   useEffect(() => {
//     if (!containerRef.current) return;
//     if (waveRef.current) {
//       waveRef.current.destroy();
//       waveRef.current = null;
//     }
//     const wave = WaveSurfer.create({
//       container: containerRef.current,
//       height,
//       barWidth,
//       barRadius,
//       responsive: true,
//       cursorWidth: 1,
//       waveColor: "#94a3b8", // slate-400
//       progressColor: "#818cf8", // indigo-400
//       cursorColor: "#64748b", // slate-500
//       normalize: true,
//       partialRender: true, // faster for long audio
//       interact: true,
//       backend: "WebAudio",
//     });

//     // Wire events
//     wave.on("ready", () => {
//       setIsReady(true);
//       setTime({ cur: 0, dur: wave.getDuration() || 0 });
//     });
//     wave.on("audioprocess", () => {
//       if (!wave.isPlaying()) return;
//       setTime((t) => ({ ...t, cur: wave.getCurrentTime() }));
//     });
//     wave.on("seek", (p) => {
//       setTime((t) => ({ ...t, cur: p * (wave.getDuration() || 0) }));
//     });
//     wave.on("finish", () => setIsPlaying(false));

//     // Load audio
//     if (src) wave.load(src);

//     waveRef.current = wave;
//     return () => {
//       wave.destroy();
//       waveRef.current = null;
//     };
//   }, [src, height, barWidth, barRadius]);

//   const toggle = () => {
//     if (!waveRef.current || !isReady) return;
//     waveRef.current.playPause();
//     setIsPlaying(waveRef.current.isPlaying());
//   };

//   const fmt = (s) => {
//     const m = Math.floor(s / 60);
//     const sec = Math.floor(s % 60)
//       .toString()
//       .padStart(2, "0");
//     return `${m}:${sec}`;
//   };

//   return (
//     <div className="w-full">
//       <div
//         className="rounded-lg bg-white/5 ring-1 ring-white/10 overflow-hidden"
//         onDoubleClick={toggle}
//       >
//         <div ref={containerRef} className="w-full" />
//       </div>

//       {/* Controls */}
//       <div className="mt-2 flex items-center justify-between text-xs text-white/70">
//         <div className="flex items-center gap-2">
//           <button
//             onClick={toggle}
//             disabled={!isReady}
//             className="rounded-md px-2 py-1 bg-white/10 hover:bg-white/15 disabled:opacity-50"
//           >
//             {isPlaying ? "Pause" : "Play"}
//           </button>
//           <span className="tabular-nums">
//             {fmt(time.cur)} / {fmt(time.dur)}
//           </span>
//         </div>
//         <span className="opacity-60">Double-click waveform to play/pause</span>
//       </div>
//     </div>
//   );
// }

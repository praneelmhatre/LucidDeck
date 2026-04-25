import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  ChevronRight,
  FileDown,
  MonitorPlay,
  FileText,
  Disc3,
  Check,
  Trash2,
  PlusCircle,
} from "lucide-react";
import Waveform from "./components/ui/Waveform";

import {
  listTemplates,
  generateDeck,
  exportPptx,
  exportPdf,
  generateAndExport,
  generateQuiz,
} from "./api";

import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { Input } from "./components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./components/ui/select";
import { Badge } from "./components/ui/badge";
import { Separator } from "./components/ui/separator";
import { Progress } from "./components/ui/progress";
import Flashcards from "./components/ui/Flashcards"; // <-- UI

const cx = (...xs) => xs.filter(Boolean).join(" ");

function UploadAudio({ onPick, className = "" }) {
  const ref = useRef(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="audio/*,.m4a,.mp3,.wav,.ogg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = ""; // allow re-pick same file
        }}
      />
      <Button
        variant="outline"
        className={cx("gap-2", className)}
        onClick={() => ref.current?.click()}
      >
        <Upload className="h-4 w-4" /> Upload Audio
      </Button>
    </>
  );
}

export default function App() {
  const [file, setFile] = useState(null);
  const [lang, setLang] = useState("en");

  const [slides, setSlides] = useState([]);
  const [templates, setTemplates] = useState({});
  const [template, setTemplate] = useState("");

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [usedModel, setUsedModel] = useState("");
  const [progress, setProgress] = useState(0);

  // ---- Quiz state ----
  const [quizItems, setQuizItems] = useState([]);
  const [quizBusy, setQuizBusy] = useState(false);

  const canExport = useMemo(
    () => slides.length > 0 && template,
    [slides, template]
  );

  // load templates
  useEffect(() => {
    (async () => {
      try {
        const t = await listTemplates();
        setTemplates(t || {});
        const def = import.meta.env.VITE_DEFAULT_TEMPLATE;
        const first = (def && t?.[def]) ? def : Object.keys(t || {})[0];
        if (first) setTemplate(first);
      } catch (e) {
        setStatus(e.message || "Could not load templates — is the backend running?");
      }
    })();
  }, []);

  // downloader
  const aRef = useRef(null);
  const download = (blob, filename) => {
    if (!aRef.current) {
      aRef.current = document.createElement("a");
      document.body.appendChild(aRef.current);
    }
    const url = URL.createObjectURL(blob);
    aRef.current.href = url;
    aRef.current.download = filename;
    aRef.current.click();
    setTimeout(() => URL.revokeObjectURL(url), 900);
  };

  // helpers for backend params
  // backend expects: include_cover (True = can overwrite slide 1, False = preserve it)
  const include_cover = false;
  const include_closing = false;

  // ---- Build quiz text from slides ----
  function slidesToText(slidesArr) {
    return (slidesArr || [])
      .map((s) => {
        const title = (s.title || "").trim();
        const bullets = (s.bullets || [])
          .map((b) => (Array.isArray(b) ? b[0] : b))
          .filter(Boolean);
        return [title, ...bullets].join(". ");
      })
      .filter(Boolean)
      .join(". ");
  }

  const _warnLargeFile = (f) => {
    if (f && f.size > 100 * 1024 * 1024) {
      setStatus("Large file detected — transcription may take several minutes.");
    }
  };

  // actions
  const doGenerate = async () => {
    if (!file) return;
    try {
      _warnLargeFile(file);
      setBusy(true);
      setStatus("Transcribing & summarizing…");
      setProgress(20);
      const { slides: out, usedModel } = await generateDeck(file, lang);
      const normalized = (out || []).map((s) => ({
        title: s.title || "",
        bullets: Array.isArray(s.bullets) ? s.bullets : [],
      }));
      setSlides(normalized);
      setUsedModel(usedModel);
      setProgress(100);
      setStatus(
        `Generated ${normalized.length} slides${
          usedModel ? " · " + usedModel : ""
        }`
      );
      // reset any previous quiz on new generation
      setQuizItems([]);
      setTimeout(() => setProgress(0), 700);
    } catch (e) {
      const msg = e.code === "GEMINI_QUOTA_EXCEEDED"
        ? "Gemini quota exceeded — slides generated using T5 fallback"
        : "Generate error: " + (e.message || e);
      setStatus(msg);
      setProgress(0);
    } finally {
      setBusy(false);
    }
  };

  const doExport = async () => {
    if (!canExport) return;
    try {
      setBusy(true);
      setStatus("Exporting PPTX…");
      const blob = await exportPptx({ slides, template, include_cover, include_closing });
      download(blob, "LucidDeck.pptx");
      setStatus("Downloaded LucidDeck.pptx");
    } catch (e) {
      setStatus("Export error: " + (e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const doPdfExport = async () => {
    if (!canExport) return;
    try {
      setBusy(true);
      setStatus("Converting to PDF via LibreOffice…");
      const blob = await exportPdf({ slides, template, include_cover, include_closing });
      download(blob, "LucidDeck.pdf");
      setStatus("Downloaded LucidDeck.pdf");
    } catch (e) {
      const msg = e.message?.includes("LibreOffice")
        ? e.message
        : "PDF export error: " + (e.message || e);
      setStatus(msg);
    } finally {
      setBusy(false);
    }
  };

  const doOneClick = async () => {
    if (!file || !template) return;
    try {
      _warnLargeFile(file);
      setBusy(true);
      setStatus("Generating & exporting…");
      const { blob, usedModel } = await generateAndExport({
        file,
        template,
        lang,
        include_cover,
        include_closing,
      });
      setUsedModel(usedModel);
      download(blob, "LucidDeck.pptx");
      setStatus(
        `Downloaded LucidDeck.pptx${usedModel ? " · " + usedModel : ""}`
      );
      // new export -> clear any older quiz (optional)
      setQuizItems([]);
    } catch (e) {
      const msg = e.code === "GEMINI_QUOTA_EXCEEDED"
        ? "Gemini quota exceeded — try again or wait a moment"
        : "One-click error: " + (e.message || e);
      setStatus(msg);
    } finally {
      setBusy(false);
    }
  };

  // ---- Generate Quiz ----
  const doGenerateQuiz = async () => {
    if (slides.length === 0) {
      setStatus("Generate slides first.");
      return;
    }
    try {
      setQuizBusy(true);
      setStatus("Building flashcards…");
      const text = slidesToText(slides);
      const { items } = await generateQuiz({
        text,
        n_items: 12,
        modes: ["mcq"],
        // modes: ["mcq", "cloze", "tf"],
      });
      setQuizItems(items || []);
      setStatus(`Flashcards ready (${items?.length || 0})`);
    } catch (e) {
      setStatus("Quiz error: " + (e.message || e));
    } finally {
      setQuizBusy(false);
    }
  };

  // editor
  const updateTitle = (i, title) =>
    setSlides((prev) => prev.map((s, k) => (k === i ? { ...s, title } : s)));
  const updateBullet = (i, j, txt) =>
    setSlides((prev) =>
      prev.map((s, k) =>
        k === i
          ? {
              ...s,
              bullets: (s.bullets || []).map((b, m) => (m === j ? txt : b)),
            }
          : s
      )
    );
  const addBullet = (i) =>
    setSlides((prev) =>
      prev.map((s, k) =>
        k === i ? { ...s, bullets: [...(s.bullets || []), ""] } : s
      )
    );
  const removeBullet = (i, j) =>
    setSlides((prev) =>
      prev.map((s, k) =>
        k === i
          ? { ...s, bullets: (s.bullets || []).filter((_, m) => m !== j) }
          : s
      )
    );
  const removeSlide = (i) =>
    setSlides((prev) => prev.filter((_, k) => k !== i));
  const addSlide = () =>
    setSlides((prev) => [...prev, { title: "", bullets: [""] }]);

  // thumbnail helper (served from /public/thumbnails/<key>.png)
  const thumbFor = (key) => `/thumbnails/${key}.png`;

  return (
    <div className="min-h-screen bg-[#0b1020] text-white">
      {/* soft glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-28 -left-20 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute top-40 -right-10 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
      </div>

      {/* top bar */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-[#0b1020]/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-xs font-bold">
              LD
            </div>
            <div className="text-sm font-semibold">LucidDeck</div>
          </div>
          <div className="ml-4 text-sm text-white/60">Voice → Slides</div>
          <div className="ml-auto flex items-center gap-3">
            <Badge>{usedModel || "model"}</Badge>
            <div className="hidden items-center gap-2 md:flex">
              <span className="text-xs text-white/60">Lang</span>
              <Select value={lang} onValueChange={setLang}>
                <SelectTrigger className="h-8 w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Spanish</SelectItem>
                  <SelectItem value="hi">Hindi</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                  <SelectItem value="de">German</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={doOneClick}
              disabled={!file || !template || busy}
              className="ml-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
            >
              One-Click PPTX
            </Button>
          </div>
        </div>
        {progress > 0 && (
          <div className="mx-auto max-w-7xl px-6 pb-2">
            <Progress value={progress} />
          </div>
        )}
      </div>

      {/* layout */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
        {/* left sidebar */}
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-white/90">Workflow</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-white/80">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 opacity-60" /> Upload
              </div>
              <div className="flex items-center gap-2">
                <FileDown className="h-4 w-4 opacity-60" /> Export
              </div>
              <Separator className="my-3 bg-white/10" />
              <div className="text-xs text-white/60">
                1) Upload audio • 2) Choose template • 3) Generate • 4) Edit •
                5) Export • 6) Quiz
              </div>
            </CardContent>
          </Card>
        </div>

        {/* main column */}
        <div className="space-y-6 lg:col-span-9">
          {/* hero */}
          <Card className="overflow-hidden">
            <CardContent className="flex flex-col gap-4 bg-gradient-to-br from-[#121a36] via-[#0f1530] to-[#0b1020] p-6 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-4xl font-semibold">
                  Turn your voice into slides in minutes.
                </div>
                <div className="mt-2 text-sm text-white/70">
                  Upload audio → choose template → review → export .pptx
                </div>
                <button className="mt-4 inline-flex items-center gap-2 text-sm text-white/80 hover:underline">
                  <ChevronRight className="h-4 w-4 opacity-80" /> Watch Demo
                </button>
              </div>
              <div className="flex items-center gap-3">
                <UploadAudio onPick={setFile} />
                <Button
                  onClick={doGenerate}
                  disabled={!file || busy}
                  className="bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
                >
                  {busy ? "Working…" : "Generate slides"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* ===================== Upload ===================== */}
          <Card
            as={motion.div}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <CardHeader>
              <CardTitle className="text-white/90">Upload</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="text-sm text-white/80">
                  {file ? file.name : "No file chosen"}
                </div>

                {/* Waveform preview */}
                {file ? (
                  <Waveform
                    key={file?.lastModified ?? file?.name}
                    file={file}
                    height={64}
                  />
                ) : (
                  <div className="mt-3 h-16 w-full rounded-lg bg-gradient-to-r from-white/10 via-white/5 to-white/10" />
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] text-white/60">
                      Language
                    </div>
                    <Select value={lang} onValueChange={setLang}>
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue placeholder="Select language" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="hi">Hindi</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end justify-end">
                    <Button
                      onClick={doGenerate}
                      disabled={!file || busy}
                      className="w-full sm:w-auto"
                    >
                      Generate
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-white/60">
                    {busy ? "Working…" : "Transcribing"}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ===================== Templates ===================== */}
          <div className="mt-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-white/80 text-lg">Choose template</h3>
              <span className="text-xs text-white/50">
                Click to select • thumbnails are previews
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(templates || {}).map(([key], idx) => {
                const active = template === key;
                const pretty = key.replace(/_/g, " ");
                const thumb = thumbFor(key);

                return (
                  <motion.button
                    key={key}
                    onClick={() => setTemplate(key)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * idx, duration: 0.25 }}
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    className={cx(
                      "group relative overflow-hidden rounded-xl border text-left bg-white/5",
                      active
                        ? "border-indigo-400 ring-2 ring-indigo-400/30"
                        : "border-white/10"
                    )}
                  >
                    {/* Thumbnail */}
                    <div className="aspect-video w-full overflow-hidden">
                      <img
                        src={thumb}
                        alt={pretty}
                        onError={(e) => (e.currentTarget.style.opacity = "0")}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    </div>

                    {/* Name bar */}
                    <div className="flex items-center justify-between px-3 py-2">
                      <div className="truncate text-sm text-white/90">
                        {pretty}
                      </div>
                      {active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] text-indigo-300">
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      ) : (
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-white/60">
                          Click to use
                        </span>
                      )}
                    </div>

                    {/* Subtle gradient overlay */}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/10" />
                  </motion.button>
                );
              })}
              {Object.keys(templates || {}).length === 0 && (
                <div className="text-xs text-white/60">
                  No templates found. Place .pptx files in backend/templates.
                </div>
              )}
            </div>
          </div>

          {/* ===================== Preview / Editor ===================== */}
          <Card
            as={motion.div}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mt-6"
          >
            <CardHeader className="flex items-center gap-2">
              <Disc3 className="h-4 w-4 text-white/60" />
              <CardTitle className="text-white/90">Preview</CardTitle>
              {/* <div className="ml-auto">
                <Button
                  variant="outline"
                  onClick={doGenerateQuiz}
                  disabled={slides.length === 0 || quizBusy || busy}
                >
                  {quizBusy ? "Generating…" : "Generate Quiz"}
                </Button>
              </div> */}
            </CardHeader>
            <CardContent>
              {slides.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-8 text-center text-sm text-white/60"
                >
                  No slides yet. Generate first.
                </motion.div>
              ) : (
                <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {slides.map((s, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.02 * i }}
                      className="rounded-xl border border-white/10 bg-white/5 p-4"
                    >
                      <div className="mb-3 flex items-center gap-2">
                        <span className="grid h-6 w-6 flex-shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold">
                          {i + 1}
                        </span>
                        <Input
                          value={s.title || ""}
                          onChange={(e) => updateTitle(i, e.target.value)}
                          placeholder={`Slide ${i + 1} title`}
                          className="bg-white/5"
                        />
                        <Button
                          variant="ghost"
                          className="flex-shrink-0 text-rose-400/80 hover:text-rose-400"
                          title="Delete slide"
                          onClick={() => removeSlide(i)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <ul className="space-y-2">
                        {(s.bullets || []).map((b, j) => (
                          <li key={j} className="flex items-center gap-2">
                            <span className="select-none text-white/50">•</span>
                            <Input
                              value={Array.isArray(b) ? b[0] : b}
                              onChange={(e) =>
                                updateBullet(i, j, e.target.value)
                              }
                              placeholder="Bullet text"
                              className="bg-white/5"
                            />
                            <Button
                              variant="ghost"
                              className="text-rose-300/90"
                              onClick={() => removeBullet(i, j)}
                            >
                              remove
                            </Button>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex items-center justify-between">
                        <Button variant="outline" onClick={() => addBullet(i)}>
                          + bullet
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div className="mt-4 flex justify-center">
                  <Button variant="outline" className="gap-2" onClick={addSlide}>
                    <PlusCircle className="h-4 w-4" /> Add Slide
                  </Button>
                </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* ===================== Flashcards ===================== */}

          <Card
            as={motion.div}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {/* <CardHeader>
                <CardTitle className="text-white/90">Flashcards</CardTitle>
              </CardHeader> */}
            <CardHeader className="flex items-center gap-2">
              <Disc3 className="h-4 w-4 text-white/60" />
              <CardTitle className="text-white/90">Flashcards</CardTitle>
              <div className="ml-auto">
                <Button
                  variant="outline"
                  onClick={doGenerateQuiz}
                  disabled={slides.length === 0 || quizBusy || busy}
                >
                  {quizBusy ? "Generating…" : "Generate Quiz"}
                </Button>
              </div>
            </CardHeader>
            {quizItems.length > 0 && (
              <CardContent>
                <Flashcards items={quizItems} />
              </CardContent>
            )}
          </Card>

          {/* ===================== Export ===================== */}
          <Card>
            <CardHeader>
              <CardTitle className="text-white/90">Export</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="grid grid-cols-3 gap-3">
                <Button variant="outline" className="gap-2 border-indigo-400/40 text-indigo-300">
                  <FileDown className="h-4 w-4" /> .PPTX
                </Button>
                <Button variant="outline" className="gap-2 opacity-40 cursor-not-allowed" disabled title="Coming soon">
                  <MonitorPlay className="h-4 w-4" /> Reveal.js
                </Button>
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={doPdfExport}
                  disabled={!canExport || busy}
                >
                  <FileText className="h-4 w-4" /> PDF
                </Button>
              </div>
              <div className="flex-1" />
              <Button
                onClick={doExport}
                disabled={!canExport || busy}
                className="px-6 bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
              >
                Export
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* toast */}
      <AnimatePresence>
        {status && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-4 py-2 text-sm text-white backdrop-blur"
          >
            {status}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// import React, { useEffect, useMemo, useRef, useState } from "react";
// import { motion, AnimatePresence } from "framer-motion";
// import {
//   Upload,
//   ChevronRight,
//   FileDown,
//   MonitorPlay,
//   FileText,
//   Disc3,
//   Check,
// } from "lucide-react";
// import Waveform from "./components/ui/Waveform";

// import {
//   listTemplates,
//   generateDeck,
//   exportPptx,
//   generateAndExport,
// } from "./api";

// import { Button } from "./components/ui/button";
// import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";
// import { Input } from "./components/ui/input";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "./components/ui/select";
// import { Badge } from "./components/ui/badge";
// import { Separator } from "./components/ui/separator";
// import { Progress } from "./components/ui/progress";
// import { generateQuiz } from "./api";
// import Flashcards from "./components/Flashcards";

// const cx = (...xs) => xs.filter(Boolean).join(" ");

// function UploadAudio({ onPick, className = "" }) {
//   const ref = useRef(null);
//   return (
//     <>
//       <input
//         ref={ref}
//         type="file"
//         accept="audio/*,.m4a,.mp3,.wav,.ogg"
//         className="hidden"
//         onChange={(e) => {
//           const f = e.target.files?.[0];
//           if (f) onPick(f);
//           e.target.value = ""; // allow re-pick same file
//         }}
//       />
//       <Button
//         variant="outline"
//         className={cx("gap-2", className)}
//         onClick={() => ref.current?.click()}
//       >
//         <Upload className="h-4 w-4" /> Upload Audio
//       </Button>
//     </>
//   );
// }

// export default function App() {
//   const [file, setFile] = useState(null);
//   const [lang, setLang] = useState("en");

//   const [slides, setSlides] = useState([]);
//   const [templates, setTemplates] = useState({});
//   const [template, setTemplate] = useState("");

//   const [busy, setBusy] = useState(false);
//   const [status, setStatus] = useState("");
//   const [usedModel, setUsedModel] = useState("");
//   const [progress, setProgress] = useState(0);

//   const canExport = useMemo(
//     () => slides.length > 0 && template,
//     [slides, template]
//   );

//   // load templates
//   useEffect(() => {
//     (async () => {
//       try {
//         const t = await listTemplates(); // {key: path}
//         setTemplates(t || {});
//         const first = Object.keys(t || {})[0];
//         if (first) setTemplate(first);
//       } catch (e) {
//         setStatus("Templates error: " + (e.message || e));
//       }
//     })();
//   }, []);

//   // downloader
//   const aRef = useRef(null);
//   const download = (blob, filename) => {
//     if (!aRef.current) {
//       aRef.current = document.createElement("a");
//       document.body.appendChild(aRef.current);
//     }
//     const url = URL.createObjectURL(blob);
//     aRef.current.href = url;
//     aRef.current.download = filename;
//     aRef.current.click();
//     setTimeout(() => URL.revokeObjectURL(url), 900);
//   };

//   // helpers for backend params
//   // backend expects: include_cover (True = can overwrite slide 1, False = preserve it)
//   const include_cover = false;
//   const include_closing = false;

//   // actions
//   const doGenerate = async () => {
//     if (!file) return;
//     try {
//       setBusy(true);
//       setStatus("Transcribing & summarizing…");
//       setProgress(20);
//       const { slides: out, usedModel } = await generateDeck(file, lang);
//       const normalized = (out || []).map((s) => ({
//         title: s.title || "",
//         bullets: Array.isArray(s.bullets) ? s.bullets : [],
//       }));
//       setSlides(normalized);
//       setUsedModel(usedModel);
//       setProgress(100);
//       setStatus(
//         `Generated ${normalized.length} slides${
//           usedModel ? " · " + usedModel : ""
//         }`
//       );
//       setTimeout(() => setProgress(0), 700);
//     } catch (e) {
//       setStatus("Generate error: " + (e.message || e));
//       setProgress(0);
//     } finally {
//       setBusy(false);
//     }
//   };

//   const doExport = async () => {
//     if (!canExport) return;
//     try {
//       setBusy(true);
//       setStatus("Exporting PPTX…");
//       const blob = await exportPptx({
//         slides,
//         template,
//         include_cover,
//         include_closing,
//       });
//       download(blob, "LucidDeck.pptx");
//       setStatus("Downloaded LucidDeck.pptx");
//     } catch (e) {
//       setStatus("Export error: " + (e.message || e));
//     } finally {
//       setBusy(false);
//     }
//   };

//   const doOneClick = async () => {
//     if (!file || !template) return;
//     try {
//       setBusy(true);
//       setStatus("Generating & exporting…");
//       const { blob, usedModel } = await generateAndExport({
//         file,
//         template,
//         lang,
//         include_cover,
//         include_closing,
//       });
//       setUsedModel(usedModel);
//       download(blob, "LucidDeck.pptx");
//       setStatus(
//         `Downloaded LucidDeck.pptx${usedModel ? " · " + usedModel : ""}`
//       );
//     } catch (e) {
//       setStatus("One-click error: " + (e.message || e));
//     } finally {
//       setBusy(false);
//     }
//   };

//   // editor
//   const updateTitle = (i, title) =>
//     setSlides((prev) => prev.map((s, k) => (k === i ? { ...s, title } : s)));
//   const updateBullet = (i, j, txt) =>
//     setSlides((prev) =>
//       prev.map((s, k) =>
//         k === i
//           ? {
//               ...s,
//               bullets: (s.bullets || []).map((b, m) => (m === j ? txt : b)),
//             }
//           : s
//       )
//     );
//   const addBullet = (i) =>
//     setSlides((prev) =>
//       prev.map((s, k) =>
//         k === i ? { ...s, bullets: [...(s.bullets || []), ""] } : s
//       )
//     );
//   const removeBullet = (i, j) =>
//     setSlides((prev) =>
//       prev.map((s, k) =>
//         k === i
//           ? { ...s, bullets: (s.bullets || []).filter((_, m) => m !== j) }
//           : s
//       )
//     );

//   // thumbnail helper (served from /public/thumbnails/<key>.png)
//   const thumbFor = (key) => `/thumbnails/${key}.png`;

//   return (
//     <div className="min-h-screen bg-[#0b1020] text-white">
//       {/* soft glow */}
//       <div className="pointer-events-none fixed inset-0 -z-10">
//         <div className="absolute -top-28 -left-20 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
//         <div className="absolute top-40 -right-10 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
//       </div>

//       {/* top bar */}
//       <div className="sticky top-0 z-20 border-b border-white/10 bg-[#0b1020]/70 backdrop-blur">
//         <div className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-3">
//           <div className="flex items-center gap-3">
//             <div className="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-xs font-bold">
//               LD
//             </div>
//             <div className="text-sm font-semibold">LucidDeck</div>
//           </div>
//           <div className="ml-4 text-sm text-white/60">Voice → Slides</div>
//           <div className="ml-auto flex items-center gap-3">
//             <Badge>{usedModel || "model"}</Badge>
//             <div className="hidden items-center gap-2 md:flex">
//               <span className="text-xs text-white/60">Lang</span>
//               <Input
//                 value={lang}
//                 onChange={(e) => setLang(e.target.value)}
//                 className="h-8 w-20"
//               />
//             </div>
//             <Button
//               onClick={doOneClick}
//               disabled={!file || !template || busy}
//               className="ml-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
//             >
//               One-Click PPTX
//             </Button>
//           </div>
//         </div>
//         {progress > 0 && (
//           <div className="mx-auto max-w-7xl px-6 pb-2">
//             <Progress value={progress} />
//           </div>
//         )}
//       </div>

//       {/* layout */}
//       <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
//         {/* left sidebar */}
//         <div className="space-y-4 lg:col-span-3">
//           <Card>
//             <CardHeader>
//               <CardTitle className="text-white/90">Workflow</CardTitle>
//             </CardHeader>
//             <CardContent className="space-y-2 text-sm text-white/80">
//               <div className="flex items-center gap-2">
//                 <Upload className="h-4 w-4 opacity-60" /> Upload
//               </div>
//               <div className="flex items-center gap-2">
//                 <FileDown className="h-4 w-4 opacity-60" /> Export
//               </div>
//               <Separator className="my-3 bg-white/10" />
//               <div className="text-xs text-white/60">
//                 1) Upload audio • 2) Choose template • 3) Generate • 4) Edit •
//                 5) Export
//               </div>
//             </CardContent>
//           </Card>
//         </div>

//         {/* main column */}
//         <div className="space-y-6 lg:col-span-9">
//           {/* hero */}
//           <Card className="overflow-hidden">
//             <CardContent className="flex flex-col gap-4 bg-gradient-to-br from-[#121a36] via-[#0f1530] to-[#0b1020] p-6 md:flex-row md:items-center md:justify-between">
//               <div>
//                 <div className="text-4xl font-semibold">
//                   Turn your voice into slides in minutes.
//                 </div>
//                 <div className="mt-2 text-sm text-white/70">
//                   Upload audio → choose template → review → export .pptx
//                 </div>
//                 <button className="mt-4 inline-flex items-center gap-2 text-sm text-white/80 hover:underline">
//                   <ChevronRight className="h-4 w-4 opacity-80" /> Watch Demo
//                 </button>
//               </div>
//               <div className="flex items-center gap-3">
//                 <UploadAudio onPick={setFile} />
//                 <Button
//                   onClick={doGenerate}
//                   disabled={!file || busy}
//                   className="bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
//                 >
//                   {busy ? "Working…" : "Generate slides"}
//                 </Button>
//               </div>
//             </CardContent>
//           </Card>

//           {/* ===================== Upload ===================== */}
//           <Card
//             as={motion.div}
//             initial={{ opacity: 0, y: 8 }}
//             animate={{ opacity: 1, y: 0 }}
//             transition={{ duration: 0.35 }}
//           >
//             <CardHeader>
//               <CardTitle className="text-white/90">Upload</CardTitle>
//             </CardHeader>
//             <CardContent>
//               <div className="rounded-xl border border-white/10 bg-white/5 p-4">
//                 <div className="text-sm text-white/80">
//                   {file ? file.name : "No file chosen"}
//                 </div>

//                 {/* Waveform preview */}
//                 {file ? (
//                   <Waveform
//                     key={file?.lastModified ?? file?.name}
//                     file={file}
//                     height={64}
//                   />
//                 ) : (
//                   <div className="mt-3 h-16 w-full rounded-lg bg-gradient-to-r from-white/10 via-white/5 to-white/10" />
//                 )}

//                 <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
//                   <div>
//                     <div className="mb-1 text-[11px] text-white/60">
//                       Language
//                     </div>
//                     <Select value={lang} onValueChange={setLang}>
//                       <SelectTrigger className="h-9 w-full">
//                         <SelectValue placeholder="Select language" />
//                       </SelectTrigger>
//                       <SelectContent>
//                         <SelectItem value="en">English</SelectItem>
//                         {/* <SelectItem value="es">Spanish</SelectItem>
//                         <SelectItem value="hi">Hindi</SelectItem> */}
//                       </SelectContent>
//                     </Select>
//                   </div>
//                   <div className="flex items-end justify-end">
//                     <Button
//                       onClick={doGenerate}
//                       disabled={!file || busy}
//                       className="w-full sm:w-auto"
//                     >
//                       Generate
//                     </Button>
//                   </div>
//                 </div>

//                 <div className="mt-3 flex items-center justify-between text-xs">
//                   <span className="inline-flex items-center gap-2 text-white/60">
//                     {busy ? "Working…" : "Transcribing"}
//                   </span>
//                 </div>
//               </div>
//             </CardContent>
//           </Card>

//           {/* ===================== Templates (moved below upload) ===================== */}
//           <div className="mt-2">
//             <div className="mb-3 flex items-center justify-between">
//               <h3 className="text-white/80 text-lg">Choose template</h3>
//               <span className="text-xs text-white/50">
//                 Click to select • thumbnails are previews
//               </span>
//             </div>

//             <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
//               {Object.entries(templates || {}).map(([key, absPath], idx) => {
//                 const active = template === key;
//                 const pretty = key.replace(/_/g, " ");
//                 const thumb = thumbFor(key);

//                 return (
//                   <motion.button
//                     key={key}
//                     onClick={() => setTemplate(key)}
//                     initial={{ opacity: 0, y: 10 }}
//                     animate={{ opacity: 1, y: 0 }}
//                     transition={{ delay: 0.03 * idx, duration: 0.25 }}
//                     whileHover={{ scale: 1.015 }}
//                     whileTap={{ scale: 0.985 }}
//                     className={cx(
//                       "group relative overflow-hidden rounded-xl border text-left bg-white/5",
//                       active
//                         ? "border-indigo-400 ring-2 ring-indigo-400/30"
//                         : "border-white/10"
//                     )}
//                   >
//                     {/* Thumbnail */}
//                     <div className="aspect-video w-full overflow-hidden">
//                       <img
//                         src={thumb}
//                         alt={pretty}
//                         onError={(e) => (e.currentTarget.style.opacity = "0")}
//                         className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
//                         loading="lazy"
//                       />
//                     </div>

//                     {/* Name bar */}
//                     <div className="flex items-center justify-between px-3 py-2">
//                       <div className="truncate text-sm text-white/90">
//                         {pretty}
//                       </div>
//                       {active ? (
//                         <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] text-indigo-300">
//                           <Check className="h-3 w-3" /> Selected
//                         </span>
//                       ) : (
//                         <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-white/60">
//                           Click to use
//                         </span>
//                       )}
//                     </div>

//                     {/* Subtle gradient overlay */}
//                     <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/10" />
//                   </motion.button>
//                 );
//               })}
//               {Object.keys(templates || {}).length === 0 && (
//                 <div className="text-xs text-white/60">
//                   No templates found. Place .pptx files in backend/templates.
//                 </div>
//               )}
//             </div>
//           </div>

//           {/* ===================== Preview / Editor ===================== */}
//           <Card
//             as={motion.div}
//             initial={{ opacity: 0, y: 8 }}
//             animate={{ opacity: 1, y: 0 }}
//             transition={{ duration: 0.35 }}
//             className="mt-6"
//           >
//             <CardHeader className="flex items-center gap-2">
//               <Disc3 className="h-4 w-4 text-white/60" />
//               <CardTitle className="text-white/90">Preview</CardTitle>
//             </CardHeader>
//             <CardContent>
//               {slides.length === 0 ? (
//                 <motion.div
//                   initial={{ opacity: 0 }}
//                   animate={{ opacity: 1 }}
//                   className="py-8 text-center text-sm text-white/60"
//                 >
//                   No slides yet. Generate first.
//                 </motion.div>
//               ) : (
//                 <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
//                   {slides.map((s, i) => (
//                     <motion.div
//                       key={i}
//                       initial={{ opacity: 0, y: 8 }}
//                       animate={{ opacity: 1, y: 0 }}
//                       transition={{ delay: 0.02 * i }}
//                       className="rounded-xl border border-white/10 bg-white/5 p-4"
//                     >
//                       <div className="mb-3 flex items-center gap-2">
//                         <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs font-bold">
//                           {i + 1}
//                         </span>
//                         <Input
//                           value={s.title || ""}
//                           onChange={(e) => updateTitle(i, e.target.value)}
//                           placeholder={`Slide ${i + 1} title`}
//                           className="bg-white/5"
//                         />
//                       </div>
//                       <ul className="space-y-2">
//                         {(s.bullets || []).map((b, j) => (
//                           <li key={j} className="flex items-center gap-2">
//                             <span className="select-none text-white/50">•</span>
//                             <Input
//                               value={Array.isArray(b) ? b[0] : b}
//                               onChange={(e) =>
//                                 updateBullet(i, j, e.target.value)
//                               }
//                               placeholder="Bullet text"
//                               className="bg-white/5"
//                             />
//                             <Button
//                               variant="ghost"
//                               className="text-rose-300/90"
//                               onClick={() => removeBullet(i, j)}
//                             >
//                               remove
//                             </Button>
//                           </li>
//                         ))}
//                       </ul>
//                       <div className="mt-3 flex items-center justify-between">
//                         <Button variant="outline" onClick={() => addBullet(i)}>
//                           + bullet
//                         </Button>
//                         {/* Per-slide actions could go here */}
//                       </div>
//                     </motion.div>
//                   ))}
//                 </div>
//               )}
//             </CardContent>
//           </Card>

//           {/* ===================== Export ===================== */}
//           <Card>
//             <CardHeader>
//               <CardTitle className="text-white/90">Export</CardTitle>
//             </CardHeader>
//             <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
//               <div className="grid grid-cols-3 gap-3">
//                 <Button variant="outline" className="gap-2">
//                   <FileDown className="h-4 w-4" /> .PPTX
//                 </Button>
//                 <Button variant="outline" className="gap-2">
//                   <MonitorPlay className="h-4 w-4" /> Reveal.js
//                 </Button>
//                 <Button variant="outline" className="gap-2">
//                   <FileText className="h-4 w-4" /> PDF
//                 </Button>
//               </div>
//               <div className="flex-1" />
//               <Button
//                 onClick={doExport}
//                 disabled={!canExport || busy}
//                 className="px-6 bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500"
//               >
//                 Export
//               </Button>
//             </CardContent>
//           </Card>
//         </div>
//       </div>

//       {/* toast */}
//       <AnimatePresence>
//         {status && (
//           <motion.div
//             initial={{ y: 24, opacity: 0 }}
//             animate={{ y: 0, opacity: 1 }}
//             exit={{ y: 24, opacity: 0 }}
//             className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-4 py-2 text-sm text-white backdrop-blur"
//           >
//             {status}
//           </motion.div>
//         )}
//       </AnimatePresence>
//     </div>
//   );
// }

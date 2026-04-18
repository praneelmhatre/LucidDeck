//////////////// OLD_UI
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  listTemplates,
  generateDeck,
  exportPptx,
  generateAndExport,
} from "./api";

// -----------------------------------------------------------------------------
// Minimal UI primitives (no shadcn, no alias). Pure Tailwind classes.
// -----------------------------------------------------------------------------
const cx = (...xs) => xs.filter(Boolean).join(" ");

function Button({
  variant = "solid",
  size = "md",
  className = "",
  children,
  ...props
}) {
  const base =
    "inline-flex items-center justify-center rounded-md font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors";
  const sizes = {
    sm: "px-2.5 py-1.5 text-xs",
    md: "px-3 py-2 text-sm",
    lg: "px-4 py-2.5 text-sm",
  };
  const variants = {
    solid: "bg-slate-900 text-white hover:bg-slate-800",
    outline: "border border-slate-300 text-slate-900 hover:bg-slate-50",
    ghost: "text-slate-700 hover:bg-slate-100",
    primary: "bg-blue-600 text-white hover:bg-blue-500",
    success: "bg-emerald-600 text-white hover:bg-emerald-500",
  };
  return (
    <button
      className={cx(base, sizes[size], variants[variant] || variant, className)}
      {...props}
    >
      {children}
    </button>
  );
}

function Card({ className = "", children }) {
  return (
    <div
      className={cx(
        "rounded-2xl border border-slate-200 bg-white shadow-sm",
        className
      )}
    >
      {children}
    </div>
  );
}
function CardHeader({ className = "", children }) {
  return (
    <div className={cx("px-5 py-4 border-b border-slate-100", className)}>
      {children}
    </div>
  );
}
function CardTitle({ className = "", children }) {
  return (
    <h3 className={cx("text-base font-semibold text-slate-900", className)}>
      {children}
    </h3>
  );
}
function CardContent({ className = "", children }) {
  return <div className={cx("p-5", className)}>{children}</div>;
}

function Input({ className = "", ...props }) {
  return (
    <input
      className={cx(
        "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 placeholder-slate-400",
        "focus:outline-none focus:ring-2 focus:ring-slate-200",
        className
      )}
      {...props}
    />
  );
}

function Textarea({ className = "", rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cx(
        "w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400",
        "focus:outline-none focus:ring-2 focus:ring-slate-200",
        className
      )}
      {...props}
    />
  );
}

function Switch({ checked, onChange }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <div className="peer h-5 w-9 rounded-full bg-slate-300 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:bg-slate-900 peer-checked:after:translate-x-4" />
    </label>
  );
}

function Badge({ children }) {
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
      {children}
    </span>
  );
}

function Separator({ vertical = false, className = "" }) {
  return (
    <div
      className={cx(
        vertical ? "w-px h-5" : "h-px w-full",
        "bg-slate-200",
        className
      )}
    />
  );
}

function Progress({ value = 0 }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
      <div
        className="h-full bg-slate-900 transition-all"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// Main App
// -----------------------------------------------------------------------------
export default function App() {
  const [file, setFile] = useState(null);
  const [lang, setLang] = useState("en");
  const [slides, setSlides] = useState([]);
  const [templates, setTemplates] = useState({});
  const [template, setTemplate] = useState("");
  const [includeCover, setIncludeCover] = useState(true);
  const [includeClosing, setIncludeClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [usedModel, setUsedModel] = useState("");
  const [step, setStep] = useState(0); // 0 Upload, 1 Review, 2 Export
  const [progress, setProgress] = useState(0);

  const canExport = useMemo(
    () => slides.length > 0 && template,
    [slides, template]
  );

  // Load template list
  useEffect(() => {
    (async () => {
      try {
        const t = await listTemplates();
        setTemplates(t || {});
        const first = Object.keys(t || {})[0];
        if (first) setTemplate(first);
      } catch (e) {
        setStatus(`Templates error: ${e.message || e}`);
      }
    })();
  }, []);

  // Helpers to download files
  const aRef = useRef(null);
  const download = (blob, filename) => {
    if (!aRef.current) {
      aRef.current = document.createElement("a");
      aRef.current.style.display = "none";
      document.body.appendChild(aRef.current);
    }
    const url = URL.createObjectURL(blob);
    aRef.current.href = url;
    aRef.current.download = filename;
    aRef.current.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // Actions
  const doGenerate = async () => {
    if (!file) return;
    try {
      setBusy(true);
      setStep(0);
      setStatus("Transcribing & summarizing…");
      setProgress(20);
      const { slides: out, usedModel } = await generateDeck(file, lang);
      setProgress(80);
      const norm = (out || []).map((s) => ({
        title: s.title || "",
        bullets: Array.isArray(s.bullets) ? s.bullets : [],
      }));
      setSlides(norm);
      setUsedModel(usedModel);
      setStatus(
        `Generated ${norm.length} slides. Model: ${usedModel || "n/a"}`
      );
      setProgress(100);
      setStep(1);
    } catch (e) {
      setStatus(`Generate error: ${e.message || e}`);
      setProgress(0);
    } finally {
      setBusy(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const doExport = async () => {
    if (!canExport) return;
    try {
      setBusy(true);
      setStatus("Exporting PPTX…");
      const blob = await exportPptx({
        slides,
        template,
        include_cover: includeCover,
        include_closing: includeClosing,
      });
      download(blob, "LucidDeck.pptx");
      setStatus("Downloaded LucidDeck.pptx");
      setStep(2);
    } catch (e) {
      setStatus(`Export error: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const doOneClick = async () => {
    if (!file || !template) return;
    try {
      setBusy(true);
      setStatus("Generating & exporting…");
      const { blob, usedModel } = await generateAndExport({
        file,
        template,
        lang,
        include_cover: includeCover,
        include_closing: includeClosing,
      });
      setUsedModel(usedModel);
      download(blob, "LucidDeck.pptx");
      setStatus(`Downloaded LucidDeck.pptx. Model: ${usedModel || "n/a"}`);
      setStep(2);
    } catch (e) {
      setStatus(`One‑click error: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  // Editing helpers
  const updateTitle = (i, title) =>
    setSlides((prev) =>
      prev.map((s, idx) => (idx === i ? { ...s, title } : s))
    );
  const updateBullet = (i, j, text) =>
    setSlides((prev) =>
      prev.map((s, idx) =>
        idx !== i
          ? s
          : {
              ...s,
              bullets: (s.bullets || []).map((b, k) => (k === j ? text : b)),
            }
      )
    );
  const addBullet = (i) =>
    setSlides((prev) =>
      prev.map((s, idx) =>
        idx === i ? { ...s, bullets: [...(s.bullets || []), ""] } : s
      )
    );
  const removeBullet = (i, j) =>
    setSlides((prev) =>
      prev.map((s, idx) =>
        idx !== i
          ? s
          : { ...s, bullets: (s.bullets || []).filter((_, k) => k !== j) }
      )
    );

  // ---------------------------------------------------------------------------
  // UI
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 text-slate-900">
      {/* Top bar */}
      <div className="sticky top-0 z-20 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-slate-900 text-white">
              LD
            </div>
            <div className="text-base font-semibold">LucidDeck</div>
            <Badge>Voice → Slides</Badge>
          </div>
          <Separator vertical className="mx-3" />
          <div className="hidden items-center gap-2 md:flex">
            <span className="text-xs text-slate-500">Lang</span>
            <Input
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="h-8 w-20"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Badge>{usedModel || "model: —"}</Badge>
            <Button
              onClick={doOneClick}
              disabled={!file || !template || busy}
              className="ml-2"
              variant="primary"
            >
              One‑Click PPTX
            </Button>
          </div>
        </div>
        {progress > 0 && (
          <div className="mx-auto max-w-7xl px-4 pb-2">
            <Progress value={progress} />
          </div>
        )}
      </div>

      {/* Content grid */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Sidebar */}
        <div className="lg:col-span-3 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Workflow</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2 text-sm">
                <li
                  className={cx(
                    "flex items-center gap-2",
                    step === 0 && "font-semibold"
                  )}
                >
                  ① Upload
                </li>
                <li
                  className={cx(
                    "flex items-center gap-2",
                    step === 1 && "font-semibold"
                  )}
                >
                  ② Review
                </li>
                <li
                  className={cx(
                    "flex items-center gap-2",
                    step === 2 && "font-semibold"
                  )}
                >
                  ③ Export
                </li>
              </ol>
              <Separator className="my-4" />
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span>Replace cover text</span>
                  <Switch checked={includeCover} onChange={setIncludeCover} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Add closing slide</span>
                  <Switch
                    checked={includeClosing}
                    onChange={setIncludeClosing}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Templates</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {Object.keys(templates).length === 0 && (
                  <div className="text-xs text-slate-500">
                    No templates found
                  </div>
                )}
                {Object.keys(templates).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTemplate(k)}
                    className={cx(
                      "rounded-xl border px-3 py-2 text-left",
                      template === k
                        ? "border-slate-900 bg-slate-900/5"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <div className="text-xs font-medium">
                      {k.replaceAll("_", " ")}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
                      {(templates[k] || "").split("/").slice(-1)[0]}
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main area */}
        <div className="lg:col-span-9 space-y-6">
          {/* Hero */}
          <Card className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
            <CardContent className="flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-2xl font-semibold">
                  Turn your voice into slides in minutes.
                </div>
                <div className="mt-1 text-sm text-slate-300">
                  Upload audio → review slides → export to .pptx
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="text-sm file:mr-3 file:rounded-md file:border file:border-slate-600 file:bg-slate-800 file:px-3 file:py-1.5 file:text-sm file:text-white"
                />
                <Button
                  onClick={doGenerate}
                  disabled={!file || busy}
                  variant="success"
                >
                  {busy ? "Working…" : "Generate slides"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Review editor */}
          <Card>
            <CardHeader>
              <CardTitle>
                Review & edit ({slides.length} slide
                {slides.length === 1 ? "" : "s"})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {slides.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No slides yet. Upload audio and click <b>Generate slides</b>.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {slides.map((s, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="mb-3 flex items-center gap-2">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">
                          {i + 1}
                        </span>
                        <Input
                          value={s.title || ""}
                          onChange={(e) => updateTitle(i, e.target.value)}
                          placeholder="Slide title"
                        />
                      </div>
                      <ul className="space-y-2">
                        {(s.bullets || []).map((b, j) => (
                          <li key={j} className="flex items-center gap-2">
                            <span className="select-none text-slate-400">
                              •
                            </span>
                            <Input
                              value={Array.isArray(b) ? b[0] : b}
                              onChange={(e) =>
                                updateBullet(i, j, e.target.value)
                              }
                              placeholder="Bullet text"
                            />
                            <Button
                              variant="ghost"
                              className="text-red-600"
                              onClick={() => removeBullet(i, j)}
                            >
                              remove
                            </Button>
                          </li>
                        ))}
                      </ul>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => addBullet(i)}
                      >
                        + bullet
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Export panel */}
          <Card>
            <CardHeader>
              <CardTitle>Export</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="grid grid-cols-2 gap-2 md:w-2/3">
                {Object.keys(templates).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTemplate(k)}
                    className={cx(
                      "rounded-xl border p-3 text-left",
                      template === k
                        ? "border-slate-900 bg-slate-900/5"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <div className="text-xs font-medium">
                      {k.replaceAll("_", " ")}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
                      {(templates[k] || "").split("/").slice(-1)[0]}
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-3 md:w-1/3">
                <div className="flex items-center justify-between text-sm">
                  <span>Replace cover text</span>
                  <Switch checked={includeCover} onChange={setIncludeCover} />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>Add closing slide</span>
                  <Switch
                    checked={includeClosing}
                    onChange={setIncludeClosing}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={doExport}
                    disabled={!canExport || busy}
                    className="w-full"
                    variant="primary"
                  >
                    Download .pptx
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Status toast */}
      {status && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow">
          {status}
        </div>
      )}
    </div>
  );
}

////////////////////////
// import React, { useEffect, useMemo, useRef, useState } from "react";
// import {
//   listTemplates,
//   generateDeck,
//   exportPptx,
//   generateAndExport,
// } from "./api";

// const useDownload = () => {
//   const aRef = useRef(null);
//   return (blob, filename) => {
//     if (!aRef.current) {
//       aRef.current = document.createElement("a");
//       aRef.current.style.display = "none";
//       document.body.appendChild(aRef.current);
//     }
//     const url = URL.createObjectURL(blob);
//     aRef.current.href = url;
//     aRef.current.download = filename;
//     aRef.current.click();
//     URL.revokeObjectURL(url);
//   };
// };

// // tiny helper
// const cx = (...xs) => xs.filter(Boolean).join(" ");

// export default function App() {
//   const [file, setFile] = useState(null);
//   const [lang, setLang] = useState("en");
//   const [slides, setSlides] = useState([]);
//   const [templates, setTemplates] = useState({});
//   const [template, setTemplate] = useState("");
//   const [includeCover, setIncludeCover] = useState(true); // true = replace cover text; false = preserve cover, start from slide 2
//   const [includeClosing, setIncludeClosing] = useState(false);
//   const [busy, setBusy] = useState(false);
//   const [status, setStatus] = useState("");

//   const download = useDownload();
//   const canExport = useMemo(
//     () => slides.length > 0 && template,
//     [slides, template]
//   );

//   // load templates on mount
//   useEffect(() => {
//     (async () => {
//       try {
//         const t = await listTemplates();
//         setTemplates(t);
//         const first = Object.keys(t)[0];
//         if (first) setTemplate(first);
//       } catch (e) {
//         setStatus(`Templates error: ${e.message || e}`);
//       }
//     })();
//   }, []);

//   // slide editing helpers
//   const updateTitle = (i, title) =>
//     setSlides((prev) =>
//       prev.map((s, idx) => (idx === i ? { ...s, title } : s))
//     );

//   const updateBullet = (i, j, text) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx !== i
//           ? s
//           : { ...s, bullets: s.bullets.map((b, k) => (k === j ? text : b)) }
//       )
//     );

//   const addBullet = (i) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx === i ? { ...s, bullets: [...(s.bullets || []), ""] } : s
//       )
//     );

//   const removeBullet = (i, j) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx !== i ? s : { ...s, bullets: s.bullets.filter((_, k) => k !== j) }
//       )
//     );

//   // simple nesting: transform bullet j into a sub-bullet under j-1
//   const indentBullet = (i, j) =>
//     setSlides((prev) =>
//       prev.map((s, idx) => {
//         if (idx !== i) return s;
//         const bs = [...(s.bullets || [])];
//         if (j <= 0) return s;
//         const parent = bs[j - 1];
//         const child = bs[j];
//         // Normalize parent to array form: ["Parent", "child1", ...]
//         const parentArr = Array.isArray(parent)
//           ? parent
//           : [String(parent || "").trim()].filter(Boolean);
//         const childText = Array.isArray(child)
//           ? child[0]
//           : String(child || "").trim();
//         const newParent = [...parentArr, childText].filter(Boolean);
//         const newBullets = [...bs];
//         newBullets[j - 1] = newParent;
//         newBullets.splice(j, 1);
//         return { ...s, bullets: newBullets };
//       })
//     );

//   // outdent: if bullet j is an array, pop last to its own line
//   const outdentBullet = (i, j) =>
//     setSlides((prev) =>
//       prev.map((s, idx) => {
//         if (idx !== i) return s;
//         const bs = [...(s.bullets || [])];
//         const b = bs[j];
//         if (!Array.isArray(b) || b.length <= 1) return s;
//         const parent = b.slice(0, -1);
//         const child = b[b.length - 1];
//         const newBullets = [...bs];
//         newBullets[j] = parent;
//         newBullets.splice(j + 1, 0, child);
//         return { ...s, bullets: newBullets };
//       })
//     );

//   // actions
//   // const doGenerate = async () => {
//   //   if (!file) return;
//   //   try {
//   //     setBusy(true);
//   //     setStatus("Transcribing & summarizing…");
//   //     const out = await generateDeck(file, lang);
//   //     // Normalize bullets to string[] for UI (arrays are kept as-is for nesting)
//   //     const norm = (out || []).map((s) => ({
//   //       title: s.title || "",
//   //       bullets: Array.isArray(s.bullets) ? s.bullets : [],
//   //     }));
//   //     setSlides(norm);
//   //     setStatus(`Generated ${norm.length} slides.`);
//   //   } catch (e) {
//   //     setStatus(`Generate error: ${e.message || e}`);
//   //   } finally {
//   //     setBusy(false);
//   //   }
//   // };
//   const doGenerate = async () => {
//     if (!file) return;
//     try {
//       setBusy(true);
//       setStatus("Transcribing & summarizing…");
//       const { slides: out, usedModel } = await generateDeck(file, lang);
//       const norm = (out || []).map((s) => ({
//         title: s.title || "",
//         bullets: Array.isArray(s.bullets) ? s.bullets : [],
//       }));
//       setSlides(norm);
//       setStatus(
//         `Generated ${norm.length} slides. Used: ${usedModel || "unknown"}.`
//       );
//     } catch (e) {
//       setStatus(`Generate error: ${e.message || e}`);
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
//         include_cover: includeCover, // true = replace existing cover text; false = preserve
//         include_closing: includeClosing,
//       });
//       download(blob, "LucidDeck.pptx");
//       setStatus("Downloaded LucidDeck.pptx");
//     } catch (e) {
//       setStatus(`Export error: ${e.message || e}`);
//     } finally {
//       setBusy(false);
//     }
//   };

//   // const doOneClick = async () => {
//   //   if (!file || !template) return;
//   //   try {
//   //     setBusy(true);
//   //     setStatus("Generating & exporting…");
//   //     const blob = await generateAndExport({
//   //       file,
//   //       template,
//   //       lang,
//   //       include_cover: includeCover,
//   //       include_closing: includeClosing,
//   //     });
//   //     download(blob, "LucidDeck.pptx");
//   //     setStatus("Downloaded LucidDeck.pptx");
//   //   } catch (e) {
//   //     setStatus(`One-click error: ${e.message || e}`);
//   //   } finally {
//   //     setBusy(false);
//   //   }
//   // };

//   const doOneClick = async () => {
//     if (!file || !template) return;
//     try {
//       setBusy(true);
//       setStatus("Generating & exporting…");
//       const { blob, usedModel } = await generateAndExport({
//         file,
//         template,
//         lang,
//         include_cover: includeCover,
//         include_closing: includeClosing,
//       });
//       download(blob, "LucidDeck.pptx");
//       setStatus(`Downloaded LucidDeck.pptx. Used: ${usedModel || "unknown"}.`);
//     } catch (e) {
//       setStatus(`One-click error: ${e.message || e}`);
//     } finally {
//       setBusy(false);
//     }
//   };

//   return (
//     <div className="min-h-screen bg-slate-50 text-slate-900">
//       <header className="sticky top-0 z-10 bg-white/80 backdrop-blur shadow-sm">
//         <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
//           <h1 className="text-xl font-semibold">LucidDeck</h1>
//           <span className="text-sm text-slate-500">
//             Voice → Slides (Replace-in-Place)
//           </span>

//           <div className="ml-auto flex items-center gap-3">
//             <label className="text-xs text-slate-600">Lang</label>
//             <input
//               type="text"
//               value={lang}
//               onChange={(e) => setLang(e.target.value)}
//               className="rounded border px-2 py-1 text-sm"
//               placeholder="en"
//               style={{ width: 70 }}
//             />
//             <label className="text-xs text-slate-600">Theme</label>
//             <select
//               value={template}
//               onChange={(e) => setTemplate(e.target.value)}
//               className="rounded border px-3 py-2 text-sm"
//               title="Choose template"
//             >
//               {Object.keys(templates).length === 0 && (
//                 <option value="">No templates</option>
//               )}
//               {Object.keys(templates).map((k) => (
//                 <option key={k} value={k}>
//                   {k.replaceAll("_", " ")}
//                 </option>
//               ))}
//             </select>

//             <button
//               onClick={doOneClick}
//               disabled={!canExport || busy}
//               className={cx(
//                 "rounded px-3 py-2 text-sm font-medium",
//                 canExport && !busy
//                   ? "bg-slate-900 text-white"
//                   : "bg-slate-300 text-slate-600"
//               )}
//             >
//               One-Click PPTX
//             </button>
//           </div>
//         </div>
//       </header>

//       <main className="max-w-6xl mx-auto px-4 py-6">
//         {/* Upload + options */}
//         <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 flex flex-col md:flex-row items-center justify-between gap-4">
//           <div>
//             <div className="text-lg font-semibold">Upload audio</div>
//             <div className="text-sm text-slate-600">
//               .mp3 / .wav / .m4a / .ogg
//             </div>
//             <div className="mt-2 flex items-center gap-3 text-sm">
//               <label className="inline-flex items-center gap-2">
//                 <input
//                   type="checkbox"
//                   className="accent-slate-700"
//                   checked={includeCover}
//                   onChange={(e) => setIncludeCover(e.target.checked)}
//                 />
//                 Replace cover text
//               </label>
//               <label className="inline-flex items-center gap-2">
//                 <input
//                   type="checkbox"
//                   className="accent-slate-700"
//                   checked={includeClosing}
//                   onChange={(e) => setIncludeClosing(e.target.checked)}
//                 />
//                 Add closing slide
//               </label>
//             </div>
//             <p className="text-xs text-slate-500 mt-1">
//               Tip: Uncheck “Replace cover text” to <b>preserve</b> the
//               template’s cover and start filling from slide 2.
//             </p>
//           </div>

//           <div className="flex items-center gap-3">
//             <input
//               type="file"
//               accept="audio/*"
//               onChange={(e) => setFile(e.target.files?.[0] || null)}
//               className="text-sm"
//             />
//             <button
//               onClick={doGenerate}
//               disabled={!file || busy}
//               className={cx(
//                 "rounded px-3 py-2 text-sm font-medium",
//                 file && !busy
//                   ? "bg-blue-600 text-white"
//                   : "bg-slate-300 text-slate-600"
//               )}
//             >
//               {busy ? "Working…" : "Generate Slides"}
//             </button>
//             <button
//               onClick={doExport}
//               disabled={!file || busy || !template}
//               title="Audio → PPTX in one click"
//               className={cx(
//                 "rounded px-3 py-2 text-sm font-medium",
//                 file && !busy && template
//                   ? "bg-emerald-600 text-white"
//                   : "bg-slate-300 text-slate-600"
//               )}
//             >
//               Download PPTX
//             </button>
//           </div>
//         </div>

//         {status && <div className="mt-3 text-sm text-slate-700">{status}</div>}

//         {/* Slides editor with simple nesting */}
//         <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
//           {slides.map((s, i) => (
//             <div
//               key={i}
//               className="rounded-2xl bg-white border border-slate-200 shadow p-4"
//             >
//               <div className="flex items-center gap-2 mb-3">
//                 <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white text-xs font-bold">
//                   {i + 1}
//                 </span>
//                 <input
//                   value={s.title || ""}
//                   onChange={(e) => updateTitle(i, e.target.value)}
//                   placeholder="Slide title"
//                   className="flex-1 rounded border px-3 py-2 text-sm"
//                 />
//               </div>

//               <ul className="space-y-2">
//                 {(s.bullets || []).map((b, j) => (
//                   <li key={j} className="flex items-center gap-2">
//                     <span className="select-none">
//                       {Array.isArray(b) ? "•" : "•"}
//                     </span>
//                     <input
//                       value={Array.isArray(b) ? b[0] : b}
//                       onChange={(e) => {
//                         const val = e.target.value;
//                         setSlides((prev) =>
//                           prev.map((sx, idx) => {
//                             if (idx !== i) return sx;
//                             const arr = [...(sx.bullets || [])];
//                             arr[j] = Array.isArray(arr[j])
//                               ? [val, ...arr[j].slice(1)]
//                               : val;
//                             return { ...sx, bullets: arr };
//                           })
//                         );
//                       }}
//                       placeholder="Bullet text"
//                       className="flex-1 rounded border px-3 py-2 text-sm"
//                     />

//                     <button
//                       className="text-xs text-red-600 hover:underline"
//                       onClick={() => removeBullet(i, j)}
//                     >
//                       remove
//                     </button>
//                   </li>
//                 ))}

//                 {/* Render sub-bullets if any */}
//                 {(s.bullets || []).map((b, j) =>
//                   Array.isArray(b) && b.length > 1 ? (
//                     <li key={`sub-${j}`} className="ml-6">
//                       <ul className="space-y-1">
//                         {b.slice(1).map((sb, k) => (
//                           <li key={k} className="flex items-center gap-2">
//                             <span className="select-none">◦</span>
//                             <input
//                               value={sb}
//                               onChange={(e) => {
//                                 const val = e.target.value;
//                                 setSlides((prev) =>
//                                   prev.map((sx, idx) => {
//                                     if (idx !== i) return sx;
//                                     const arr = [...(sx.bullets || [])];
//                                     const parent = Array.isArray(arr[j])
//                                       ? [...arr[j]]
//                                       : [String(arr[j] || "")];
//                                     parent[k + 1] = val;
//                                     arr[j] = parent;
//                                     return { ...sx, bullets: arr };
//                                   })
//                                 );
//                               }}
//                               placeholder="Sub-bullet"
//                               className="flex-1 rounded border px-3 py-2 text-sm"
//                             />
//                           </li>
//                         ))}
//                       </ul>
//                     </li>
//                   ) : null
//                 )}
//               </ul>

//               <button
//                 onClick={() => addBullet(i)}
//                 className="mt-3 rounded border px-3 py-1.5 text-xs"
//               >
//                 + bullet
//               </button>
//             </div>
//           ))}
//         </div>

//         {slides.length === 0 && (
//           <div className="mt-10 text-center text-slate-500">
//             No slides yet. Upload audio and click <b>Generate Slides</b>, or
//             paste your own bullets above.
//           </div>
//         )}
//       </main>

//       <footer className="py-8 text-center text-xs text-slate-500">
//         Built with ❤️ for LucidDeck • Replace-in-Place export
//       </footer>
//     </div>

// import React, { useMemo, useRef, useState } from "react";
// import { generateDeck, exportPptx, generateAndExport } from "./api";

// const useDownload = () => {
//   const aRef = useRef(null);
//   return (blob, filename) => {
//     if (!aRef.current) {
//       aRef.current = document.createElement("a");
//       aRef.current.style.display = "none";
//       document.body.appendChild(aRef.current);
//     }
//     const url = URL.createObjectURL(blob);
//     aRef.current.href = url;
//     aRef.current.download = filename;
//     aRef.current.click();
//     URL.revokeObjectURL(url);
//   };
// };

// export default function App() {
//   const [file, setFile] = useState(null);
//   const [lang, setLang] = useState("en");
//   const [theme, setTheme] = useState("light");
//   const [slides, setSlides] = useState([]);
//   const [busy, setBusy] = useState(false);
//   const [status, setStatus] = useState("");

//   const download = useDownload();
//   const canExport = useMemo(() => slides.length > 0, [slides]);

//   const pickFile = (e) => setFile(e.target.files?.[0] || null);

//   const doGenerate = async () => {
//     if (!file) return;
//     try {
//       setBusy(true);
//       setStatus("Transcribing & summarizing…");
//       const out = await generateDeck(file, lang);
//       setSlides(out);
//       setStatus(`Generated ${out.length} slides.`);
//     } catch (e) {
//       setStatus(String(e.message || e));
//     } finally {
//       setBusy(false);
//     }
//   };

//   const doExport = async () => {
//     if (!canExport) return;
//     try {
//       setBusy(true);
//       setStatus("Exporting PPTX…");
//       const blob = await exportPptx(slides, theme);
//       download(blob, "LucidDeck.pptx");
//       setStatus("Downloaded LucidDeck.pptx");
//     } catch (e) {
//       setStatus(String(e.message || e));
//     } finally {
//       setBusy(false);
//     }
//   };

//   const doOneClick = async () => {
//     if (!file) return;
//     try {
//       setBusy(true);
//       setStatus("Generating & exporting…");
//       const blob = await generateAndExport(file, lang, theme);
//       download(blob, "LucidDeck.pptx");
//       setStatus("Downloaded LucidDeck.pptx");
//     } catch (e) {
//       setStatus(String(e.message || e));
//     } finally {
//       setBusy(false);
//     }
//   };

//   const updateTitle = (i, title) =>
//     setSlides((prev) =>
//       prev.map((s, idx) => (idx === i ? { ...s, title } : s))
//     );

//   const updateBullet = (i, j, text) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx === i
//           ? { ...s, bullets: s.bullets.map((b, k) => (k === j ? text : b)) }
//           : s
//       )
//     );

//   const addBullet = (i) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx === i ? { ...s, bullets: [...s.bullets, ""] } : s
//       )
//     );

//   const removeBullet = (i, j) =>
//     setSlides((prev) =>
//       prev.map((s, idx) =>
//         idx === i ? { ...s, bullets: s.bullets.filter((_, k) => k !== j) } : s
//       )
//     );

//   return (
//     <div className="min-h-screen bg-slate-50 text-slate-900">
//       <header className="bg-white shadow-sm">
//         <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
//           <h1 className="text-xl font-semibold">LucidDeck</h1>
//           <div className="ml-auto flex items-center gap-3">
//             <input
//               type="text"
//               value={lang}
//               onChange={(e) => setLang(e.target.value)}
//               className="rounded border px-2 py-1 text-sm"
//               placeholder="en"
//               title="language code"
//               style={{ width: 70 }}
//             />
//             <select
//               value={theme}
//               onChange={(e) => setTheme(e.target.value)}
//               className="rounded border px-2 py-1 text-sm"
//             >
//               <option value="light">Theme: Light</option>
//               <option value="dark">Theme: Dark</option>
//               <option value="brand">Theme: Brand</option>
//             </select>
//             <button
//               onClick={doExport}
//               disabled={!canExport || busy}
//               className={`rounded px-3 py-2 text-sm font-medium ${
//                 canExport && !busy
//                   ? "bg-slate-900 text-white"
//                   : "bg-slate-300 text-slate-600"
//               }`}
//             >
//               Download PPTX
//             </button>
//           </div>
//         </div>
//       </header>

//       <main className="max-w-6xl mx-auto px-4 py-6">
//         {/* Upload area */}
//         <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 flex flex-col md:flex-row items-center justify-between gap-4">
//           <div>
//             <div className="text-lg font-semibold">Upload audio</div>
//             <div className="text-sm text-slate-600">
//               .mp3 / .wav / .m4a / .ogg
//             </div>
//             {file && (
//               <div className="mt-1 text-sm">
//                 Selected: <b>{file.name}</b>
//               </div>
//             )}
//           </div>
//           <div className="flex items-center gap-3">
//             <input
//               type="file"
//               accept="audio/*"
//               onChange={pickFile}
//               className="text-sm"
//             />
//             <button
//               onClick={doGenerate}
//               disabled={!file || busy}
//               className={`rounded px-3 py-2 text-sm font-medium ${
//                 file && !busy
//                   ? "bg-blue-600 text-white"
//                   : "bg-slate-300 text-slate-600"
//               }`}
//             >
//               {busy ? "Working…" : "Generate Slides"}
//             </button>
//             <button
//               onClick={doOneClick}
//               disabled={!file || busy}
//               className={`rounded px-3 py-2 text-sm font-medium ${
//                 file && !busy
//                   ? "bg-emerald-600 text-white"
//                   : "bg-slate-300 text-slate-600"
//               }`}
//               title="Audio → PPTX in one click"
//             >
//               One-Click PPTX
//             </button>
//           </div>
//         </div>

//         {status && <div className="mt-3 text-sm text-slate-700">{status}</div>}

//         {/* Slides editor */}
//         <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
//           {slides.map((s, i) => (
//             <div
//               key={i}
//               className="rounded-2xl bg-white border border-slate-200 shadow p-4"
//             >
//               <input
//                 value={s.title || ""}
//                 onChange={(e) => updateTitle(i, e.target.value)}
//                 placeholder="Slide title"
//                 className="w-full rounded border px-3 py-2 text-sm mb-3"
//               />
//               <ul className="space-y-2">
//                 {(s.bullets || []).map((b, j) => (
//                   <li key={j} className="flex items-center gap-2">
//                     <span className="select-none">•</span>
//                     <input
//                       value={b}
//                       onChange={(e) => updateBullet(i, j, e.target.value)}
//                       placeholder="Bullet text"
//                       className="flex-1 rounded border px-3 py-2 text-sm"
//                     />
//                     <button
//                       onClick={() => removeBullet(i, j)}
//                       className="text-xs text-red-600 hover:underline"
//                     >
//                       remove
//                     </button>
//                   </li>
//                 ))}
//               </ul>
//               <button
//                 onClick={() => addBullet(i)}
//                 className="mt-3 rounded border px-3 py-1.5 text-xs"
//               >
//                 + bullet
//               </button>
//             </div>
//           ))}
//         </div>

//         {slides.length === 0 && (
//           <div className="mt-10 text-center text-slate-500">
//             No slides yet. Upload audio and click “Generate Slides”.
//           </div>
//         )}
//       </main>

//       <footer className="py-8 text-center text-xs text-slate-500">
//         Built with ❤️ for LucidDeck MVP
//       </footer>
//     </div>
//   );
// }

// import { useState } from 'react'
// import reactLogo from './assets/react.svg'
// import viteLogo from '/vite.svg'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <div>
//         <a href="https://vite.dev" target="_blank">
//           <img src={viteLogo} className="logo" alt="Vite logo" />
//         </a>
//         <a href="https://react.dev" target="_blank">
//           <img src={reactLogo} className="logo react" alt="React logo" />
//         </a>
//       </div>
//       <h1>Vite + React</h1>
//       <div className="card">
//         <button onClick={() => setCount((count) => count + 1)}>
//           count is {count}
//         </button>
//         <p>
//           Edit <code>src/App.jsx</code> and save to test HMR
//         </p>
//       </div>
//       <p className="read-the-docs">
//         Click on the Vite and React logos to learn more
//       </p>
//     </>
//   )
// }

// export default App

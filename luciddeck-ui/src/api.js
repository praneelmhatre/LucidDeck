// src/api.js
const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:8000";

export async function listTemplates() {
  const res = await fetch(`${SERVER_URL}/api/templates`);
  if (!res.ok) throw new Error(`Templates error: ${res.status}`);
  return res.json();
}

// export async function generateDeck(file, lang) {
//   const fd = new FormData();
//   fd.append("file", file);
//   if (lang) fd.append("lang", lang);
//   const res = await fetch(`${SERVER_URL}/api/generate-deck`, {
//     method: "POST",
//     body: fd,
//   });

//   if (res.status === 402) {
//     const j = await res.json().catch(() => ({}));
//     const msg = j?.detail || "Gemini quota exhausted";
//     const e = new Error(msg);
//     e.code = "GEMINI_QUOTA_EXCEEDED";
//     throw e;
//   }

//   if (!res.ok) throw new Error(`Generate failed: ${res.status}`);
//   const json = await res.json();
//   return Array.isArray(json) ? json : json.slides || [];
// }

export async function generateDeck(file, lang) {
  const fd = new FormData();
  fd.append("file", file);
  if (lang) fd.append("lang", lang);
  const res = await fetch(`${SERVER_URL}/api/generate-deck`, {
    method: "POST",
    body: fd,
  });

  if (!res.ok) throw new Error(`Generate failed: ${res.status}`);

  const usedModel = res.headers.get("X-Used-Summarizer") || "";
  const json = await res.json();
  const slides = Array.isArray(json) ? json : json.slides || [];
  return { slides, usedModel };
}

export async function exportPptx(
  payload /* {slides, template, include_cover, include_closing} */
) {
  const res = await fetch(`${SERVER_URL}/api/export-pptx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.status === 402) {
    const j = await res.json().catch(() => ({}));
    const e = new Error(j?.detail || "Gemini quota exhausted");
    e.code = "GEMINI_QUOTA_EXCEEDED";
    throw e;
  }

  if (!res.ok) throw new Error(`Export failed: ${res.status}`);
  return await res.blob();
}

// export async function generateAndExport({
//   file,
//   template,
//   lang,
//   include_cover,
//   include_closing,
// }) {
//   const fd = new FormData();
//   fd.append("file", file);
//   fd.append("template", template);
//   if (lang) fd.append("lang", lang);
//   fd.append("include_cover", include_cover ? "true" : "false");
//   fd.append("include_closing", include_closing ? "true" : "false");

//   const res = await fetch(`${SERVER_URL}/api/generate-and-export`, {
//     method: "POST",
//     body: fd,
//   });

//   if (res.status === 402) {
//     const j = await res.json().catch(() => ({}));
//     const e = new Error(j?.detail || "Gemini quota exhausted");
//     e.code = "GEMINI_QUOTA_EXCEEDED";
//     throw e;
//   }

//   if (!res.ok) throw new Error(`Generate+Export failed: ${res.status}`);
//   return await res.blob();
// }

export async function generateAndExport({
  file,
  template,
  lang,
  include_cover,
  include_closing,
}) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("template", template);
  if (lang) fd.append("lang", lang);
  fd.append("include_cover", include_cover ? "true" : "false");
  fd.append("include_closing", include_closing ? "true" : "false");

  const res = await fetch(`${SERVER_URL}/api/generate-and-export`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) throw new Error(`Generate+Export failed: ${res.status}`);

  const usedModel = res.headers.get("X-Used-Summarizer") || "";
  const blob = await res.blob();
  return { blob, usedModel };
}

// Old version before handling 402 errors
// const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://127.0.0.1:8000";

// export async function listTemplates() {
//   const res = await fetch(`${SERVER_URL}/api/templates`);
//   if (!res.ok) throw new Error(`Templates failed: ${res.status}`);
//   return await res.json(); // { key: abs_path, ... }
// }

// export async function generateDeck(file, lang) {
//   const fd = new FormData();
//   fd.append("file", file);
//   if (lang) fd.append("lang", lang);
//   const res = await fetch(`${SERVER_URL}/api/generate-deck`, {
//     method: "POST",
//     body: fd,
//   });
//   if (!res.ok) throw new Error(`Generate failed: ${res.status}`);
//   const json = await res.json();
//   // backend returns either {slides:[...]} or [...]
//   return Array.isArray(json) ? json : json.slides || [];
// }

// export async function exportPptx({
//   slides,
//   template,
//   include_cover,
//   include_closing,
// }) {
//   const payload = { slides, template, include_cover, include_closing };
//   const res = await fetch(`${SERVER_URL}/api/export-pptx`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify(payload),
//   });
//   if (!res.ok) {
//     const msg = await res.text().catch(() => "");
//     throw new Error(`Export failed: ${res.status} ${msg}`);
//   }
//   return await res.blob();
// }

// export async function generateAndExport({
//   file,
//   template,
//   lang,
//   include_cover,
//   include_closing,
// }) {
//   const fd = new FormData();
//   fd.append("file", file);
//   fd.append("template", template);
//   if (lang) fd.append("lang", lang);
//   fd.append("include_cover", String(include_cover));
//   fd.append("include_closing", String(include_closing));
//   const res = await fetch(`${SERVER_URL}/api/generate-and-export`, {
//     method: "POST",
//     body: fd,
//   });
//   if (!res.ok) {
//     const msg = await res.text().catch(() => "");
//     throw new Error(`Generate+Export failed: ${res.status} ${msg}`);
//   }
//   return await res.blob();
// }

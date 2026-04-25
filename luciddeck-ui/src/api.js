// src/api.js
const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:8000";

function _quotaError(detail) {
  const e = new Error(detail || "Gemini quota exhausted — T5 fallback may be used");
  e.code = "GEMINI_QUOTA_EXCEEDED";
  return e;
}

async function _checkStatus(res) {
  if (res.status === 402) {
    const j = await res.json().catch(() => ({}));
    throw _quotaError(j?.detail);
  }
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
}

export async function listTemplates() {
  const res = await fetch(`${SERVER_URL}/api/templates`);
  if (!res.ok) throw new Error(`Could not load templates (${res.status}) — is the backend running?`);
  return res.json();
}

export async function generateDeck(file, lang) {
  const fd = new FormData();
  fd.append("file", file);
  if (lang) fd.append("lang", lang);
  const res = await fetch(`${SERVER_URL}/api/generate-deck`, { method: "POST", body: fd });
  await _checkStatus(res);
  const usedModel = res.headers.get("X-Used-Summarizer") || "";
  const json = await res.json();
  const slides = Array.isArray(json) ? json : json.slides || [];
  return { slides, usedModel };
}

export async function exportPptx(payload /* {slides, template, include_cover, include_closing} */) {
  const res = await fetch(`${SERVER_URL}/api/export-pptx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await _checkStatus(res);
  return res.blob();
}

export async function exportPdf(payload /* {slides, template, include_cover, include_closing} */) {
  const res = await fetch(`${SERVER_URL}/api/export-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await _checkStatus(res);
  return res.blob();
}

export async function generateQuiz({ text, n_items = 12, modes = ["cloze", "mcq", "tf"] }) {
  const res = await fetch(`${SERVER_URL}/api/quiz/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, n_items, modes }),
  });
  await _checkStatus(res);
  return res.json(); // {count, items:[{id,type,question,options,answer,context}]}
}

export async function generateAndExport({ file, template, lang, include_cover, include_closing }) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("template", template);
  if (lang) fd.append("lang", lang);
  fd.append("include_cover", include_cover ? "true" : "false");
  fd.append("include_closing", include_closing ? "true" : "false");
  const res = await fetch(`${SERVER_URL}/api/generate-and-export`, { method: "POST", body: fd });
  await _checkStatus(res);
  const usedModel = res.headers.get("X-Used-Summarizer") || "";
  const blob = await res.blob();
  return { blob, usedModel };
}

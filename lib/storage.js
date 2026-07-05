// localStorage-backed note store. All access happens client-side.

const NOTES_KEY = "content-notes:notes";
const API_KEY_KEY = "content-notes:apiKey";

export function getNotes() {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY) || "[]");
  } catch {
    return [];
  }
}

export function getNote(id) {
  return getNotes().find((n) => n.id === id) || null;
}

export function saveNote(note) {
  const notes = getNotes();
  notes.unshift(note);
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

export function deleteNote(id) {
  const notes = getNotes().filter((n) => n.id !== id);
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

export function searchNotes(query) {
  const q = query.trim().toLowerCase();
  const notes = getNotes();
  if (!q) return notes;
  return notes.filter(
    (n) =>
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      (n.sourceUrl || "").toLowerCase().includes(q)
  );
}

export function getApiKey() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(API_KEY_KEY) || "";
}

export function setApiKey(key) {
  localStorage.setItem(API_KEY_KEY, key.trim());
}

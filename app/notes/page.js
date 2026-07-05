"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { searchNotes } from "../../lib/storage";

const MODE_LABELS = {
  reference: "Reference",
  actions: "Reference + Actions",
};

export default function NotesPage() {
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setNotes(searchNotes(query));
    setLoaded(true);
  }, [query]);

  return (
    <>
      <h1>Notes</h1>
      <input
        type="search"
        placeholder="Search titles and note text…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div style={{ marginTop: "1rem" }}>
        {loaded && notes.length === 0 && (
          <p className="hint">
            {query
              ? "No notes match that search."
              : "No saved notes yet. Generate one from the New tab."}
          </p>
        )}
        {notes.map((n) => (
          <Link key={n.id} href={`/notes/${n.id}`} className="note-card">
            <h3>{n.title}</h3>
            <div className="note-meta">
              <span className="badge">{MODE_LABELS[n.mode] || n.mode}</span>
              <span>{new Date(n.createdAt).toLocaleDateString()}</span>
              {n.sourceUrl && <span>YouTube</span>}
            </div>
            <p className="note-snippet">
              {n.content.replace(/^#.*$/m, "").replace(/[#*_>`-]/g, "").trim().slice(0, 200)}
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}

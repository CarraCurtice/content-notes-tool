"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { marked } from "marked";
import { getNote, deleteNote } from "../../../lib/storage";

const MODE_LABELS = {
  reference: "Reference",
  actions: "Reference + Actions",
};

export default function NoteDetail() {
  const { id } = useParams();
  const router = useRouter();
  const [note, setNote] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setNote(getNote(id));
    setLoaded(true);
  }, [id]);

  if (!loaded) return null;
  if (!note) {
    return (
      <>
        <h1>Note not found</h1>
        <p className="hint">This note may have been deleted on this device.</p>
      </>
    );
  }

  function handleDelete() {
    if (confirm("Delete this note? This cannot be undone.")) {
      deleteNote(note.id);
      router.push("/notes");
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(note.content);
  }

  return (
    <>
      <h1>{note.title}</h1>
      <div className="note-meta">
        <span className="badge">{MODE_LABELS[note.mode] || note.mode}</span>
        <span>{new Date(note.createdAt).toLocaleString()}</span>
        {note.sourceUrl && (
          <a href={note.sourceUrl} target="_blank" rel="noreferrer">
            Source video
          </a>
        )}
      </div>
      <div className="toolbar">
        <button className="secondary" onClick={handleCopy}>
          Copy markdown
        </button>
        <button className="secondary danger" onClick={handleDelete}>
          Delete
        </button>
      </div>
      <div
        className="note-body"
        dangerouslySetInnerHTML={{ __html: marked.parse(note.content) }}
      />
    </>
  );
}

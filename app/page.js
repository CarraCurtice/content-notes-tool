"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { marked } from "marked";
import { getApiKey, saveNote } from "../lib/storage";

const YT_RE =
  /(?:youtube\.com\/(?:watch\?[^ ]*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

function looksLikeYouTube(text) {
  return YT_RE.test(text.trim()) && text.trim().length < 500;
}

export default function Home() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState("reference");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const outputRef = useRef("");

  async function generate() {
    setError("");
    setOutput("");
    setSavedId(null);
    outputRef.current = "";

    const apiKey = getApiKey();
    if (!apiKey) {
      setError(
        "No API key set. Add your Anthropic API key in Settings first."
      );
      return;
    }
    if (!input.trim()) {
      setError("Paste a YouTube link or transcript text first.");
      return;
    }

    setRunning(true);
    try {
      let transcript = input.trim();
      let sourceUrl = null;
      let videoTitle = null;

      if (looksLikeYouTube(transcript)) {
        setStatus("Fetching YouTube transcript…");
        sourceUrl = transcript;
        const res = await fetch("/api/transcript", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: transcript }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not fetch the transcript.");
        }
        transcript = data.transcript;
        videoTitle = data.title || null;
      }

      setStatus("Generating notes with Claude…");
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({ transcript, mode, title: videoTitle }),
      });

      if (!res.ok) {
        let msg = "Generation failed.";
        try {
          const data = await res.json();
          msg = data.error || msg;
        } catch {}
        throw new Error(msg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        outputRef.current += decoder.decode(value, { stream: true });
        setOutput(outputRef.current);
      }

      const content = outputRef.current.trim();
      if (!content) throw new Error("Claude returned an empty response.");
      if (content.startsWith("[ERROR]")) {
        throw new Error(content.replace("[ERROR]", "").trim());
      }

      // Title: video title, else first markdown heading, else date
      const headingMatch = content.match(/^#\s+(.+)$/m);
      const title =
        videoTitle ||
        (headingMatch ? headingMatch[1].trim() : null) ||
        `Notes — ${new Date().toLocaleDateString()}`;

      const note = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title,
        mode,
        sourceUrl,
        content,
        createdAt: new Date().toISOString(),
      };
      saveNote(note);
      setSavedId(note.id);
      setStatus("");
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setStatus("");
    } finally {
      setRunning(false);
    }
  }

  return (
    <>
      <h1>New note</h1>
      <p className="hint">
        Paste a YouTube link or raw transcript text below, pick an output
        mode, and generate. Notes are saved on this device automatically.
        If YouTube blocks the automatic fetch, open the video&apos;s
        description, tap &ldquo;Show transcript&rdquo;, and paste the text
        here instead.
      </p>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="https://www.youtube.com/watch?v=…  or paste transcript text"
        disabled={running}
      />

      <div className="mode-row">
        <label className={`mode-option ${mode === "reference" ? "selected" : ""}`}>
          <input
            type="radio"
            name="mode"
            checked={mode === "reference"}
            onChange={() => setMode("reference")}
            disabled={running}
          />
          <div>
            <strong>Reference Notes</strong>
            <span>Organized 1–2 page summary, grouped by topic</span>
          </div>
        </label>
        <label className={`mode-option ${mode === "actions" ? "selected" : ""}`}>
          <input
            type="radio"
            name="mode"
            checked={mode === "actions"}
            onChange={() => setMode("actions")}
            disabled={running}
          />
          <div>
            <strong>Reference Notes + Action Takeaways</strong>
            <span>Same summary plus a condensed list of actionable items and habits</span>
          </div>
        </label>
      </div>

      <button className="primary" onClick={generate} disabled={running}>
        {running ? "Working…" : "Generate notes"}
      </button>

      {status && <p className="status">{status}</p>}
      {error && <div className="error">{error}</div>}

      {savedId && (
        <p className="success">
          Saved to your notes. <Link href={`/notes/${savedId}`}>Open it</Link>{" "}
          or <Link href="/notes">browse all notes</Link>.
        </p>
      )}

      {output && (
        <div
          className="output"
          dangerouslySetInnerHTML={{ __html: marked.parse(output) }}
        />
      )}
    </>
  );
}

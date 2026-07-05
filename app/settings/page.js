"use client";

import { useEffect, useState } from "react";
import { getApiKey, setApiKey } from "../../lib/storage";

export default function SettingsPage() {
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setKey(getApiKey());
  }, []);

  function save() {
    setApiKey(key);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <>
      <h1>Settings</h1>
      <div className="field">
        <label htmlFor="apikey">Anthropic API key</label>
        <input
          id="apikey"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
        />
        <p className="sub">
          Stored only in this browser (localStorage) and sent directly to the
          app&apos;s own API route for each generation — never saved on a
          server. Get a key at console.anthropic.com.
        </p>
      </div>
      <button className="primary" onClick={save}>
        Save key
      </button>
      {saved && <p className="success">Saved.</p>}
    </>
  );
}

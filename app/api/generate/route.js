import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";
export const maxDuration = 60;

const BASE_SYSTEM = `You turn video/podcast transcripts into clean reference notes.

Output rules:
- Respond in Markdown only. No preamble, no closing remarks — start directly with the note.
- Begin with a single "# " heading: a short descriptive title for the content (if a title is provided, use it or a cleaned-up version of it).
- Then write an organized summary of roughly 1–2 pages, grouped by topic with "## " section headings.
- Capture the substance: key claims, arguments, frameworks, numbers, names, and examples. Skip filler, ads, and small talk.
- Use short paragraphs and bullet points; keep it scannable.
- Stay faithful to what was actually said — don't invent content.`;

const ACTIONS_ADDENDUM = `
- After the summary, add a final section titled "## Action Takeaways": a condensed bullet list of concrete actionable items, habits, or practices a listener could apply. Keep each bullet to one line where possible. Only include actions actually suggested or clearly implied by the content.`;

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const { transcript, mode, title } = body || {};
  const apiKey = req.headers.get("x-api-key");

  if (!apiKey) {
    return Response.json(
      { error: "No API key provided. Add your Anthropic API key in Settings." },
      { status: 401 }
    );
  }
  if (!transcript || !transcript.trim()) {
    return Response.json({ error: "No transcript provided." }, { status: 400 });
  }

  const client = new Anthropic({ apiKey });
  const system =
    mode === "actions" ? BASE_SYSTEM + ACTIONS_ADDENDUM : BASE_SYSTEM;

  const userContent = `${title ? `Video title: ${title}\n\n` : ""}Transcript:\n\n${transcript}`;

  const stream = client.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 8000,
    system,
    messages: [{ role: "user", content: userContent }],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch (err) {
        // Errors after streaming starts can't change the HTTP status —
        // emit a sentinel line the client recognizes.
        let msg = err?.message || "Generation failed.";
        if (err?.status === 401) {
          msg = "Anthropic rejected the API key. Check it in Settings.";
        } else if (err?.status === 429) {
          msg = "Rate limited by Anthropic. Wait a moment and try again.";
        }
        controller.enqueue(encoder.encode(`[ERROR] ${msg}`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

# Content Notes

Turn YouTube videos and raw transcripts into organized reference notes with Claude.

**Live app:** https://content-notes-tool.vercel.app

## How it works

1. Paste a YouTube link or raw transcript text.
2. Pick an output mode:
   - **Reference Notes** — an organized 1–2 page summary grouped by topic.
   - **Reference Notes + Action Takeaways** — the same summary plus a condensed bullet list of actionable items and habits.
3. Generate. Notes stream in live, are rendered as markdown, and are saved automatically so you can search them later.

Notes are generated with the Anthropic API (`claude-sonnet-4-6`) and stored in your browser's localStorage — nothing is saved server-side.

## Setup

Open **Settings** in the app and paste your Anthropic API key (get one at [console.anthropic.com](https://console.anthropic.com)). The key is stored only in your browser and sent with each generation request.

## YouTube transcript fetching

The app extracts captions via YouTube's InnerTube API, trying several client identities in order. YouTube sometimes bot-blocks requests from cloud datacenter IPs (including Vercel's), in which case the app tells you to paste the transcript manually — on YouTube, open the video description and tap **Show transcript**, then copy the text. Automatic fetching works reliably when running locally.

## Development

```bash
npm install
npm run dev
```

Deployed on Vercel. `vercel deploy --prod` to ship.

## Stack

- Next.js (App Router) + React
- `@anthropic-ai/sdk` with streaming responses
- `marked` for markdown rendering
- localStorage for notes and settings (no database)

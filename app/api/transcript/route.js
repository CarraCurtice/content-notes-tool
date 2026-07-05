export const runtime = "nodejs";
export const maxDuration = 30;

// Captions are fetched via the InnerTube player API. Caption URLs issued to
// the web client require a proof-of-origin token and return empty bodies, and
// some clients get bot-checked from datacenter IPs — so several client
// identities are tried in order until one yields a working caption track.
const CLIENTS = [
  {
    name: "ANDROID_VR",
    userAgent:
      "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
    context: {
      client: {
        clientName: "ANDROID_VR",
        clientVersion: "1.60.19",
        deviceMake: "Oculus",
        deviceModel: "Quest 3",
        androidSdkVersion: 32,
        osName: "Android",
        osVersion: "12L",
        hl: "en",
      },
    },
  },
  {
    name: "ANDROID",
    userAgent: "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
    context: {
      client: {
        clientName: "ANDROID",
        clientVersion: "20.10.38",
        androidSdkVersion: 30,
        hl: "en",
      },
    },
  },
  {
    name: "IOS",
    userAgent:
      "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
    context: {
      client: {
        clientName: "IOS",
        clientVersion: "20.10.4",
        deviceMake: "Apple",
        deviceModel: "iPhone16,2",
        osName: "iPhone",
        osVersion: "18.3.2.22D82",
        hl: "en",
      },
    },
  },
  {
    name: "MWEB",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.7 Mobile/15E148 Safari/604.1",
    context: {
      client: {
        clientName: "MWEB",
        clientVersion: "2.20250311.03.00",
        hl: "en",
      },
    },
  },
  {
    name: "WEB_EMBEDDED_PLAYER",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    context: {
      client: {
        clientName: "WEB_EMBEDDED_PLAYER",
        clientVersion: "1.20250310.01.00",
        hl: "en",
      },
      thirdParty: { embedUrl: "https://www.google.com/" },
    },
  },
];

const ID_RE =
  /(?:youtube\.com\/(?:watch\?[^ ]*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

function extractVideoId(url) {
  const m = url.match(ID_RE);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(url.trim())) return url.trim();
  return null;
}

function pickTrack(tracks) {
  // Prefer manual English captions, then auto-generated English, then anything.
  const en = (t) => t.languageCode && t.languageCode.startsWith("en");
  return (
    tracks.find((t) => en(t) && t.kind !== "asr") ||
    tracks.find((t) => en(t)) ||
    tracks.find((t) => t.kind !== "asr") ||
    tracks[0]
  );
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const videoId = extractVideoId(body?.url || "");
  if (!videoId) {
    return Response.json(
      { error: "That doesn't look like a valid YouTube link." },
      { status: 400 }
    );
  }

  const manualHint =
    "You can still paste the transcript text directly — on YouTube, open the video description and tap “Show transcript”, then copy it.";

  const failures = [];

  for (const client of CLIENTS) {
    try {
      const result = await tryClient(client, videoId);
      if (result.ok) {
        return Response.json(result.data);
      }
      failures.push(`${client.name}: ${result.reason}`);
    } catch (err) {
      failures.push(`${client.name}: ${err.message}`);
    }
  }

  return Response.json(
    {
      error: `Couldn't fetch the transcript from YouTube. ${manualHint}`,
      detail: failures,
    },
    { status: 502 }
  );
}

async function tryClient(client, videoId) {
  const playerRes = await fetch("https://www.youtube.com/youtubei/v1/player", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": client.userAgent,
    },
    body: JSON.stringify({ context: client.context, videoId }),
  });

  if (!playerRes.ok) {
    return { ok: false, reason: `YouTube returned ${playerRes.status}` };
  }

  const player = await playerRes.json();

  const playability = player.playabilityStatus?.status;
  if (playability && playability !== "OK") {
    return {
      ok: false,
      reason: player.playabilityStatus?.reason || playability,
    };
  }

  const title = player.videoDetails?.title || null;
  const tracks =
    player.captions?.playerCaptionsTracklistRenderer?.captionTracks;

  if (!tracks || !tracks.length) {
    return { ok: false, reason: "this video has no captions available" };
  }

  const track = pickTrack(tracks);
  const capRes = await fetch(`${track.baseUrl}&fmt=json3`, {
    headers: { "User-Agent": client.userAgent },
  });
  if (!capRes.ok) {
    return { ok: false, reason: `caption download failed (${capRes.status})` };
  }

  const capText = await capRes.text();
  let transcript = "";
  try {
    // fmt=json3 gives {events: [{segs: [{utf8}]}]}
    const data = JSON.parse(capText);
    transcript = (data.events || [])
      .filter((e) => e.segs)
      .map((e) => e.segs.map((s) => s.utf8).join(""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    // Some tracks come back as timedtext XML regardless of fmt.
    transcript = decodeEntities(capText.replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
  }

  if (!transcript) {
    return { ok: false, reason: "the caption track was empty" };
  }

  return { ok: true, data: { transcript, title, videoId } };
}

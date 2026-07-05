export const runtime = "nodejs";
export const maxDuration = 30;

// Captions are fetched via the InnerTube player API using the Android client:
// caption URLs issued to the web client require a proof-of-origin token and
// return empty bodies, but the Android client's URLs work directly.
const ANDROID_UA =
  "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip";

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

  try {
    const playerRes = await fetch(
      "https://www.youtube.com/youtubei/v1/player",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": ANDROID_UA,
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "ANDROID",
              clientVersion: "20.10.38",
              androidSdkVersion: 30,
              hl: "en",
            },
          },
          videoId,
        }),
      }
    );

    if (!playerRes.ok) {
      return Response.json(
        { error: `YouTube returned an error (${playerRes.status}). ${manualHint}` },
        { status: 502 }
      );
    }

    const player = await playerRes.json();

    const playability = player.playabilityStatus?.status;
    if (playability && playability !== "OK") {
      const reason = player.playabilityStatus?.reason || playability;
      return Response.json(
        { error: `This video isn't accessible (${reason}). ${manualHint}` },
        { status: 404 }
      );
    }

    const title = player.videoDetails?.title || null;
    const tracks =
      player.captions?.playerCaptionsTracklistRenderer?.captionTracks;

    if (!tracks || !tracks.length) {
      return Response.json(
        { error: `This video has no captions available. ${manualHint}` },
        { status: 404 }
      );
    }

    const track = pickTrack(tracks);
    const capRes = await fetch(`${track.baseUrl}&fmt=json3`, {
      headers: { "User-Agent": ANDROID_UA },
    });
    if (!capRes.ok) {
      return Response.json(
        { error: `Couldn't download the caption track (${capRes.status}). ${manualHint}` },
        { status: 502 }
      );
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
      transcript = decodeEntities(
        capText.replace(/<[^>]+>/g, " ")
      )
        .replace(/\s+/g, " ")
        .trim();
    }

    if (!transcript) {
      return Response.json(
        { error: `The caption track was empty. ${manualHint}` },
        { status: 404 }
      );
    }

    return Response.json({ transcript, title, videoId });
  } catch (err) {
    return Response.json(
      { error: `Transcript fetch failed: ${err.message}. ${manualHint}` },
      { status: 502 }
    );
  }
}

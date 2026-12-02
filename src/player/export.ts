// Pictures and videos. Uses the same drawing code as the live story.
import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } from "mediabunny";
import { STAGE, type Tap } from "../contract";
import { mix, type Media, type Placed } from "./audio";
import { Show } from "./show";

const FPS = 30;
export interface Part { i: number; ms: number; taps: readonly Tap[] }
export interface VideoResult { blob: Blob; silent: boolean }

function canvas() {
  const c = document.createElement("canvas");
  c.width = STAGE.W; c.height = STAGE.H;
  return { c, ctx: c.getContext("2d", { alpha: false })! };
}

export async function makePicture(show: Show, i: number, t: number, taps: readonly Tap[]): Promise<Blob> {
  const { c, ctx } = canvas();
  show.draw(ctx, i, t, taps);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This browser could not make the picture."))), "image/png"));
}

/** This screen: entrance plus one full loop, longer if you tapped later than that. */
export function onePart(show: Show, i: number, taps: readonly Tap[]): Part[] {
  const { intro, loop } = show.entries[i].def.timing;
  const last = taps.length ? taps[taps.length - 1].t + 1600 : 0;
  return [{ i, taps, ms: Math.min(25000, Math.max(intro + loop, last)) }];
}
export function allParts(show: Show): Part[] {
  return show.entries.map((e, i) => ({ i, taps: [], ms: e.def.timing.intro + Math.min(e.def.timing.loop, 3500) }));
}

export async function makeVideo(show: Show, parts: readonly Part[], media: Media, onProgress: (p: number) => void, stop?: AbortSignal): Promise<VideoResult> {
  if (typeof VideoEncoder === "undefined" || !(await canEncodeVideo("avc", { width: STAGE.W, height: STAGE.H, bitrate: 5e6 })))
    throw new Error("This browser can't make an MP4. Try Chrome, Edge or Safari.");
  const total = parts.reduce((a, p) => a + p.ms, 0), frames = Math.round((total / 1000) * FPS), seconds = frames / FPS;
  const { c, ctx } = canvas();
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(c, { codec: "avc", bitrate: 5e6, keyFrameInterval: 2 });
  out.addVideoTrack(video, { frameRate: FPS });

  const sound = typeof AudioEncoder !== "undefined" && (await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 160e3 }));
  const audio = sound ? new AudioBufferSource({ codec: "aac", bitrate: 160e3 }) : null;
  if (audio) out.addAudioTrack(audio);
  await out.start();

  if (audio) {
    const cues: Placed[] = [];
    let at = 0;
    for (const p of parts) {
      for (const q of show.entries[p.i].cues) {
        if (q.at !== undefined && q.at < p.ms) cues.push({ play: q.play, gain: q.gain, ms: q.ms, at: at + q.at });
        if (q.onTap) for (const tap of p.taps) if (tap.id === q.onTap && tap.t < p.ms) cues.push({ play: q.play, gain: q.gain, ms: q.ms, at: at + tap.t });
      }
      at += p.ms;
    }
    await audio.add(await mix(seconds, cues, media));
    audio.close();
  }

  try {
    let k = 0, start = 0;
    for (let f = 0; f < frames; f++) {
      if (stop?.aborted) throw new DOMException("Stopped", "AbortError");
      const ms = (f * 1000) / FPS;
      while (k < parts.length - 1 && ms >= start + parts[k].ms) { start += parts[k].ms; k++; }
      const p = parts[k], t = ms - start, left = p.ms - t;
      let sweep: number | undefined;
      if (k > 0 && t < Show.half) sweep = 0.5 + (t / Show.half) * 0.5;
      else if (k < parts.length - 1 && left < Show.half) sweep = 0.5 - (left / Show.half) * 0.5;
      show.draw(ctx, p.i, t, p.taps, sweep);
      await video.add(f / FPS, 1 / FPS);
      onProgress((f + 1) / frames);
      if (f % 6 === 5) await new Promise((r) => setTimeout(r));
    }
    video.close();
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return { blob: new Blob([out.target.buffer!], { type: "video/mp4" }), silent: !sound };
}

/** Share sheet on phones, normal download elsewhere. Must be called straight from a tap. */
export async function save(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

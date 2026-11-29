import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createClient } from "@supabase/supabase-js";
import cloudinaryPackage from "cloudinary";

const cloudinary = cloudinaryPackage.v2;
const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
const pollMs = Math.max(1000, Number(process.env.WORKER_POLL_MS || 3000));
let stopping = false;

function log(level, event, fields = {}) {
  process.stdout.write(`${JSON.stringify({ time: new Date().toISOString(), level, event, ...fields })}\n`);
}

function describeError(error) {
  if (error instanceof Error) {
    return { message: error.message.slice(0, 1000), errorName: error.name, stack: error.stack?.slice(0, 4000) };
  }
  return { message: typeof error === "string" ? error.slice(0, 1000) : "Unknown render failure.", errorType: typeof error };
}

class RenderCancelledError extends Error {
  constructor() {
    super("Render cancelled by user.");
    this.name = "RenderCancelledError";
  }
}

async function isCancelRequested(projectId) {
  const { data, error } = await supabase
    .from("video_projects")
    .select("cancel_requested")
    .eq("id", projectId)
    .maybeSingle();
  if (error) {
    log("warn", "render_cancel_check_failed", { projectId, message: error.message });
    return false;
  }
  return Boolean(data?.cancel_requested);
}

function requiredEnvironment(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const supabaseUrl = requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL");
const serviceKey = requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY");
const cloudName = requiredEnvironment("CLOUDINARY_CLOUD_NAME");
const cloudApiKey = requiredEnvironment("CLOUDINARY_API_KEY");
const cloudApiSecret = requiredEnvironment("CLOUDINARY_API_SECRET");
const ffmpegPath = process.env.FFMPEG_PATH || "ffmpeg";

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

cloudinary.config({ cloud_name: cloudName, api_key: cloudApiKey, api_secret: cloudApiSecret, secure: true });

function wrapTitle(value) {
  const title = Array.from(value.trim()).slice(0, 48).join("");
  const words = title.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > 22 && line) {
      lines.push(line);
      line = word;
    } else line = candidate;
    if (lines.length === 1 && line.length > 22) {
      line = `${line.slice(0, 21)}…`;
      break;
    }
  }
  if (line && lines.length < 2) lines.push(line);
  if (value.trim().length > 48 && lines.length === 2) lines[1] = `${lines[1].slice(0, 20)}…`;
  return lines.join("\n") || "New collection";
}

function filterPath(value) {
  return value.replaceAll("\\", "\\\\").replaceAll(":", "\\:").replaceAll("'", "\\'").replaceAll("%", "\\%").replaceAll(",", "\\,").replaceAll("[", "\\[").replaceAll("]", "\\]");
}

function runFfmpeg(args, shouldAbort) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    let settled = false;
    let checking = false;
    let cancelled = false;
    const check = async () => {
      if (settled || checking || cancelled) return;
      checking = true;
      try {
        if (await shouldAbort()) {
          cancelled = true;
          child.kill("SIGKILL");
        }
      } catch {
        // Transient cancellation-check failures should not stop the render.
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(check, 3000);
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      callback(value);
    };
    child.stderr.on("data", (chunk) => {
      stderr = `${stderr}${chunk.toString()}`.slice(-12000);
    });
    child.on("error", (error) => finish(reject, error));
    child.on("close", (code) => {
      if (cancelled) return finish(reject, new RenderCancelledError());
      if (code === 0) return finish(resolve);
      finish(reject, new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-3000)}`));
    });
  });
}

function probeAudio(filePath) {
  return new Promise((resolve) => {
    const child = spawn(process.env.FFPROBE_PATH || "ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", filePath], { stdio: ["ignore", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk.toString(); });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0 && output.trim().length > 0));
  });
}

function probeDuration(filePath) {
  return new Promise((resolve) => {
    const child = spawn(process.env.FFPROBE_PATH || "ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration:format=duration", "-of", "default=nw=1:nk=1", filePath], { stdio: ["ignore", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk.toString(); });
    child.on("error", () => resolve(null));
    child.on("close", (code) => {
      if (code !== 0) return resolve(null);
      for (const line of output.split(/\r?\n/)) {
        const duration = Number.parseFloat(line.trim());
        if (Number.isFinite(duration) && duration > 0) return resolve(duration);
      }
      resolve(null);
    });
  });
}


async function downloadToFile(url, destination) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60 * 60 * 1000) });
  if (!response.ok || !response.body) throw new Error(`Cloudinary source download failed with HTTP ${response.status}.`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
}

async function render(job, product, business, workDir, shouldAbort) {
  if (!job.source_public_id || !job.source_format) throw new Error("Project source media metadata is incomplete.");
  if (!job.source_bytes || Number(job.source_bytes) > MAX_SOURCE_BYTES) throw new Error("Source video exceeds the worker's 100 MB render limit.");

  const sourcePath = path.join(workDir, "source");
  const logoPath = path.join(workDir, `logo.${business.logo_format || "png"}`);
  const outputPath = path.join(workDir, "rendered.mp4");
  const musicPath = path.join(workDir, `music.${job.render_music_format || "mp3"}`);
  const brandTextPath = path.join(workDir, "brand.txt");
  const titleTextPath = path.join(workDir, "title.txt");
  const closingBrandTextPath = path.join(workDir, "closing-brand.txt");
  const priceTextPath = path.join(workDir, "price.txt");
  const websiteTextPath = path.join(workDir, "website.txt");

  const sourceUrl = cloudinary.utils.private_download_url(job.source_public_id, job.source_format, {
    resource_type: "video",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
  });
  await downloadToFile(sourceUrl, sourcePath);
  const hasLogo = Boolean(business.logo_public_id && business.logo_format);
  if (hasLogo) {
    const logoUrl = cloudinary.utils.private_download_url(business.logo_public_id, business.logo_format, {
      resource_type: "image",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    });
    await downloadToFile(logoUrl, logoPath);
  }
  const hasMusic = Boolean(job.render_music_public_id && job.render_music_format);
  const muteSourceAudio = job.render_mute_source_audio === true;
  if (hasMusic) {
    const musicUrl = cloudinary.utils.private_download_url(job.render_music_public_id, job.render_music_format, {
      resource_type: "video",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    });
    await downloadToFile(musicUrl, musicPath);
  }

  if (await shouldAbort()) throw new RenderCancelledError();

  const brand = (business.name || "Neirah Studio").trim().slice(0, 70);
  const title = wrapTitle(product.name || job.title);
  const price = product.price === null || product.price === undefined
    ? ""
    : `${product.currency || "LKR"} ${Number(product.price).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const website = (business.website_url || "").replace(/^https?:\/\//i, "").slice(0, 80);
  const telephone = (business.contact_phone || "").slice(0, 32);
  const endCardDuration = 4;
  const accent = /^#[0-9a-f]{6}$/i.test(job.render_color || "") ? job.render_color : (business.brand_color || "#7654d6");
  const textColor = /^#[0-9a-f]{6}$/i.test(job.render_text_color || "") ? job.render_text_color : "#ffffff";
  const panelColor = /^#[0-9a-f]{6}$/i.test(job.render_panel_color || "") ? job.render_panel_color : "#111820";
  const panelEnabled = job.render_panel_enabled !== false;
  const panelOpacity = Math.min(90, Math.max(10, Number(job.render_panel_opacity) || 58)) / 100;
  await Promise.all([
    writeFile(brandTextPath, brand, "utf8"),
    writeFile(titleTextPath, title, "utf8"),
    writeFile(closingBrandTextPath, wrapTitle(brand), "utf8"),
    writeFile(priceTextPath, price, "utf8"),
    writeFile(websiteTextPath, website, "utf8"),
    writeFile(path.join(workDir, "telephone.txt"), telephone, "utf8"),
  ]);

  const font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
  const layouts = {
    elegant: { brand: [76, 86], brandBox: [48, 52, 650, 116], logo: [870, 72], panel: [0, 1290, 1080, 630], title: [72, 1390], price: [72, 1580], phone: [72, 1660], website: [72, 1730], accentBox: [48, 1268, 12, 652] },
    luxury: { brand: [340, 78], brandBox: [160, 48, 760, 112], logo: [72, 72], panel: [0, 1320, 1080, 600], title: [110, 1400], price: [110, 1570], phone: [110, 1650], website: [110, 1720], accentBox: [110, 1350, 8, 530] },
    modern: { brand: [76, 104], brandBox: [48, 52, 780, 138], logo: [870, 90], panel: [48, 1320, 984, 548], title: [92, 1380], price: [92, 1550], phone: [92, 1630], website: [92, 1710], accentBox: [48, 1320, 16, 548] },
  };
  const layout = layouts[job.template_key] || layouts.elegant;
  const color = accent.replace("#", "0x");
  const copyColor = textColor.replace("#", "0x");
  const panel = panelColor.replace("#", "0x");
  const filters = [
    "scale=1080:1920:force_original_aspect_ratio=increase",
    "crop=1080:1920",
    "setsar=1",
    ...(panelEnabled ? [`drawbox=x=${layout.brandBox[0]}:y=${layout.brandBox[1]}:w=${layout.brandBox[2]}:h=${layout.brandBox[3]}:color=${panel}@${panelOpacity}:t=fill`] : []),
    `drawtext=fontfile=${font}:textfile=${filterPath(brandTextPath)}:fontcolor=${copyColor}:fontsize=38:x=${layout.brand[0]}:y=${layout.brand[1]}`,
    ...(panelEnabled ? [`drawbox=x=${layout.panel[0]}:y=${layout.panel[1]}:w=${layout.panel[2]}:h=${layout.panel[3]}:color=${panel}@${panelOpacity}:t=fill`] : []),
    `drawbox=x=${layout.accentBox[0]}:y=${layout.accentBox[1]}:w=${layout.accentBox[2]}:h=${layout.accentBox[3]}:color=${color}@0.95:t=fill`,
    `drawtext=fontfile=${font}:textfile=${filterPath(titleTextPath)}:fontcolor=${copyColor}:fontsize=70:line_spacing=14:x=${layout.title[0]}:y=${layout.title[1]}`,
    `drawtext=fontfile=${font}:textfile=${filterPath(priceTextPath)}:fontcolor=${copyColor}:fontsize=48:x=${layout.price[0]}:y=${layout.price[1]}`,
    `drawtext=fontfile=${font}:textfile=${filterPath(path.join(workDir, "telephone.txt"))}:fontcolor=${copyColor}:fontsize=34:x=${layout.phone[0]}:y=${layout.phone[1]}`,
    `drawtext=fontfile=${font}:textfile=${filterPath(websiteTextPath)}:fontcolor=${copyColor}@0.88:fontsize=34:x=${layout.website[0]}:y=${layout.website[1]}`,
  ].join(",");

  const closingCardFilters = [
    `drawtext=fontfile=${font}:textfile=${filterPath(closingBrandTextPath)}:fontcolor=${copyColor}:fontsize=54:line_spacing=14:x=(w-text_w)/2:y=690`,
    `drawtext=fontfile=${font}:textfile=${filterPath(titleTextPath)}:fontcolor=${copyColor}:fontsize=66:line_spacing=16:x=(w-text_w)/2:y=850`,
    `drawtext=fontfile=${font}:textfile=${filterPath(priceTextPath)}:fontcolor=${copyColor}:fontsize=48:x=(w-text_w)/2:y=1060`,
    `drawtext=fontfile=${font}:textfile=${filterPath(path.join(workDir, "telephone.txt"))}:fontcolor=${copyColor}:fontsize=42:x=(w-text_w)/2:y=1180`,
    `drawtext=fontfile=${font}:textfile=${filterPath(websiteTextPath)}:fontcolor=${copyColor}:fontsize=40:x=(w-text_w)/2:y=1280`,
  ].join(",");
  const cardBackground = `color=c=black:s=1080x1920:r=30:d=${endCardDuration}`;
  const filterGraph = hasLogo
    ? [
      `[0:v]${filters}[mainBase]`,
      `${cardBackground},${closingCardFilters},fps=30,setsar=1,setpts=PTS-STARTPTS[cardBase]`,
      `[1:v]split=2[mainLogoInput][cardLogoInput]`,
      `[mainLogoInput]scale=160:120:force_original_aspect_ratio=decrease[mainLogo]`,
      `[mainBase][mainLogo]overlay=x=${layout.logo[0]}:y=${layout.logo[1]}:format=auto,fps=30,setsar=1,setpts=PTS-STARTPTS[main]`,
      `[cardLogoInput]scale=220:160:force_original_aspect_ratio=decrease[cardLogo]`,
      `[cardBase][cardLogo]overlay=x=(W-w)/2:y=420:format=auto[closing]`,
      `[main][closing]concat=n=2:v=1:a=0[outv]`,
    ].join(";")
    : [
      `[0:v]${filters},fps=30,setsar=1,setpts=PTS-STARTPTS[main]`,
      `${cardBackground},${closingCardFilters},fps=30,setsar=1,setpts=PTS-STARTPTS[closing]`,
      `[main][closing]concat=n=2:v=1:a=0[outv]`,
    ].join(";");
  const [hasSourceAudio, sourceDuration] = hasMusic
    ? await Promise.all([muteSourceAudio ? Promise.resolve(false) : probeAudio(sourcePath), probeDuration(sourcePath)])
    : [false, null];
  const outputDuration = hasMusic && sourceDuration ? sourceDuration + endCardDuration : null;
  if (hasMusic && !outputDuration) throw new Error("Could not determine the source video duration for music mixing.");
  const audioInputIndex = hasLogo ? 2 : 1;
  const audioFilter = hasMusic
    ? hasSourceAudio
      ? `;[0:a:0]volume=0.22[sourceAudio];[${audioInputIndex}:a:0]volume=${Math.min(100, Math.max(0, Number(job.render_music_volume ?? 70))) / 100}[musicAudio];[sourceAudio][musicAudio]amix=inputs=2:duration=longest:dropout_transition=2[outa]`
      : `;[${audioInputIndex}:a:0]volume=${Math.min(100, Math.max(0, Number(job.render_music_volume ?? 70))) / 100}[outa]`
    : "";
  const ffmpegArgs = ["-hide_banner", "-y", "-i", sourcePath, ...(hasLogo ? ["-i", logoPath] : [])];
  if (hasMusic) ffmpegArgs.push("-stream_loop", "-1", "-i", musicPath);
  ffmpegArgs.push(
    "-filter_complex", `${filterGraph}${audioFilter}`,
    "-map", "[outv]", ...(hasMusic ? ["-map", "[outa]", "-shortest"] : muteSourceAudio ? ["-an"] : ["-map", "0:a?"]),
    ...(outputDuration ? ["-t", outputDuration.toFixed(3)] : []),
    "-c:v", "libx264", "-preset", "medium", "-crf", "21",
    "-pix_fmt", "yuv420p", "-r", "30",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart", outputPath,
  );
  await runFfmpeg(ffmpegArgs, shouldAbort);
  if (await shouldAbort()) throw new RenderCancelledError();

  const outputStats = await stat(outputPath);
  const asset = await cloudinary.uploader.upload(outputPath, {
    resource_type: "video",
    type: "authenticated",
    folder: `neirah/${business.owner_user_id}/rendered`,
    public_id: job.id,
    overwrite: true,
    invalidate: true,
  });

  return { asset, bytes: outputStats.size };
}

async function recordEvent(projectId, eventType, details) {
  const { error } = await supabase.from("project_events").insert({ project_id: projectId, event_type: eventType, details });
  if (error) log("warn", "project_event_write_failed", { projectId, message: error.message });
}

async function discardAsset(asset) {
  if (!asset?.public_id) return;
  try {
    await cloudinary.uploader.destroy(asset.public_id, { resource_type: "video", type: "authenticated", invalidate: true });
  } catch (error) {
    log("warn", "cancelled_output_cleanup_failed", {
      publicId: asset.public_id,
      message: error instanceof Error ? error.message : "Unknown cleanup error",
    });
  }
}

async function finalizeCancelled(projectId) {
  const { data, error } = await supabase
    .from("video_projects")
    .update({ status: "draft", cancel_requested: false, last_error: null })
    .eq("id", projectId)
    .eq("status", "processing")
    .select("id")
    .maybeSingle();
  if (error) {
    log("warn", "render_cancel_update_failed", { projectId, message: error.message });
    return false;
  }
  if (!data) {
    log("info", "render_cancel_skipped", { projectId });
    return false;
  }
  await recordEvent(projectId, "render_cancelled", { source: "worker" });
  return true;
}

async function processJob(job) {
  const workDir = await mkdtemp(path.join(os.tmpdir(), "neirah-render-"));
  const shouldAbort = () => isCancelRequested(job.id);
  try {
    if (job.cancel_requested || await shouldAbort()) {
      await finalizeCancelled(job.id);
      log("info", "render_cancelled", { projectId: job.id, phase: "before_start" });
      return;
    }

    const [projectResult, businessResult] = await Promise.all([
      supabase.from("video_projects").select("id, business_id, product_id, title, source_public_id, source_format, source_bytes, template_key, render_color, render_text_color, render_panel_color, render_panel_enabled, render_panel_opacity, render_music_public_id, render_music_format, render_music_bytes, render_music_volume, render_mute_source_audio, render_attempts").eq("id", job.id).single(),
      supabase.from("businesses").select("id, name, website_url, contact_phone, brand_color, logo_public_id, logo_format, owner_user_id").eq("id", job.business_id).single(),
    ]);
    if (projectResult.error || !projectResult.data) throw new Error("Could not load render project.");
    if (businessResult.error || !businessResult.data) throw new Error("Could not load business profile.");
    const project = projectResult.data;
    const business = businessResult.data;
    if (!project.source_public_id?.startsWith(`neirah/${business.owner_user_id}/raw/`)) {
      throw new Error("Source video path does not belong to this business owner.");
    }
    if (business.logo_public_id && !business.logo_public_id.startsWith(`neirah/${business.owner_user_id}/brand/`)) {
      throw new Error("Business logo path does not belong to this business owner.");
    }
    if (project.render_music_public_id && !project.render_music_public_id.startsWith(`neirah/${business.owner_user_id}/music/`)) {
      throw new Error("Music path does not belong to this business owner.");
    }
    if (!project.product_id) throw new Error("Select a product before rendering.");
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, name, price, currency")
      .eq("id", project.product_id)
      .eq("business_id", business.id)
      .single();
    if (productError || !product) throw new Error("Could not load the selected product.");

    const { asset, bytes } = await render(project, product, business, workDir, shouldAbort);
    if (await shouldAbort()) {
      await discardAsset(asset);
      await finalizeCancelled(project.id);
      log("info", "render_cancelled", { projectId: project.id, phase: "after_render" });
      return;
    }
    const { data: updated, error: updateError } = await supabase.from("video_projects").update({
      status: "rendered",
      output_public_id: asset.public_id,
      output_format: asset.format,
      output_bytes: bytes,
      last_error: null,
    }).eq("id", project.id).eq("status", "processing").eq("cancel_requested", false).select("id").maybeSingle();
    if (updateError) throw new Error("Rendered MP4 uploaded, but project status could not be saved.");
    if (!updated) {
      await discardAsset(asset);
      await finalizeCancelled(project.id);
      log("info", "render_cancelled", { projectId: project.id, phase: "after_upload" });
      return;
    }
    await recordEvent(project.id, "rendered", { template: project.template_key, outputFormat: asset.format, outputBytes: bytes, width: asset.width, height: asset.height });
    log("info", "render_completed", { projectId: project.id, publicId: asset.public_id, bytes, width: asset.width, height: asset.height });
  } catch (error) {
    if (error instanceof RenderCancelledError || await shouldAbort()) {
      await finalizeCancelled(job.id);
      log("info", "render_cancelled", { projectId: job.id, phase: "during_render" });
      return;
    }
    const errorDetails = describeError(error);
    const message = errorDetails.message;
    const attempts = Number(job.render_attempts || 1);
    const status = attempts < MAX_ATTEMPTS ? "queued" : "failed";
    const { data: failedUpdate } = await supabase.from("video_projects")
      .update({ status, last_error: message })
      .eq("id", job.id)
      .eq("status", "processing")
      .eq("cancel_requested", false)
      .select("id")
      .maybeSingle();
    if (!failedUpdate) {
      await finalizeCancelled(job.id);
      log("info", "render_cancelled", { projectId: job.id, phase: "after_failure" });
      return;
    }
    await recordEvent(job.id, "render_failed", { attempt: attempts, retrying: status === "queued", message });
    log("error", "render_failed", { projectId: job.id, attempt: attempts, retrying: status === "queued", ...errorDetails });
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

async function claimAndProcess() {
  const { data, error } = await supabase.rpc("claim_next_render_job");
  if (error) throw new Error(`Queue claim failed: ${error.message}`);
  const job = data?.[0];
  if (!job) return false;
  log("info", "render_claimed", { projectId: job.id, attempt: job.render_attempts, template: job.template_key });
  await processJob(job);
  return true;
}

process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

log("info", "worker_started", { pollMs, maxAttempts: MAX_ATTEMPTS });
while (!stopping) {
  try {
    const didWork = await claimAndProcess();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, pollMs));
  } catch (error) {
    log("error", "worker_loop_error", { message: error instanceof Error ? error.message : "Unknown worker error" });
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}
log("info", "worker_stopped");

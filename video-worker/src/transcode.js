import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const STDERR_TAIL_LIMIT = 8192;
export const STANDARD_RESOLUTION_LADDER = Object.freeze([1080, 720, 480, 360]);

const BITRATE_PROFILES = {
  1080: { bitrate: "5000k", maxrate: "7500k", bufsize: "10000k" },
  720: { bitrate: "2800k", maxrate: "4200k", bufsize: "5600k" },
  480: { bitrate: "1400k", maxrate: "2100k", bufsize: "2800k" },
  360: { bitrate: "800k", maxrate: "1200k", bufsize: "1600k" },
  low: { bitrate: "500k", maxrate: "750k", bufsize: "1000k" },
};

/**
 * Permanent validation failure thrown when ffprobe determines media is invalid or corrupt.
 */
export class MediaValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "MediaValidationError";
    this.isPermanent = true;
  }
}

const appendTail = (current, chunk) => {
  const combined = current + chunk.toString();
  if (combined.length <= STDERR_TAIL_LIMIT) {
    return combined;
  }
  return combined.slice(combined.length - STDERR_TAIL_LIMIT);
};

const runCommand = (
  command,
  args,
  spawnFn = spawn,
  { onStdoutLine } = {}
) =>
  new Promise((resolve, reject) => {
    const child = spawnFn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stdoutBuffer = "";
    let stderr = "";

    child.stdout?.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (typeof onStdoutLine === "function") {
        stdoutBuffer += text;
        const lines = stdoutBuffer.split(/\r?\n/);
        stdoutBuffer = lines.pop() ?? "";
        for (const line of lines) {
          onStdoutLine(line);
        }
      }
    });
    child.stderr?.on("data", (chunk) => {
      stderr = appendTail(stderr, chunk);
    });

    child.on("error", (err) => {
      reject(new Error(`Failed to spawn ${command}: ${err.message}`));
    });

    child.on("close", (code) => {
      if (typeof onStdoutLine === "function" && stdoutBuffer.length > 0) {
        onStdoutLine(stdoutBuffer);
      }
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const detail = stderr.trim();
        reject(
          new Error(
            `${command} exited with code ${code}${detail ? `: ${detail}` : ""}`
          )
        );
      }
    });
  });

const extractRotationDegrees = (videoStream) => {
  const tagRotate = Number(videoStream?.tags?.rotate);
  if (Number.isFinite(tagRotate)) {
    return tagRotate;
  }
  const sideData = Array.isArray(videoStream?.side_data_list)
    ? videoStream.side_data_list
    : [];
  for (const item of sideData) {
    const rot = Number(item?.rotation);
    if (Number.isFinite(rot)) {
      return rot;
    }
  }
  return 0;
};

/**
 * Inspects media streams and format metadata using ffprobe JSON output.
 * Throws MediaValidationError on missing video stream, invalid dimensions, or zero/missing duration.
 */
export const probeMediaInfo = async (inputPath, deps = {}) => {
  const spawnFn = deps.spawn || spawn;
  const ffprobeBin = deps.ffprobePath || "ffprobe";

  let stdout;
  try {
    ({ stdout } = await runCommand(
      ffprobeBin,
      [
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        inputPath,
      ],
      spawnFn
    ));
  } catch (error) {
    if (error.message.startsWith("Failed to spawn")) {
      throw error;
    }
    throw new MediaValidationError(`ffprobe failed to inspect media: ${error.message}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new MediaValidationError("ffprobe returned invalid JSON output");
  }

  const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
  const videoStream = streams.find((s) => s?.codec_type === "video");
  if (!videoStream) {
    throw new MediaValidationError("Input file does not contain a video stream");
  }

  const rawWidth = Number(videoStream.width);
  const rawHeight = Number(videoStream.height);
  if (
    !Number.isFinite(rawWidth) ||
    rawWidth <= 0 ||
    !Number.isFinite(rawHeight) ||
    rawHeight <= 0
  ) {
    throw new MediaValidationError(
      `Invalid video dimensions: ${videoStream.width}x${videoStream.height}`
    );
  }

  const rotation = extractRotationDegrees(videoStream);
  const isRotated90 = Math.abs(rotation) % 180 === 90;
  const width = isRotated90 ? Math.round(rawHeight) : Math.round(rawWidth);
  const height = isRotated90 ? Math.round(rawWidth) : Math.round(rawHeight);

  const formatDuration = Number(parsed?.format?.duration);
  const streamDuration = Number(videoStream?.duration);
  const durationSec =
    Number.isFinite(formatDuration) && formatDuration > 0
      ? formatDuration
      : Number.isFinite(streamDuration) && streamDuration > 0
        ? streamDuration
        : 0;

  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new MediaValidationError("Video file has missing or zero duration");
  }

  const hasAudio = streams.some((s) => s?.codec_type === "audio");
  const shortEdge = Math.min(width, height);

  return {
    width,
    height,
    shortEdge,
    durationSec,
    hasAudio,
  };
};

/**
 * Selects a no-upscaling resolution ladder based on the source shortEdge.
 */
export const selectResolutionLadder = (shortEdge) => {
  const edge = Math.floor(Number(shortEdge));
  if (!Number.isFinite(edge) || edge <= 0) {
    throw new MediaValidationError("shortEdge must be a positive integer");
  }

  const matched = STANDARD_RESOLUTION_LADDER.filter((res) => res <= edge);
  if (matched.length > 0) {
    return matched;
  }

  return [edge];
};

/**
 * Returns target video bitrate/maxrate/bufsize profile for a given rendition height/shortEdge.
 */
export const getBitrateProfile = (resolution) => {
  if (resolution >= 1080) return BITRATE_PROFILES[1080];
  if (resolution >= 720) return BITRATE_PROFILES[720];
  if (resolution >= 480) return BITRATE_PROFILES[480];
  if (resolution >= 360) return BITRATE_PROFILES[360];
  return BITRATE_PROFILES.low;
};

/**
 * Builds single-process FFmpeg arguments for a dynamic no-upscaling 6-second CMAF fMP4 HLS ladder.
 * Skips -vf scale / scale filter completely on the native rendition (res === shortEdge).
 */
export const buildFfmpegArgs = ({
  inputPath,
  hlsDir,
  shortEdge = 720,
  width = 1280,
  height = 720,
  hasAudio = true,
  renditions,
} = {}) => {
  const normalizedHlsDir = hlsDir.replace(/\\/g, "/").replace(/\/+$/, "");
  const selectedRenditions =
    Array.isArray(renditions) && renditions.length > 0
      ? renditions
      : selectResolutionLadder(shortEdge);

  const needsEvenPad = width % 2 !== 0 || height % 2 !== 0;
  const splitBranches = selectedRenditions.map((_, i) => `[v${i}]`).join("");
  const filterSteps = [];

  if (selectedRenditions.length > 1) {
    filterSteps.push(`[0:v]split=${selectedRenditions.length}${splitBranches}`);
  }

  selectedRenditions.forEach((res, i) => {
    const inputLabel = selectedRenditions.length > 1 ? `v${i}` : "0:v";
    const outLabel = `v${i}out`;
    if (res === shortEdge) {
      filterSteps.push(
        needsEvenPad
          ? `[${inputLabel}]pad=ceil(iw/2)*2:ceil(ih/2)*2[${outLabel}]`
          : `[${inputLabel}]null[${outLabel}]`
      );
    } else {
      filterSteps.push(
        `[${inputLabel}]scale='if(gte(iw,ih),-2,${res})':'if(gte(iw,ih),${res},-2)',pad=ceil(iw/2)*2:ceil(ih/2)*2[${outLabel}]`
      );
    }
  });

  const filterComplex = filterSteps.join(";");

  const mapArgs = [];
  selectedRenditions.forEach((_, i) => {
    mapArgs.push("-map", `[v${i}out]`);
    if (hasAudio) {
      mapArgs.push("-map", "0:a:0");
    }
  });

  const bitrateArgs = [];
  selectedRenditions.forEach((res, i) => {
    const profile = getBitrateProfile(res);
    bitrateArgs.push(
      `-b:v:${i}`,
      profile.bitrate,
      `-maxrate:v:${i}`,
      profile.maxrate,
      `-bufsize:v:${i}`,
      profile.bufsize
    );
  });

  const audioArgs = hasAudio
    ? ["-c:a", "aac", "-b:a", "128k", "-ac", "2"]
    : ["-an"];

  const varStreamMap = selectedRenditions
    .map((res, i) =>
      hasAudio ? `v:${i},a:${i},name:${res}p` : `v:${i},name:${res}p`
    )
    .join(" ");

  return [
    "-y",
    "-i",
    inputPath,
    "-threads",
    "0",
    "-filter_complex",
    filterComplex,
    ...mapArgs,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-profile:v",
    "main",
    "-pix_fmt",
    "yuv420p",
    ...bitrateArgs,
    ...audioArgs,
    "-sc_threshold",
    "0",
    "-force_key_frames",
    "expr:gte(t,n_forced*6)",
    "-f",
    "hls",
    "-hls_time",
    "6",
    "-hls_playlist_type",
    "vod",
    "-hls_flags",
    "independent_segments",
    "-hls_segment_type",
    "fmp4",
    "-movflags",
    "+cmaf+default_base_moof",
    "-hls_fmp4_init_filename",
    "init_%v.mp4",
    "-hls_segment_filename",
    `${normalizedHlsDir}/%v_seg_%03d.m4s`,
    "-master_pl_name",
    "master.m3u8",
    "-var_stream_map",
    varStreamMap,
    "-progress",
    "pipe:1",
    "-nostats",
    `${normalizedHlsDir}/%v.m3u8`,
  ];
};

/**
 * Inspects inputPath via ffprobe, builds the dynamic no-upscaling CMAF ladder,
 * transcodes with FFmpeg, and emits progress callbacks.
 */
export const transcodeToHls = async (
  { inputPath, hlsDir, onProgress } = {},
  deps = {}
) => {
  if (!inputPath || !hlsDir) {
    throw new Error("inputPath and hlsDir are required for transcodeToHls");
  }

  await fs.promises.mkdir(hlsDir, { recursive: true });

  const mediaInfo = deps.mediaInfo || (await probeMediaInfo(inputPath, deps));
  const { width, height, shortEdge, durationSec, hasAudio } = mediaInfo;
  const availableResolutions = selectResolutionLadder(shortEdge);

  const spawnFn = deps.spawn || spawn;
  const ffmpegBin = deps.ffmpegPath || "ffmpeg";

  const args = buildFfmpegArgs({
    inputPath,
    hlsDir,
    shortEdge,
    width,
    height,
    hasAudio,
    renditions: availableResolutions,
  });

  let lastReportedPct = -1;
  const durationUs = durationSec * 1_000_000;

  await runCommand(ffmpegBin, args, spawnFn, {
    onStdoutLine: (line) => {
      if (typeof onProgress !== "function" || !durationUs) return;
      const trimmed = line.trim();
      if (trimmed.startsWith("out_time_us=")) {
        const outUs = Number(trimmed.slice("out_time_us=".length));
        if (Number.isFinite(outUs) && outUs >= 0) {
          const pct = Math.min(95, Math.max(5, Math.round((outUs / durationUs) * 90) + 5));
          if (pct > lastReportedPct) {
            lastReportedPct = pct;
            onProgress(pct);
          }
        }
      } else if (trimmed === "progress=end" && lastReportedPct < 95) {
        lastReportedPct = 95;
        onProgress(95);
      }
    },
  });

  return {
    hlsDir: path.resolve(hlsDir),
    hasAudio,
    width,
    height,
    shortEdge,
    durationSec,
    availableResolutions,
  };
};

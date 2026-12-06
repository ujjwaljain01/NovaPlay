import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const STDERR_TAIL_LIMIT = 8192;

const appendTail = (current, chunk) => {
  const combined = current + chunk.toString();
  if (combined.length <= STDERR_TAIL_LIMIT) {
    return combined;
  }
  return combined.slice(combined.length - STDERR_TAIL_LIMIT);
};

const runCommand = (command, args, spawnFn = spawn) =>
  new Promise((resolve, reject) => {
    const child = spawnFn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk) => {
      stderr = appendTail(stderr, chunk);
    });

    child.on("error", (err) => {
      reject(new Error(`Failed to spawn ${command}: ${err.message}`));
    });

    child.on("close", (code) => {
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

/**
 * Checks whether the input media file contains at least one audio stream via ffprobe.
 */
export const hasAudioStream = async (inputPath, deps = {}) => {
  const spawnFn = deps.spawn || spawn;
  const ffprobeBin = deps.ffprobePath || "ffprobe";

  const { stdout } = await runCommand(
    ffprobeBin,
    [
      "-v",
      "error",
      "-select_streams",
      "a:0",
      "-show_entries",
      "stream=index",
      "-of",
      "csv=p=0",
      inputPath,
    ],
    spawnFn
  );

  return stdout.trim().length > 0;
};

/**
 * Builds single-process FFmpeg arguments for 3-rendition 6-second CMAF fMP4 HLS packaging.
 */
export const buildFfmpegArgs = ({ inputPath, hlsDir, hasAudio = true }) => {
  const normalizedHlsDir = hlsDir.replace(/\\/g, "/").replace(/\/+$/, "");

  const filterComplex =
    "[0:v]split=3[v720][v480][v360];" +
    "[v720]scale=-2:720,pad=ceil(iw/2)*2:ceil(ih/2)*2[v720out];" +
    "[v480]scale=-2:480,pad=ceil(iw/2)*2:ceil(ih/2)*2[v480out];" +
    "[v360]scale=-2:360,pad=ceil(iw/2)*2:ceil(ih/2)*2[v360out]";

  const mapArgs = hasAudio
    ? [
        "-map",
        "[v720out]",
        "-map",
        "0:a:0",
        "-map",
        "[v480out]",
        "-map",
        "0:a:0",
        "-map",
        "[v360out]",
        "-map",
        "0:a:0",
      ]
    : ["-map", "[v720out]", "-map", "[v480out]", "-map", "[v360out]"];

  const audioArgs = hasAudio
    ? ["-c:a", "aac", "-b:a", "128k", "-ac", "2"]
    : ["-an"];

  const varStreamMap = hasAudio
    ? "v:0,a:0,name:720p v:1,a:1,name:480p v:2,a:2,name:360p"
    : "v:0,name:720p v:1,name:480p v:2,name:360p";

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
    "-b:v:0",
    "2800k",
    "-maxrate:v:0",
    "4200k",
    "-bufsize:v:0",
    "5600k",
    "-b:v:1",
    "1400k",
    "-maxrate:v:1",
    "2100k",
    "-bufsize:v:1",
    "2800k",
    "-b:v:2",
    "800k",
    "-maxrate:v:2",
    "1200k",
    "-bufsize:v:2",
    "1600k",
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
    `${normalizedHlsDir}/%v.m3u8`,
  ];
};

/**
 * Transcodes inputPath into 3 CMAF HLS renditions inside hlsDir using a single FFmpeg process.
 */
export const transcodeToHls = async ({ inputPath, hlsDir }, deps = {}) => {
  if (!inputPath || !hlsDir) {
    throw new Error("inputPath and hlsDir are required for transcodeToHls");
  }

  await fs.promises.mkdir(hlsDir, { recursive: true });

  const spawnFn = deps.spawn || spawn;
  const ffmpegBin = deps.ffmpegPath || "ffmpeg";
  const audioPresent =
    typeof deps.hasAudio === "boolean"
      ? deps.hasAudio
      : await hasAudioStream(inputPath, deps);

  const args = buildFfmpegArgs({
    inputPath,
    hlsDir,
    hasAudio: audioPresent,
  });

  await runCommand(ffmpegBin, args, spawnFn);
  return { hlsDir: path.resolve(hlsDir), hasAudio: audioPresent };
};

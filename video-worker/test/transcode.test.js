import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  MediaValidationError,
  buildFfmpegArgs,
  probeMediaInfo,
  selectResolutionLadder,
  transcodeToHls,
} from "../src/transcode.js";

const createMockSpawn = (handlers) => {
  const calls = [];
  const spawnFn = (command, args) => {
    calls.push({ command, args });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();

    queueMicrotask(() => {
      const handler = handlers.shift();
      handler(child, command, args);
    });

    return child;
  };
  return { spawnFn, calls };
};

test("selectResolutionLadder prevents upscaling across 1080p, 720p, 360p, and sub-360p sources", () => {
  assert.deepEqual(selectResolutionLadder(1080), [1080, 720, 480, 360]);
  assert.deepEqual(selectResolutionLadder(720), [720, 480, 360]);
  assert.deepEqual(selectResolutionLadder(480), [480, 360]);
  assert.deepEqual(selectResolutionLadder(360), [360]);
  assert.deepEqual(selectResolutionLadder(240), [240]);
});

test("buildFfmpegArgs skips scale on native rendition and configures 6s CMAF fMP4 HLS output", () => {
  const args1080 = buildFfmpegArgs({
    inputPath: "/tmp/job-1/input.mp4",
    hlsDir: "/tmp/job-1/hls",
    shortEdge: 1080,
    width: 1920,
    height: 1080,
    hasAudio: true,
  });

  const filter1080 = args1080[args1080.indexOf("-filter_complex") + 1];
  assert.match(filter1080, /\[0:v\]split=4\[v0\]\[v1\]\[v2\]\[v3\]/);
  assert.match(filter1080, /\[v0\]null\[v0out\]/);
  assert.doesNotMatch(filter1080, /\[v0\]scale/);
  assert.match(filter1080, /\[v1\]scale=.*720.*\[v1out\]/);
  assert.match(filter1080, /\[v2\]scale=.*480.*\[v2out\]/);
  assert.match(filter1080, /\[v3\]scale=.*360.*\[v3out\]/);

  assert.equal(args1080[args1080.indexOf("-b:v:0") + 1], "5000k");
  assert.equal(args1080[args1080.indexOf("-b:v:1") + 1], "2800k");
  assert.equal(args1080[args1080.indexOf("-b:v:2") + 1], "1400k");
  assert.equal(args1080[args1080.indexOf("-b:v:3") + 1], "800k");
  assert.equal(args1080[args1080.indexOf("-sc_threshold") + 1], "0");
  assert.equal(args1080[args1080.indexOf("-force_key_frames") + 1], "expr:gte(t,n_forced*6)");
  assert.equal(args1080[args1080.indexOf("-hls_time") + 1], "6");
  assert.equal(args1080[args1080.indexOf("-hls_segment_type") + 1], "fmp4");
  assert.equal(args1080[args1080.indexOf("-movflags") + 1], "+cmaf+default_base_moof");
  assert.equal(args1080[args1080.indexOf("-hls_fmp4_init_filename") + 1], "init_%v.mp4");
  assert.equal(args1080[args1080.indexOf("-hls_segment_filename") + 1], "/tmp/job-1/hls/%v_seg_%03d.m4s");
  assert.equal(args1080[args1080.indexOf("-master_pl_name") + 1], "master.m3u8");
  assert.equal(
    args1080[args1080.indexOf("-var_stream_map") + 1],
    "v:0,a:0,name:1080p v:1,a:1,name:720p v:2,a:2,name:480p v:3,a:3,name:360p"
  );

  // Sub-360p native rendition omits scale completely
  const args240 = buildFfmpegArgs({
    inputPath: "/tmp/job-2/input.mp4",
    hlsDir: "/tmp/job-2/hls",
    shortEdge: 240,
    width: 426,
    height: 240,
    hasAudio: false,
  });
  const filter240 = args240[args240.indexOf("-filter_complex") + 1];
  assert.equal(filter240, "[0:v]null[v0out]");
  assert.ok(args240.includes("-an"));
  assert.equal(args240[args240.indexOf("-var_stream_map") + 1], "v:0,name:240p");
});

test("probeMediaInfo parses ffprobe JSON, handles 90-deg rotation, and throws MediaValidationError on corrupt inputs", async () => {
  const { spawnFn: validSpawn } = createMockSpawn([
    (child) => {
      child.stdout.emit(
        "data",
        Buffer.from(
          JSON.stringify({
            format: { duration: "12.5" },
            streams: [
              { codec_type: "video", width: 1920, height: 1080, tags: { rotate: "90" } },
              { codec_type: "audio" },
            ],
          })
        )
      );
      child.emit("close", 0);
    },
  ]);

  const probed = await probeMediaInfo("/tmp/portrait.mp4", { spawn: validSpawn });
  assert.deepEqual(probed, {
    width: 1080,
    height: 1920,
    shortEdge: 1080,
    durationSec: 12.5,
    hasAudio: true,
  });

  // Missing video stream
  const { spawnFn: audioOnlySpawn } = createMockSpawn([
    (child) => {
      child.stdout.emit(
        "data",
        Buffer.from(JSON.stringify({ format: { duration: "5.0" }, streams: [{ codec_type: "audio" }] }))
      );
      child.emit("close", 0);
    },
  ]);
  await assert.rejects(
    () => probeMediaInfo("/tmp/audio-only.mp4", { spawn: audioOnlySpawn }),
    (err) => err instanceof MediaValidationError
  );

  // Zero duration
  const { spawnFn: zeroDurationSpawn } = createMockSpawn([
    (child) => {
      child.stdout.emit(
        "data",
        Buffer.from(
          JSON.stringify({
            format: { duration: "0" },
            streams: [{ codec_type: "video", width: 1280, height: 720 }],
          })
        )
      );
      child.emit("close", 0);
    },
  ]);
  await assert.rejects(
    () => probeMediaInfo("/tmp/zero.mp4", { spawn: zeroDurationSpawn }),
    (err) => err instanceof MediaValidationError
  );

  // Invalid dimensions
  const { spawnFn: badDimsSpawn } = createMockSpawn([
    (child) => {
      child.stdout.emit(
        "data",
        Buffer.from(
          JSON.stringify({
            format: { duration: "10" },
            streams: [{ codec_type: "video", width: 0, height: 720 }],
          })
        )
      );
      child.emit("close", 0);
    },
  ]);
  await assert.rejects(
    () => probeMediaInfo("/tmp/baddims.mp4", { spawn: badDimsSpawn }),
    (err) => err instanceof MediaValidationError
  );
});

test("transcodeToHls runs JSON ffprobe, spawns ffmpeg with progress callbacks, and returns ladder metadata", async () => {
  const tmpDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-transcode-")
  );
  const hlsDir = path.join(tmpDir, "hls");
  const progressEvents = [];

  try {
    const { spawnFn, calls } = createMockSpawn([
      (child) => {
        child.stdout.emit(
          "data",
          Buffer.from(
            JSON.stringify({
              format: { duration: "10.0" },
              streams: [
                { codec_type: "video", width: 1280, height: 720 },
                { codec_type: "audio" },
              ],
            })
          )
        );
        child.emit("close", 0);
      },
      (child) => {
        child.stdout.emit("data", Buffer.from("out_time_us=5000000\n"));
        child.stdout.emit("data", Buffer.from("progress=end\n"));
        child.emit("close", 0);
      },
    ]);

    const result = await transcodeToHls(
      {
        inputPath: path.join(tmpDir, "input.mp4"),
        hlsDir,
        onProgress: (pct) => progressEvents.push(pct),
      },
      { spawn: spawnFn }
    );

    assert.equal(result.hasAudio, true);
    assert.equal(result.shortEdge, 720);
    assert.deepEqual(result.availableResolutions, [720, 480, 360]);
    assert.equal(fs.existsSync(hlsDir), true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].command, "ffprobe");
    assert.equal(calls[1].command, "ffmpeg");
    assert.deepEqual(progressEvents, [50, 95]);

    const { spawnFn: failSpawn } = createMockSpawn([
      (child) => {
        child.stdout.emit(
          "data",
          Buffer.from(
            JSON.stringify({
              format: { duration: "5.0" },
              streams: [{ codec_type: "video", width: 640, height: 360 }],
            })
          )
        );
        child.emit("close", 0);
      },
      (child) => {
        child.stderr.emit("data", Buffer.from("Error encoding frame"));
        child.emit("close", 1);
      },
    ]);

    await assert.rejects(
      () =>
        transcodeToHls(
          { inputPath: path.join(tmpDir, "input.mp4"), hlsDir },
          { spawn: failSpawn }
        ),
      /ffmpeg exited with code 1: Error encoding frame/
    );
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});

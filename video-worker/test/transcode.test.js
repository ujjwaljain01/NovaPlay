import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFfmpegArgs,
  hasAudioStream,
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

test("buildFfmpegArgs produces 3-rendition 6s CMAF HLS arguments with even-dimension padding", () => {
  const args = buildFfmpegArgs({
    inputPath: "/tmp/job-1/input.mp4",
    hlsDir: "/tmp/job-1/hls",
    hasAudio: true,
  });

  assert.ok(args.includes("-threads") && args[args.indexOf("-threads") + 1] === "0");
  const filter = args[args.indexOf("-filter_complex") + 1];
  assert.match(filter, /split=3\[v720\]\[v480\]\[v360\]/);
  assert.match(filter, /scale=-2:720,pad=ceil\(iw\/2\)\*2:ceil\(ih\/2\)\*2\[v720out\]/);
  assert.match(filter, /scale=-2:480,pad=ceil\(iw\/2\)\*2:ceil\(ih\/2\)\*2\[v480out\]/);
  assert.match(filter, /scale=-2:360,pad=ceil\(iw\/2\)\*2:ceil\(ih\/2\)\*2\[v360out\]/);

  assert.equal(args[args.indexOf("-b:v:0") + 1], "2800k");
  assert.equal(args[args.indexOf("-b:v:1") + 1], "1400k");
  assert.equal(args[args.indexOf("-b:v:2") + 1], "800k");
  assert.equal(args[args.indexOf("-sc_threshold") + 1], "0");
  assert.equal(args[args.indexOf("-force_key_frames") + 1], "expr:gte(t,n_forced*6)");
  assert.equal(args[args.indexOf("-hls_time") + 1], "6");
  assert.equal(args[args.indexOf("-hls_playlist_type") + 1], "vod");
  assert.equal(args[args.indexOf("-hls_flags") + 1], "independent_segments");
  assert.equal(args[args.indexOf("-hls_segment_type") + 1], "fmp4");
  assert.equal(args[args.indexOf("-movflags") + 1], "+cmaf+default_base_moof");
  assert.equal(args[args.indexOf("-hls_fmp4_init_filename") + 1], "init_%v.mp4");
  assert.equal(args[args.indexOf("-hls_segment_filename") + 1], "/tmp/job-1/hls/%v_seg_%03d.m4s");
  assert.equal(args[args.indexOf("-master_pl_name") + 1], "master.m3u8");
  assert.equal(
    args[args.indexOf("-var_stream_map") + 1],
    "v:0,a:0,name:720p v:1,a:1,name:480p v:2,a:2,name:360p"
  );
  assert.equal(args.at(-1), "/tmp/job-1/hls/%v.m3u8");
});

test("buildFfmpegArgs omits audio mappings when hasAudio is false", () => {
  const args = buildFfmpegArgs({
    inputPath: "/tmp/job-1/silent.mp4",
    hlsDir: "/tmp/job-1/hls",
    hasAudio: false,
  });

  assert.ok(args.includes("-an"));
  assert.ok(!args.includes("0:a:0"));
  assert.equal(
    args[args.indexOf("-var_stream_map") + 1],
    "v:0,name:720p v:1,name:480p v:2,name:360p"
  );
});

test("transcodeToHls probes audio stream via ffprobe and spawns ffmpeg, rejecting with stderr on failure", async () => {
  const tmpDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-transcode-")
  );
  const hlsDir = path.join(tmpDir, "hls");

  try {
    const { spawnFn, calls } = createMockSpawn([
      (child) => {
        child.stdout.emit("data", Buffer.from("1\n"));
        child.emit("close", 0);
      },
      (child) => {
        child.emit("close", 0);
      },
    ]);

    const result = await transcodeToHls(
      { inputPath: path.join(tmpDir, "input.mp4"), hlsDir },
      { spawn: spawnFn }
    );

    assert.equal(result.hasAudio, true);
    assert.equal(fs.existsSync(hlsDir), true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].command, "ffprobe");
    assert.equal(calls[1].command, "ffmpeg");

    const { spawnFn: failSpawn } = createMockSpawn([
      (child) => {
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

    const { spawnFn: silentProbe } = createMockSpawn([
      (child) => {
        child.stdout.emit("data", Buffer.from(""));
        child.emit("close", 0);
      },
    ]);
    assert.equal(
      await hasAudioStream("/tmp/silent.mp4", { spawn: silentProbe }),
      false
    );
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});

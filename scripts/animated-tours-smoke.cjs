// Root-owned real Electron qualification. Self-tests never launch a GUI.
const fs = require('node:fs/promises'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { createHash } = require('node:crypto'),
  root = path.resolve(__dirname, '..');
const hash = (value) => createHash('sha256').update(value).digest('hex'),
  clone = structuredClone;
const active = (p) => {
  const d = p.documents[p.active];
  return d.states[d.cursor];
};
function model(id = 'tour-cube') {
  return {
    id,
    name: id,
    dimension: 3,
    embeddingDimension: 3,
    interpretation: 'generalized-complex',
    vertices: [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 3],
      [4, 5],
      [5, 6],
      [6, 7],
      [4, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ],
    faces: [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
    ],
    cells: [],
    numeric: { mode: 'float64-approximate', certified: false },
    metadata: {
      coordinateUnits: 'mm',
      literal: { source: 'animated-tour', untouched: true },
      offColors: {
        faces: Array.from({ length: 6 }, (_, i) => ({
          encoding: 'byte',
          values: [20 + i * 9, 90 + i * 5, 220 - i * 8, i === 0 ? 160 : 255],
        })),
        cells: [],
      },
    },
  };
}
function snapshot(id = 'tour-cube', tetra = false) {
  const m = model(id);
  if (tetra) {
    Object.assign(m, {
      vertices: [
        [1, 1, 1],
        [-1, -1, 1],
        [-1, 1, -1],
        [1, -1, -1],
      ],
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ],
      faces: [
        [0, 2, 1],
        [0, 1, 3],
        [0, 3, 2],
        [1, 2, 3],
      ],
    });
    m.metadata.offColors.faces = Array.from({ length: 4 }, (_, i) => ({
      encoding: 'byte',
      values: [230, 50 + i * 20, 20, 255],
    }));
  }
  const angles = Array(6).fill(0),
    camera = {
      position: [3.2, 2.2, 4.5],
      target: [0, 0, 0],
      projection: 'orthographic',
      zoom: 1,
      up: [0, 1, 0],
      orthographicHalfHeight: 1.45,
    };
  return {
    model: m,
    notes: 'Retain source notes, mm and literal alpha: ' + id,
    view: {
      angles,
      sectionOffset: 0,
      sectionNormal: [0, 0, 1],
      derivedMode: 'section',
      viewportLayout: 'single',
      cameraProjection: 'orthographic',
      projection: 'orthographic',
      coordinateUnit: 'mm',
      surfaceColors: 'source',
      surfaceOpacity: 1,
      faces: true,
      edges: false,
      vertices: false,
      camera,
      animation: {
        version: 1,
        duration: 0.25,
        fps: 8,
        loop: false,
        keyframes: [
          { time: 0, angles: clone(angles), sectionOffset: 0 },
          { time: 0.25, angles: [tetra ? 18 : 67, tetra ? 71 : 23, 0, 0, 0, 0], sectionOffset: 0 },
        ],
      },
    },
  };
}
function fixture() {
  return {
    format: 'polytope-laboratory',
    version: 1,
    active: 0,
    documents: [{ id: 'original-tour-source', cursor: 0, states: [snapshot('Original untouched source')] }],
    tour: {
      version: 2,
      cursor: 0,
      events: [
        {
          id: 'cube-event',
          state: snapshot('Animated cube'),
          duration: 0.25,
          transition: { method: 'sideways', duration: 0.25, easing: 'linear', distance: 0.6 },
        },
        {
          id: 'tetra-event',
          state: snapshot('Animated tetrahedron', true),
          duration: 0.25,
          transition: { method: 'sideways', duration: 0.25, easing: 'linear', distance: 0.6 },
        },
      ],
    },
  };
}
function checkSource(actual, expected) {
  for (const key of ['dimension', 'embeddingDimension', 'vertices', 'edges', 'faces', 'cells', 'metadata'])
    assert.deepEqual(actual[key], expected[key], key);
}
async function selfTest() {
  const p = fixture(),
    before = clone(p),
    { prepareAnimatedTourTimeline, evaluateAnimatedTour, animatedTourFrameTimes } = await import(
      '../ui/animated-tour-timeline.mjs'
    );
  const t = prepareAnimatedTourTimeline(p.tour);
  assert.equal(t.duration, 0.75);
  assert.deepEqual(animatedTourFrameTimes(t, 8), [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75]);
  assert.deepEqual(evaluateAnimatedTour(t, 0.125).layers[0].animation.frame.angles, [33.5, 11.5, 0, 0, 0, 0]);
  assert.deepEqual(
    evaluateAnimatedTour(t, 0.375).layers.map((l) => [l.role, l.animation.frame.angles, l.transitionPose.opacity]),
    [
      ['outgoing', [67, 23, 0, 0, 0, 0], 0.5],
      ['incoming', [0, 0, 0, 0, 0, 0], 0.5],
    ]
  );
  assert.equal(prepareAnimatedTourTimeline(p.tour, { loop: true }).duration, 1);
  const changed = clone(p.documents[0].states[0].model);
  changed.metadata.offColors.faces[0].values[3] = 1;
  assert.throws(() => checkSource(changed, active(p).model));
  assert.deepEqual(p, before);
  console.log('Animated tour source/timing/checker self-test PASS; no app launched.');
}
async function nativeSelfTest() {
  await selfTest();
  const { spawnSync } = require('node:child_process'),
    input = fixture(),
    before = clone(input);
  const r = spawnSync(process.env.POLYTOPE_PYTHON || 'python', ['-B', '-m', 'engine.server'], {
    cwd: root,
    windowsHide: true,
    encoding: 'utf8',
    input: JSON.stringify({ op: 'validate-project', params: { project: input } }) + '\n',
    timeout: 60000,
    maxBuffer: 32 * 1024 * 1024,
  });
  assert.equal(r.error, undefined);
  assert.equal(r.status, 0, r.stderr);
  const reply = JSON.parse(r.stdout.trim());
  assert.equal(reply.ok, true, reply.error);
  const p = reply.result;
  assert.equal(p.tour.version, 2);
  assert.deepEqual(
    p.tour.events.map((e) => e.duration),
    [0.25, 0.25]
  );
  checkSource(active(p).model, active(input).model);
  for (let i = 0; i < 2; i++) {
    checkSource(p.tour.events[i].state.model, input.tour.events[i].state.model);
    assert.deepEqual(p.tour.events[i].state.view.animation, input.tour.events[i].state.view.animation);
    assert.equal(p.tour.events[i].state.notes, input.tour.events[i].state.notes);
    assert.equal(p.tour.events[i].transition.duration, 0.25);
  }
  assert.deepEqual(input, before);
  console.log(
    'Animated v2 project cold native validation PASS; full literal source/RGBA/unit/notes/saved tracks retained. No app launched.'
  );
}
async function main() {
  const runtime = await require('./layer-join-smoke.cjs').guardRuntime(); // BEFORE importing or launching Electron.
  const { _electron: electron } = require('playwright'),
    artifacts = path.resolve(process.env.POLYTOPE_TEST_ARTIFACTS || path.join(root, 'artifacts'));
  await fs.mkdir(artifacts, { recursive: true });
  const folder = await fs.mkdtemp(
      path.join(artifacts, runtime.packaged ? 'animated-tours-packaged-' : 'animated-tours-')
    ),
    profile = path.join(folder, 'profile');
  await fs.mkdir(profile);
  await fs.writeFile(path.join(profile, 'linked-libraries.json'), JSON.stringify({ version: 1, paths: [] }));
  const env = { ...process.env, POLYTOPE_TEST_USER_DATA: profile };
  delete env.ELECTRON_RUN_AS_NODE;
  if (runtime.packaged) env.POLYTOPE_PYTHON = path.join(folder, 'unavailable-development-python.exe');
  const app = await electron.launch({
    executablePath: runtime.packaged || require('electron'),
    args: runtime.packaged ? [] : [root],
    cwd: root,
    env,
    timeout: 30000,
  });
  const checks = [],
    errors = [],
    files = [],
    metrics = [];
  let page,
    serial = 0,
    videoProof = null;
  try {
    page = await app.firstWindow();
    require('./smoke-helpers.cjs').autoReveal(page);
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.evaluate(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        const value = get.call(this, kind, ...args);
        if (value && String(kind).includes('webgl')) this.dataset.actualWebglContext = String(kind);
        return value;
      };
    });
    await page.waitForFunction(
      () =>
        document.getElementById('tour-transition-apply') &&
        document.getElementById('model-name').textContent === 'Tesseract' &&
        document.getElementById('cancel').hidden
    );
    await page.evaluate(() => {
      window.tourStatuses = [];
      new MutationObserver(() => window.tourStatuses.push(document.getElementById('status').textContent)).observe(
        document.getElementById('status'),
        { childList: true, subtree: true, characterData: true }
      );
    });
    const panel = async () => {
      if (!(await page.locator('#tour-settings').evaluate((e) => e.open)))
        await page.locator('#tour-settings > summary').click();
    };
    const done = () =>
      page.waitForFunction(
        () => document.getElementById('cancel').hidden && !document.getElementById('tour-png').disabled
      );
    const exportDone = (file, timeout = 45000) =>
      page.waitForFunction(
        (file) => {
          const toast = document.getElementById('toast');
          if (toast && !toast.hidden && toast.textContent.trim())
            throw Error('Tour export failed: ' + toast.textContent.trim());
          return window.tourStatuses.includes('Exported tour ' + file) && !document.getElementById('tour-png').disabled;
        },
        file,
        { timeout }
      );
    const save = async (label) => {
      await done();
      const file = path.join(folder, `${String(++serial).padStart(2, '0')}-${label}.polyproj`);
      await app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
      }, file);
      await page.locator('#save').click();
      await page.waitForFunction((file) => window.tourStatuses.includes('Saved ' + file), file);
      const bytes = await fs.readFile(file);
      files.push({ file, sha256: hash(bytes) });
      return { file, project: JSON.parse(bytes) };
    };
    const open = async (file, name = 'Original untouched source') => {
      await page.evaluate(() => {
        window.tourStatuses = [];
      });
      await app.evaluate(({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
        // Explicit stub for the unsaved-change review added after this smoke (w31-desktop); hidden mode forbids native dialogs.
        dialog.showMessageBox = async () => ({ response: 1 });
      }, file);
      await page.locator('#open').click();
      await page.waitForFunction(
        ([file, name]) =>
          window.tourStatuses.includes('Opened ' + file) &&
          document.getElementById('model-name').textContent === name &&
          document.getElementById('tour-duration').value === '0.25',
        [file, name]
      );
      await done();
    };
    const seek = async (time) => {
      await done();
      await panel();
      await page.locator('#tour-scrub').evaluate((input, time) => {
        input.value = String(time);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, time);
      await page.waitForFunction(
        (time) =>
          document.getElementById('tour-position').textContent.startsWith(Number(time).toFixed(3) + ' /') &&
          document.querySelector('#animated-tour-preview canvas'),
        time
      );
      await done();
    };
    const image = async (label) => {
      const data = await page.locator('#animated-tour-preview canvas').evaluate((canvas, label) => {
        const c = document.createElement('canvas');
        c.width = canvas.width;
        c.height = canvas.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        const p = ctx.getImageData(0, 0, c.width, c.height).data;
        window.animatedTourPixels ??= {};
        window.animatedTourPixels[label] = p;
        let nonBackground = 0,
          min = 255,
          max = 0;
        for (let i = 0; i < p.length; i += 4) {
          const deviation = Math.max(Math.abs(p[i] - 21), Math.abs(p[i + 1] - 25), Math.abs(p[i + 2] - 31));
          if (deviation > 10) nonBackground++;
          min = Math.min(min, p[i], p[i + 1], p[i + 2]);
          max = Math.max(max, p[i], p[i + 1], p[i + 2]);
        }
        return {
          data: canvas.toDataURL('image/png'),
          width: c.width,
          height: c.height,
          nonBackgroundFraction: nonBackground / (p.length / 4),
          range: max - min,
        };
      }, label);
      assert.ok(data.nonBackgroundFraction > 0.005 && data.range > 40, JSON.stringify(data));
      await fs.writeFile(path.join(folder, label + '.png'), Buffer.from(data.data.split(',')[1], 'base64'));
      metrics.push({ ...data, data: undefined, label });
      return data;
    };
    const compare = async (a, b) =>
      page.evaluate(
        ([a, b]) => {
          const x = window.animatedTourPixels[a],
            y = window.animatedTourPixels[b];
          if (x.length !== y.length) throw Error('Capture dimensions changed');
          let total = 0,
            changed = 0;
          for (let i = 0; i < x.length; i += 4) {
            let d = 0;
            for (let j = 0; j < 3; j++) {
              const v = Math.abs(x[i + j] - y[i + j]);
              total += v;
              d = Math.max(d, v);
            }
            if (d > 4) changed++;
          }
          return { meanRgbError: total / ((x.length / 4) * 3), changedFraction: changed / (x.length / 4) };
        },
        [a, b]
      );
    const sourceFile = path.join(folder, 'literal-v2.polyproj');
    await fs.writeFile(sourceFile, JSON.stringify(fixture()));
    files.push({ file: sourceFile, sha256: hash(await fs.readFile(sourceFile)) });
    await open(sourceFile);
    const baseline = await save('native-adopted-source');
    checkSource(active(baseline.project).model, active(fixture()).model);
    assert.equal(baseline.project.tour.version, 2);
    checks.push('native v2 project Open retains source notes/RGBA/units and both independent saved animation events');
    await seek(0);
    await image('cube-start');
    await seek(0.125);
    await image('cube-animated');
    let difference = await compare('cube-start', 'cube-animated');
    assert.ok(difference.changedFraction > 0.01, JSON.stringify(difference));
    await seek(0.375);
    await image('transition-half');
    const contexts = await page.locator('[data-tour-slot] canvas[data-actual-webgl-context]').count();
    assert.equal(contexts, 4, 'Two independent base/derived WebGL previews must exist');
    assert.equal(await page.locator('[data-tour-slot]').count(), 2);
    await seek(0.75);
    await image('tetra-end');
    await seek(0.375);
    await image('transition-half-repeat');
    difference = await compare('transition-half', 'transition-half-repeat');
    assert.ok(difference.meanRgbError < 0.15 && difference.changedFraction < 0.002, JSON.stringify(difference));
    checks.push(
      'saved spin changes actual GPU pixels; two distinct live WebGL events compose halfway and deterministic seeks reproduce the same pixels'
    );
    const during = await save('during-live-preview');
    assert.deepEqual(during.project.documents, baseline.project.documents);
    assert.deepEqual(during.project.tour, baseline.project.tour);
    await panel();
    await page.locator('#tour-close-preview').click();
    await page.waitForFunction(
      () => !document.getElementById('animated-tour-preview') && !document.querySelector('[data-tour-slot]')
    );
    assert.equal(await page.locator('[data-tour-slot]').count(), 0);
    assert.deepEqual((await save('closed-preview')).project.documents, baseline.project.documents);
    checks.push('Close preview disposes all four private contexts and reveals the untouched source document/view');
    await open(during.file);
    await seek(0.375);
    await image('reopened-transition');
    difference = await compare('transition-half', 'reopened-transition');
    assert.ok(difference.meanRgbError < 0.15 && difference.changedFraction < 0.002, JSON.stringify(difference));
    assert.deepEqual((await save('reopened-v2')).project.tour, baseline.project.tour);
    checks.push(
      'native Save/Open preserves transition/hold durations and saved tracks and reconstructs matching live pixels'
    );
    await panel();
    await page.locator('#tour-loop').check();
    await seek(0.875);
    assert.match(await page.locator('#tour-position').textContent(), /0\.875 \/ 1\.000 s/);
    await image('loop-last-transition');
    await page.locator('#tour-play').click();
    // A hidden window draws once per second and this loop lasts one second, so its own frames always land on
    // the same position. Screenshots force extra frames at uneven times.
    const wrapDeadline = Date.now() + 45000;
    for (let i = 0; ; i++) {
      const state = await page.evaluate(() => ({
        label: document.getElementById('tour-play').textContent,
        position: Number(document.getElementById('tour-scrub').value),
      }));
      if (state.label === 'Pause' && state.position < 0.5) break;
      if (Date.now() > wrapDeadline) throw Error('The playing loop never wrapped: ' + JSON.stringify(state));
      await page.screenshot();
      await page.waitForTimeout(90 + 37 * (i % 5));
    }
    await page.locator('#tour-play').click();
    await done();
    await page.locator('#tour-loop').uncheck();
    checks.push(
      'loop includes the final outgoing transition, wraps on one clock and Pause stops without cursor/source writes'
    );
    await seek(0.375);
    await panel();
    await page.locator('#tour-fps').fill('8');
    const frames = path.join(folder, 'tour.frames');
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    }, frames);
    await page.locator('#tour-png').click();
    await exportDone(frames);
    const manifest = JSON.parse(await fs.readFile(path.join(frames, 'sequence.json'), 'utf8'));
    assert.deepEqual(manifest.frameTimes, [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75]);
    assert.equal(manifest.frameCount, 7);
    const pngs = (await fs.readdir(frames)).filter((f) => f.endsWith('.png')).sort();
    assert.equal(pngs.length, 7);
    for (const file of pngs) {
      const bytes = await fs.readFile(path.join(frames, file));
      assert.ok(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
      files.push({ file: path.join(frames, file), sha256: hash(bytes) });
    }
    assert.notEqual(files.at(-7).sha256, files.at(-1).sha256);
    assert.ok((await page.locator('#tour-position').textContent()).startsWith('0.375'));
    assert.deepEqual((await save('after-png')).project.documents, baseline.project.documents);
    checks.push(
      'native PNG export has the exact seven absolute sample times/endpoints, distinct source poses and complete prior composite/source restoration'
    );
    const { spawnSync } = require('node:child_process'),
      ffprobe = process.env.POLYTOPE_FFPROBE || 'ffprobe',
      ffmpeg = process.env.POLYTOPE_FFMPEG || 'ffmpeg';
    const available = [ffprobe, ffmpeg].every(
      (command) => spawnSync(command, ['-version'], { windowsHide: true, timeout: 5000 }).status === 0
    );
    assert.ok(
      available,
      'Decoded video qualification requires FFprobe and FFmpeg; no video completion claim can be made without them.'
    );
    if (available) {
      const video = path.join(folder, 'tour.webm');
      await panel();
      await app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
      }, video);
      await page.locator('#tour-webm').click();
      await exportDone(video, 60000);
      const run = (command, args) => {
        const r = spawnSync(command, args, { windowsHide: true, timeout: 30000, maxBuffer: 128 * 1024 * 1024 });
        assert.equal(r.error, undefined);
        assert.equal(r.status, 0, r.stderr?.toString());
        return r.stdout;
      };
      const probe = JSON.parse(
          run(ffprobe, [
            '-v',
            'error',
            '-select_streams',
            'v:0',
            '-count_frames',
            '-show_frames',
            '-show_entries',
            'stream=codec_name,width,height,nb_read_frames:frame=pts_time',
            '-of',
            'json',
            video,
          ]).toString()
        ),
        stream = probe.streams[0],
        decode = (file) => run(ffmpeg, ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
      assert.equal(Number(stream.nb_read_frames), manifest.frameCount);
      assert.deepEqual(
        probe.frames.map((frame) => Number(frame.pts_time)),
        manifest.frameTimes
      );
      const { first, last, count } = await require('./video-endpoint-proof.cjs').decodeEndpoints(
          ffmpeg,
          video,
          stream.width,
          stream.height
        ),
        size = stream.width * stream.height * 3;
      assert.equal(count, Number(stream.nb_read_frames));
      const a = decode(path.join(frames, pngs[0])),
        b = decode(path.join(frames, pngs.at(-1)));
      assert.equal(a.length, size);
      assert.equal(b.length, size);
      const error = (x, y) => {
          let total = 0;
          for (let i = 0; i < x.length; i++) total += Math.abs(x[i] - y[i]);
          return total / x.length;
        },
        references = pngs.map((file) => decode(path.join(frames, file)));
      videoProof = {
        qualified: true,
        codec: stream.codec_name,
        decodedFrames: count,
        width: stream.width,
        height: stream.height,
        decodedSourceTimes: probe.frames.map((frame) => Number(frame.pts_time)),
        firstMeanRgbError: error(first, a),
        lastMeanRgbError: error(last, b),
        oppositeMeanRgbError: error(first, b),
      };
      videoProof.poseEndpoints = require('./video-pose-endpoint-proof.cjs').provePoseEndpoints({
        first,
        last,
        references,
      });
      const raw = run(ffmpeg, [
        '-v',
        'error',
        '-i',
        video,
        '-fps_mode',
        'passthrough',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        'pipe:1',
      ]);
      assert.equal(raw.length, size * manifest.frameCount);
      videoProof.allPoses = manifest.frameTimes.map((time, index) => {
        const pixels = raw.subarray(index * size, (index + 1) * size),
          errors = references.map((reference) => error(pixels, reference)),
          ordered = errors.map((error, index) => ({ error, index })).sort((a, b) => a.error - b.error);
        assert.equal(ordered[0].index, index);
        assert.ok(ordered[1].error - ordered[0].error > 1e-12);
        assert.ok(errors[index] < 5);
        return { sourceTime: time, closestReference: index, allReferenceMeanRgbErrors: errors };
      });
      assert.ok(videoProof.firstMeanRgbError < 5 && videoProof.lastMeanRgbError < 5, JSON.stringify(videoProof));
      assert.ok(videoProof.oppositeMeanRgbError > 5, 'Wrong endpoint must fail codec tolerance');
      await fs.writeFile(path.join(folder, 'video-proof.json'), JSON.stringify(videoProof, null, 2));
      checks.push(
        'actual WebM preserves all seven decoded source timestamps and uniquely matching independent PNG poses including both endpoints'
      );
    } else videoProof = { qualified: false, diagnostic: 'ffprobe/ffmpeg unavailable; no decoded video claim' };
    await panel();
    await page.locator('#tour-close-preview').click();
    const long = fixture();
    long.tour.events.forEach((e) => (e.duration = 5));
    const longFile = path.join(folder, 'long-cancel.polyproj');
    await fs.writeFile(longFile, JSON.stringify(long));
    await page.evaluate(() => {
      window.tourStatuses = [];
    });
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
      // Explicit stub for the unsaved-change review added after this smoke (w31-desktop); hidden mode forbids native dialogs.
      dialog.showMessageBox = async () => ({ response: 1 });
    }, longFile);
    await page.locator('#open').click();
    await page.waitForFunction(
      (file) =>
        window.tourStatuses.includes('Opened ' + file) && document.getElementById('tour-duration').value === '5',
      longFile
    );
    await done();
    const cancelBefore = await save('before-cancel');
    await panel();
    await page.locator('#tour-fps').fill('30');
    const canceled = path.join(folder, 'canceled.frames');
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    }, canceled);
    await page.locator('#tour-png').click();
    await page.waitForFunction(() => {
      const cancel = document.getElementById('tour-cancel-export');
      return !cancel.hidden && cancel.textContent === 'Cancel export' && document.getElementById('cancel').hidden;
    });
    for (const id of [
      'tour-add',
      'tour-replace',
      'tour-play',
      'tour-transition-apply',
      'tour-close-preview',
      'animation-png',
    ])
      assert.equal(await page.locator('#' + id).isEnabled(), false, id);
    await page.locator('#tour-cancel-export').click();
    await done();
    await assert.rejects(() => fs.access(canceled));
    assert.equal((await fs.readdir(folder)).filter((f) => f.startsWith('.polytope-animation-')).length, 0);
    assert.deepEqual((await save('after-cancel')).project.documents, cancelBefore.project.documents);
    checks.push(
      'tour export globally disables competing actions and cancellation removes only native staging while preserving source/view'
    );
    await open(sourceFile);
    await seek(0.125);
    await page.evaluate(() => {
      window.tourStatuses = [];
    });
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
      // Explicit stub for the unsaved-change review added after this smoke (w31-desktop); hidden mode forbids native dialogs.
      dialog.showMessageBox = async () => ({ response: 1 });
    }, during.file);
    await page.locator('#open').click();
    await page.waitForFunction(
      (file) =>
        window.tourStatuses.includes('Opened ' + file) &&
        !document.getElementById('animated-tour-preview') &&
        document.getElementById('model-name').textContent === 'Original untouched source',
      during.file
    );
    await done();
    assert.deepEqual((await save('source-switch')).project.documents, baseline.project.documents);
    checks.push(
      'actual project replacement retires private preview and cannot publish old source over the newly adopted document'
    );
    assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(folder, 'workspace.png') });
    await fs.writeFile(
      path.join(folder, 'result.json'),
      JSON.stringify(
        {
          passed: true,
          packaged: Boolean(runtime.packaged),
          version: await app.evaluate(({ app }) => app.getVersion()),
          checks,
          pageErrors: errors,
          files,
          metrics,
          videoProof,
        },
        null,
        2
      )
    );
    console.log(
      `Animated tours ${runtime.packaged ? 'packaged ' : ''}PASS ${checks.length} checks. Artifacts: ${folder}`
    );
  } catch (error) {
    if (page) await page.screenshot({ path: path.join(folder, 'failure.png') }).catch(() => {});
    const diagnostic = page
      ? await page
          .evaluate(() => ({
            status: document.getElementById('status')?.textContent,
            toast: document.getElementById('toast')?.textContent,
            position: document.getElementById('tour-position')?.textContent,
            event: document.getElementById('tour-event')?.value,
            statuses: window.tourStatuses,
          }))
          .catch(() => null)
      : null;
    await fs.writeFile(
      path.join(folder, 'failure.json'),
      JSON.stringify(
        { passed: false, error: error.stack, checks, pageErrors: errors, files, metrics, videoProof, diagnostic },
        null,
        2
      )
    );
    console.error('Artifacts:', folder);
    throw error;
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
  }
}
if (require.main === module) {
  const action = process.argv.includes('--native-self-test')
    ? nativeSelfTest
    : process.argv.includes('--self-test')
      ? selfTest
      : main;
  action().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
module.exports = { fixture, snapshot, model, checkSource, selfTest, nativeSelfTest };

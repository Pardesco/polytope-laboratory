import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { tubeGeometry } from '../ui/hyperbolic-tubes.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/hyperbolic/three-cubes.json', import.meta.url)));

test('tube instances carry each segment end and the colour of its cell', () => {
  const points = Float32Array.from([1, 0, 0, 0, 2, 1, 1, 1, 3, 2, 2, 0]);
  const geometry = tubeGeometry(points, [0, 1, 1, 2], Float32Array.from([1, 0, 0, 0, 1, 0, 0, 0, 1]));
  assert.equal(geometry.instanceCount, 2);
  assert.deepEqual([...geometry.attributes.startPoint.array], [1, 0, 0, 0, 2, 1, 1, 1]);
  assert.deepEqual([...geometry.attributes.endPoint.array], [2, 1, 1, 1, 3, 2, 2, 0]);
  assert.deepEqual([...geometry.attributes.tint.array], [1, 0, 0, 0, 1, 0]);
});

test(
  'tubes compile, cover more pixels than lines, and software rendering picks lines',
  { timeout: 60000 },
  async () => {
    const server = await createServer({
      configFile: false,
      root: 'ui',
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { host: '127.0.0.1', port: 0 },
    });
    let browser;
    try {
      await server.listen();
      browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
      const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      await page.route('**/blank.html', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><body></body>' })
      );
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/blank.html`);
      const result = await page.evaluate(async (fixture) => {
        const { HyperbolicViewer } = await import('/hyperbolic-viewer.mjs');
        const measure = async (edges) => {
          const host = document.createElement('div');
          host.style.cssText = 'width:1280px;height:960px';
          document.body.append(host);
          const viewer = new HyperbolicViewer(host, { animate: false, ...(edges ? { edges } : {}) });
          viewer.setModel({ kind: 'hyperbolic-space', anchorPatch: structuredClone(fixture) });
          const pixels = () => {
            viewer.render();
            const gl = viewer.renderer.getContext(),
              data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data);
            return data;
          };
          const empty = pixels();
          while (!viewer.published) {
            viewer.render();
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
          const drawn = pixels();
          let covered = 0;
          for (let i = 0; i < drawn.length; i += 4)
            if (Math.abs(drawn[i + 1] - empty[i + 1]) + Math.abs(drawn[i + 2] - empty[i + 2]) > 40) covered++;
          viewer.enterExplore();
          viewer.render();
          const style = viewer.edgeStyle;
          viewer.dispose();
          host.remove();
          return { covered, style };
        };
        return { automatic: await measure(), lines: await measure('lines'), tubes: await measure('tubes') };
      }, fixture);
      assert.deepEqual(errors, []);
      assert.equal(result.automatic.style, 'lines');
      assert.equal(result.tubes.style, 'tubes');
      assert.ok(result.lines.covered > 50, JSON.stringify(result));
      assert.ok(result.tubes.covered > result.lines.covered * 1.3, JSON.stringify(result));
    } finally {
      await browser?.close();
      await server.close();
    }
  }
);

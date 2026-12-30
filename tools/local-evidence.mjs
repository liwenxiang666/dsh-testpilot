import { writeFile } from 'node:fs/promises';
import { screenshotMasks, maskedShot } from './p3-actions.mjs';

export async function installPointer(ctx) {
  // Observe native mouse events in the disposable local recording only.
  // Never drive a click, read values or intercept input from this layer.
  await ctx.addInitScript(() => {
    if (window !== window.top) return;
    let cursor, ring, timer;
    function track(event) {
      if (!event.isTrusted || event.pointerType !== 'mouse' || !document.body) return;
      if (!cursor?.isConnected) {
        cursor = document.createElement('div');
        cursor.setAttribute('aria-hidden', 'true');
        cursor.style.cssText = 'all:initial!important;display:block!important;position:fixed!important;left:0!important;top:0!important;width:0!important;height:0!important;overflow:visible!important;z-index:2147483647!important;pointer-events:none!important';
        const root = cursor.attachShadow({mode:'closed'});
        root.innerHTML = '<i style="display:none;position:absolute;inset:-15px auto auto -15px;border:2px solid #377dff;border-radius:50%;width:26px;height:26px;background:#377dff33;pointer-events:none"></i><svg width="23" height="26" viewBox="0 0 23 26" style="position:absolute;left:-2px;top:-2px;filter:drop-shadow(0 1px 2px #155fff99);pointer-events:none"><path d="M2 2L19 14L11 15L7 23Z" stroke="white" stroke-width="2" stroke-linejoin="round" fill="#122137"/></svg>';
        ring = root.firstChild;
        document.body.append(cursor);
      }
      cursor.style.setProperty('transform', 'translate(' + event.clientX + 'px,' + event.clientY + 'px)', 'important');
      if (event.type === 'pointerdown') {
        ring.style.display = 'block';
        clearTimeout(timer);
        timer = setTimeout(() => { ring.style.display = 'none'; }, 360);
      }
    }
    window.addEventListener('pointermove', track, {capture:true, passive:true});
    window.addEventListener('pointerdown', track, {capture:true, passive:true});
  });
}

// Playwright's native mask briefly paints over the live page. This also
// flashes in recordVideo. Only for disposable local prototypes, render the
// same masks in a separate offline canvas, never in the application DOM.
export async function localPhotographer(browser, page) {
  const scratch = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  const selectors = screenshotMasks(page, true);
  const boxes = async () => (await Promise.all(selectors.map(locator =>
    locator.evaluateAll(nodes => nodes.map(node => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return [Math.floor(left), Math.floor(top), Math.ceil(right), Math.ceil(bottom)];
    }).filter(([l,t,r,b]) => r > l && b > t && r >= 0 && b >= 0 &&
      l < innerWidth && t < innerHeight))
  ))).flat();
  return async file => {
    // No unmasked still is written to disk. For moving targets fall back
    // to the original browser mask rather than saving an uncertain crop.
    const before = await boxes();
    const png = await page.screenshot({type:'png', scale:'css', timeout:6500});
    const after = await boxes();
    if (JSON.stringify(before) !== JSON.stringify(after))
      return maskedShot(page, file, true);
    const jpeg = await scratch.evaluate(async ({ image, rects }) => {
      const frame = new Image();
      frame.src = 'data:image/png;base64,' + image;
      await frame.decode();
      const canvas = document.createElement('canvas');
      canvas.width = frame.naturalWidth;
      canvas.height = frame.naturalHeight;
      const g = canvas.getContext('2d');
      g.drawImage(frame, 0, 0);
      g.fillStyle = '#d1d7e1';
      for (const [l,t,r,b] of rects) g.fillRect(l-1, t-1, r-l+2, b-t+2);
      return canvas.toDataURL('image/jpeg', 0.72).split(',')[1];
    }, {image: png.toString('base64'), rects: after});
    await writeFile(file, Buffer.from(jpeg, 'base64'), {mode:0o600});
    return true;
  };
}

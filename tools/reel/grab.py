"""Step 1: capture raw game frames + metadata for the reel. Needs ./site served on :8766."""
import asyncio, base64, os, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'frames'); os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 960, 'height': 540}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/play.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("HC.setMuted(true); HC.setManual(true)")
        await pg.add_script_tag(path=os.path.join(HERE, 'reel.js'))
        meta = []; n = 0
        while True:
            done = await pg.evaluate("HC.next()")
            m = await pg.evaluate("Object.assign({}, HC.meta)")
            data = await pg.evaluate("document.getElementById('game').toDataURL('image/jpeg',0.93)")
            open(os.path.join(OUT, f'f{n:04d}.jpg'), 'wb').write(base64.b64decode(data.split(',')[1])); meta.append(m); n += 1
            if done or n > 1200: break
        json.dump(meta, open(os.path.join(HERE, 'meta.json'), 'w'))
        print('frames', n, 'errors', errs[:3]); await b.close()
asyncio.run(main())

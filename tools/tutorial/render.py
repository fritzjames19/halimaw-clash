"""Renders the tutorial video frame by frame (deterministic, no screen recording).
Usage: python3 tools/tutorial/render.py   (needs: playwright + ffmpeg; serve ./site on port 8766 first)
"""
import asyncio, base64, os, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'frames'); os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 960, 'height': 540}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/play.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("HC.setMuted(true); HC.setManual(true)")
        await pg.add_script_tag(path=os.path.join(HERE, 'story.js'))
        n = 0
        while True:
            done = await pg.evaluate("HC.next()")
            data = await pg.evaluate("document.getElementById('game').toDataURL('image/jpeg',0.92)")
            open(os.path.join(OUT, f'f{n:05d}.jpg'), 'wb').write(base64.b64decode(data.split(',')[1])); n += 1
            if done or n > 4000: break
        print('frames', n, 'errors', errs[:3]); await b.close()
asyncio.run(main())

import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { loadSavedPage, readTotalPages } from './helpers';

test('representative pages stay inside the viewport and pedagogical boxes stay inside the paper', async ({ page }) => {
  await page.goto('/', { waitUntil:'networkidle' });
  const total = await readTotalPages(page);
  const representativePages = [...new Set([1,3,8,9,53,95,144,166,186,202,total].filter(n => n <= total))];
  for (const pageNumber of representativePages) {
    await loadSavedPage(page,pageNumber);
    const metrics = await page.evaluate(() => {
      const paper = document.querySelector<HTMLElement>('[data-testid="book-page"]');
      const paperRect = paper?.getBoundingClientRect();
      const boxes = [...document.querySelectorAll<HTMLElement>('[data-testid="pedagogical-box"]')].map(box => box.getBoundingClientRect());
      return {viewportWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,paperLeft:paperRect?.left??0,paperRight:paperRect?.right??0,boxes:boxes.map(rect=>({left:rect.left,right:rect.right}))};
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewportWidth+1);
    expect(metrics.paperLeft).toBeGreaterThanOrEqual(-1);
    expect(metrics.paperRight).toBeLessThanOrEqual(metrics.viewportWidth+1);
    for (const box of metrics.boxes) {
      expect(box.left).toBeGreaterThanOrEqual(metrics.paperLeft-1);
      expect(box.right).toBeLessThanOrEqual(metrics.paperRight+1);
    }
  }
});

test('page 1 renders one canonical cover and no extra hero preview', async ({ page, request }) => {
  const original = await request.get('/assets/manual-cats/2026/manual-cats-capa-digital-2026.jpg');
  expect(original.status()).toBe(200);
  expect(createHash('sha256').update(await original.body()).digest('hex')).toBe('d63ae8f1ac4037d85e712da570999e437aadd4357485c719e57e587a7a6561ce');
  for (const width of [320,360,390,430,768,1024,1366,1920]) {
    await page.setViewportSize({width,height:Math.max(740,Math.round(width*0.72))});
    await loadSavedPage(page,1);
    const metrics = await page.evaluate(() => {
      const covers=[...document.querySelectorAll<HTMLImageElement>('[data-testid="approved-cover-image"]')];
      const cover=covers[0];
      const heroCount=document.querySelectorAll('[data-testid="canonical-hero"]').length;
      return {viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,coverCount:covers.length,heroCount,cover:cover&&{w:cover.clientWidth,h:cover.clientHeight,nw:cover.naturalWidth,nh:cover.naturalHeight,src:cover.currentSrc,complete:cover.complete,dpr:window.devicePixelRatio}};
    });
    expect(metrics.scroll).toBeLessThanOrEqual(metrics.viewport+1);
    expect(metrics.coverCount).toBe(1);
    expect(metrics.heroCount).toBe(0);
    expect(metrics.cover?.complete).toBe(true);
    expect(metrics.cover!.nw).toBeGreaterThan(0);
    expect(metrics.cover!.nh).toBeGreaterThan(0);
    expect(Math.abs(metrics.cover!.nw/metrics.cover!.nh-961/1536)).toBeLessThan(0.01);
    if (width <= 700) {
      const selected = metrics.cover!.src.match(/manual-cats-capa-digital-2026-w(480|768|961)\.webp$/);
      expect(selected).not.toBeNull();
      const pixels = Number(selected![1]);
      expect(pixels).toBeGreaterThanOrEqual(Math.min(961, Math.floor(metrics.cover!.w * metrics.cover!.dpr)));
      const variant = await request.get(metrics.cover!.src);
      expect(variant.status()).toBe(200);
      expect(variant.headers()['content-type']).toContain('image/webp');
      expect((await variant.body()).length).toBeLessThan((await original.body()).length);
    } else {
      expect(metrics.cover!.src).toMatch(/manual-cats-capa-digital-2026\.jpg$/);
      expect(metrics.cover!.nw).toBe(961);
      expect(metrics.cover!.nh).toBe(1536);
    }
    expect(Math.abs((metrics.cover!.w/metrics.cover!.h)-(961/1536))).toBeLessThan(0.01);
  }
});

test('320px narrow phone keeps downloads explicit and removes auxiliary overlays', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await loadSavedPage(page,8);
  const integrity = await page.evaluate(() => {
    const rect=(selector:string)=>document.querySelector<HTMLElement>(selector)?.getBoundingClientRect();
    const header=rect('.topin'), paper=rect('[data-testid="book-page"]'), nav=rect('.nav');
    const toolbarButtons=[...document.querySelectorAll<HTMLElement>('.tools button')].map(button=>button.getBoundingClientRect());
    const downloadLabels=[...document.querySelectorAll<HTMLElement>('.formatDownloadLabel')].map(label=>({text:label.textContent?.trim()??'',display:getComputedStyle(label).display,visibility:getComputedStyle(label).visibility}));
    const debugOverlays=[...document.querySelectorAll<HTMLElement>('[data-debug-overlay],[data-axis-overlay],[data-coordinate-overlay],[data-xy-overlay],[data-debug="true"],.debug-overlay,.debugOverlay,.axis-overlay,.axisOverlay,.coordinate-overlay,.coordinateOverlay,.xy-overlay,.xyOverlay,.debug-axis,.debugAxis,.debug-coordinates,.debugCoordinates')].filter(item=>getComputedStyle(item).display!=='none').length;
    return {viewportWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,header:header&&{left:header.left,right:header.right},paper:paper&&{left:paper.left,right:paper.right},nav:nav&&{left:nav.left,right:nav.right},toolbarButtons:toolbarButtons.map(item=>({width:item.width,height:item.height})),downloadLabels,debugOverlays};
  });
  expect(integrity.scrollWidth).toBeLessThanOrEqual(integrity.viewportWidth+1);
  for (const item of [integrity.header,integrity.paper,integrity.nav]) {expect(item).toBeTruthy();expect(item!.left).toBeGreaterThanOrEqual(-1);expect(item!.right).toBeLessThanOrEqual(integrity.viewportWidth+1);}
  for (const button of integrity.toolbarButtons) {expect(button.width).toBeGreaterThanOrEqual(36);expect(button.height).toBeGreaterThanOrEqual(36);}
  expect(integrity.downloadLabels.map(item=>item.text)).toEqual(expect.arrayContaining(['Baixar PDF','Baixar EPUB']));
  expect(integrity.downloadLabels.every(item=>item.display!=='none'&&item.visibility!=='hidden')).toBe(true);
  expect(integrity.debugOverlays).toBe(0);
  await page.getByRole('button',{name:'Sumário'}).click();
  const drawer=await page.evaluate(()=>{const panel=document.querySelector<HTMLElement>('.panel')?.getBoundingClientRect();return{viewportWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,left:panel?.left??-999,right:panel?.right??999};});
  expect(drawer.scrollWidth).toBeLessThanOrEqual(drawer.viewportWidth+1);expect(drawer.left).toBeGreaterThanOrEqual(-1);expect(drawer.right).toBeLessThanOrEqual(drawer.viewportWidth+1);
  await expect(page.getByTestId('toc-marker').first()).toBeVisible();
});

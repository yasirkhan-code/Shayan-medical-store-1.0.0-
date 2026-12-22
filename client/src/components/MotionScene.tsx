import { useEffect, useRef, useState } from 'react';

type Layer = { name: string; image: HTMLImageElement; url: string };

/** A local, layered illustration with a lightweight, pauseable motion loop. */
export function MotionScene({ paused = false, className = '' }: { paused?: boolean; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);
  const [videoReady, setVideoReady] = useState(false), [videoFailed, setVideoFailed] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoReady) return;
    let inView = true;
    const sync = () => {
      if (paused || reduced || document.hidden || !inView) video.pause();
      else void video.play().catch(() => { if (!document.hidden) setVideoFailed(true); });
    };
    const observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? true; sync(); });
    observer.observe(video);
    sync(); document.addEventListener('visibilitychange', sync);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); video.pause(); };
  }, [paused, reduced, videoReady]);
  useEffect(() => {
    if (reduced || !videoFailed) { setReady(false); return; }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let cancelled = false, frame = 0, inView = true, layers: Layer[] = [];
    const urls: string[] = [];
    const controller = new AbortController();
    const draw = (time: number) => {
      const t = time / 1000 * Math.PI / 3.8;
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
      ctx.clearRect(0, 0, 760, 480);
      for (const layer of layers) {
        let x = 0, y = 0, angle = 0;
        if (layer.name === 'box') { x = 2 * Math.cos(t); y = 3 * Math.sin(t + 1.4); angle = .012 * Math.sin(t + 1); }
        if (layer.name === 'bottle') { y = -4 + 4 * Math.sin(t); angle = .009 * Math.sin(t); }
        if (layer.name === 'tube') { x = 3 * Math.cos(t + .8); y = 5 * Math.sin(t + 2.1); angle = .014 * Math.sin(t + 1.8); }
        if (layer.name === 'roll') { y = 2 * Math.sin(t + 2.8); angle = .009 * Math.sin(t + 2); }
        if (layer.name === 'orb') { x = 5 * Math.cos(t); y = 10 * Math.sin(t + 1); }
        ctx.save();
        ctx.translate(390 + x + pointer.current.x * (layer.name === 'shadow' ? 0 : 5), 265 + y + pointer.current.y * 4);
        ctx.rotate(angle); ctx.translate(-390, -265); ctx.drawImage(layer.image, 0, 0, 760, 480); ctx.restore();
      }
    };
    const tick = (time: number) => { if (cancelled) return; draw(time); frame = requestAnimationFrame(tick); };
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !paused && inView && layers.length) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? true; visibility(); });
    observer.observe(canvas);
    (async () => {
      try {
        const response = await fetch('/visuals/care-scene.svg', { signal: controller.signal });
        if (!response.ok) return;
        const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        const root = doc.documentElement, defs = root.querySelector('defs');
        if (!defs) return;
        const loaded = await Promise.all(Array.from(root.querySelectorAll('[data-layer]')).map(async group => {
          const svg = root.cloneNode(false) as SVGElement;
          svg.setAttribute('width', '760'); svg.setAttribute('height', '480');
          svg.append(defs.cloneNode(true), group.cloneNode(true));
          const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
          urls.push(url);
          const image = new Image(); image.src = url; await image.decode();
          return { name: group.getAttribute('data-layer') ?? '', image, url };
        }));
        if (cancelled) return;
        layers = loaded; draw(0); setReady(true);
        if (!paused && !document.hidden && inView) frame = requestAnimationFrame(tick);
        document.addEventListener('visibilitychange', visibility);
      } catch { /* The still illustration remains available. */ }
    })();
    return () => {
      cancelled = true; controller.abort(); cancelAnimationFrame(frame);
      observer.disconnect(); document.removeEventListener('visibilitychange', visibility); urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [paused, reduced, videoFailed]);
  return <div className={`motion-scene ${className}`} aria-hidden="true"
    onPointerMove={e => {
      if (paused || reduced || e.pointerType !== 'mouse') return;
      const box = e.currentTarget.getBoundingClientRect();
      pointer.current = { x: (e.clientX - box.left) / box.width - .5, y: (e.clientY - box.top) / box.height - .5 };
      e.currentTarget.style.setProperty('--scene-x', `${pointer.current.x * 8}px`);
      e.currentTarget.style.setProperty('--scene-y', `${pointer.current.y * 6}px`);
    }} onPointerLeave={e => { pointer.current = { x: 0, y: 0 }; e.currentTarget.style.setProperty('--scene-x', '0px'); e.currentTarget.style.setProperty('--scene-y', '0px'); }}>
    <img className={(ready || (videoReady && !videoFailed)) && !reduced ? 'scene-poster scene-hidden' : 'scene-poster'} src="/visuals/care-scene.svg" alt=""/>
    {!reduced && !videoFailed && <video ref={videoRef} className={`scene-video ${videoReady ? 'scene-ready' : ''}`} src="/visuals/care-motion.webm" muted loop playsInline preload="auto"
      onError={() => setVideoFailed(true)} onLoadedData={e => {
        const video = e.currentTarget;
        try {
          const probe = document.createElement('canvas'); probe.width = 1; probe.height = 1;
          const context = probe.getContext('2d');
          if (!context) { setVideoFailed(true); return; }
          context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
          if (context.getImageData(0, 0, 1, 1).data[3] > 0) { setVideoFailed(true); return; }
          setVideoReady(true);
        } catch { setVideoFailed(true); }
      }}/>} 
    <canvas ref={canvasRef} width="1140" height="720" className={ready && !reduced ? 'scene-canvas scene-ready' : 'scene-canvas'}/>
  </div>;
}

import React, { memo, useCallback, useEffect, useMemo, useRef } from "react";

function createFlakeSprite(size, innerAlpha, outerTint) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(255, 255, 255, ${innerAlpha})`);
  grad.addColorStop(0.45, `rgba(${outerTint}, ${innerAlpha * 0.65})`);
  grad.addColorStop(1, `rgba(${outerTint}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const SnowfallCanvas = memo(function SnowfallCanvas({ leftForSpotifyRef }) {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const snowflakesRef = useRef([]);
  const flakeCountRef = useRef(0);
  const sizeRef = useRef({ width: 0, height: 0 });
  const lastTimeRef = useRef(0);
  const inViewportRef = useRef(true);
  const cleanedUpRef = useRef(false);

  // Pre-render the 3 depth-layer radial sprites once per component lifetime.
  const sprites = useMemo(() => {
    if (typeof document === "undefined") return [];
    return [
      createFlakeSprite(14, 0.72, "215, 232, 255"),
      createFlakeSprite(22, 0.88, "232, 244, 255"),
      createFlakeSprite(32, 0.6, "220, 238, 255"),
    ];
  }, []);

  const initFlakes = useCallback((width, height) => {
    const targetCount = Math.min(48, Math.max(28, Math.round((width * height) / 18000)));
    const pool = snowflakesRef.current;

    if (pool.length !== targetCount) {
      const nextPool = new Array(targetCount);
      for (let i = 0; i < targetCount; i++) {
        const depthRand = Math.random();
        const layer = depthRand < 0.5 ? 0 : depthRand < 0.86 ? 1 : 2;
        const size =
          layer === 0
            ? 3.0 + Math.random() * 2.2
            : layer === 1
              ? 5.2 + Math.random() * 3.4
              : 10.5 + Math.random() * 6.0;
        const speed =
          layer === 0
            ? 22 + Math.random() * 16
            : layer === 1
              ? 40 + Math.random() * 24
              : 68 + Math.random() * 32;
        nextPool[i] = {
          layer,
          x: Math.random() * width,
          y: Math.random() * height,
          size,
          half: size * 0.5,
          speed,
          drift: (Math.random() - 0.35) * (layer === 2 ? 16 : 9),
          swayAmp: 6 + Math.random() * (layer === 2 ? 16 : 9),
          swayFreq: 0.45 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          alpha:
            layer === 0
              ? 0.24 + Math.random() * 0.22
              : layer === 1
                ? 0.44 + Math.random() * 0.3
                : 0.26 + Math.random() * 0.22,
        };
      }
      snowflakesRef.current = nextPool;
    } else {
      for (let i = 0; i < targetCount; i++) {
        pool[i].x = Math.random() * width;
        pool[i].y = Math.random() * height;
      }
    }
    flakeCountRef.current = targetCount;
  }, []);

  const pauseSnow = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const renderSnow = useCallback(
    (now) => {
      const canvas = canvasRef.current;
      if (
        !canvas ||
        cleanedUpRef.current ||
        leftForSpotifyRef.current ||
        !inViewportRef.current
      ) {
        animFrameRef.current = null;
        return;
      }

      const ctx = canvas.getContext("2d", { alpha: true });
      if (!ctx) {
        animFrameRef.current = null;
        return;
      }

      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      const { width, height } = sizeRef.current;
      const pool = snowflakesRef.current;
      const count = flakeCountRef.current;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < count; i++) {
        const f = pool[i];
        f.phase += f.swayFreq * dt;
        f.y += f.speed * dt;
        f.x += (f.drift + Math.sin(f.phase) * f.swayAmp) * dt;

        if (f.y - f.half > height) {
          f.y = -f.half;
          f.x = Math.random() * width;
        }
        if (f.x < -f.half) f.x = width + f.half;
        else if (f.x > width + f.half) f.x = -f.half;

        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprites[f.layer], f.x - f.half, f.y - f.half, f.size, f.size);
      }
      ctx.globalAlpha = 1;

      animFrameRef.current = requestAnimationFrame(renderSnow);
    },
    [leftForSpotifyRef, sprites]
  );

  const resumeSnow = useCallback(() => {
    if (
      !cleanedUpRef.current &&
      !leftForSpotifyRef.current &&
      inViewportRef.current &&
      document.visibilityState === "visible" &&
      animFrameRef.current === null
    ) {
      lastTimeRef.current = performance.now();
      animFrameRef.current = requestAnimationFrame(renderSnow);
    }
  }, [leftForSpotifyRef, renderSnow]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const width = canvas.clientWidth || window.innerWidth || 360;
    const height = canvas.clientHeight || window.innerHeight || 640;
    // Cap snow DPR at 1.5 so soft blurred particles stay crisp without heavy GPU fillrate cost.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    sizeRef.current = { width, height };
    initFlakes(width, height);
  }, [initFlakes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    cleanedUpRef.current = false;
    lastTimeRef.current = performance.now();
    resizeCanvas();

    let observer = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((e) => e.isIntersecting);
          inViewportRef.current = visible;
          if (visible) {
            resumeSnow();
          } else {
            pauseSnow();
          }
        },
        { threshold: 0.01 }
      );
      observer.observe(canvas);
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        pauseSnow();
      } else {
        resumeSnow();
      }
    };

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", pauseSnow);
    animFrameRef.current = requestAnimationFrame(renderSnow);

    return () => {
      cleanedUpRef.current = true;
      pauseSnow();
      if (observer) {
        observer.disconnect();
      }
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("orientationchange", resizeCanvas);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", pauseSnow);
      snowflakesRef.current = [];
      flakeCountRef.current = 0;
    };
  }, [pauseSnow, renderSnow, resizeCanvas, resumeSnow]);

  return <canvas ref={canvasRef} id="snowCanvas" aria-hidden="true" />;
});

export default SnowfallCanvas;

import React, { memo, useCallback, useEffect, useMemo, useRef } from "react";

function createSnowflakeEmojiSprite(glowColor, coreHighlight) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;

  const center = size * 0.5;

  // Soft radial frosty aura baked once into the sprite to avoid per-frame shadowBlur cost.
  const aura = g.createRadialGradient(center, center, 4, center, center, center * 0.85);
  aura.addColorStop(0, coreHighlight);
  aura.addColorStop(0.38, glowColor);
  aura.addColorStop(1, "rgba(130, 205, 255, 0)");
  g.fillStyle = aura;
  g.fillRect(0, 0, size, size);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = '76px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

  // Crisp luminous outer halo + icy-white core highlight
  g.save();
  g.shadowColor = "rgba(165, 225, 255, 0.95)";
  g.shadowBlur = 12;
  g.fillStyle = "#f4fbff";
  g.fillText("❄️", center, center + 2);
  g.restore();

  // Second sharp pass ensures crisp crystal edges without blurriness
  g.fillStyle = "#ffffff";
  g.fillText("❄️", center, center + 2);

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

  // Pre-render luminous icy-white / cool-blue ❄️ sprites once per mount.
  const sprites = useMemo(() => {
    if (typeof document === "undefined") return [];
    return [
      createSnowflakeEmojiSprite("rgba(155, 220, 255, 0.24)", "rgba(230, 248, 255, 0.34)"),
      createSnowflakeEmojiSprite("rgba(120, 200, 255, 0.28)", "rgba(210, 240, 255, 0.30)"),
    ];
  }, []);

  const initFlakes = useCallback((width, height) => {
    // Keep density minimal (8-15 visible snowflakes) for an elegant, uncluttered look.
    const targetCount = Math.min(14, Math.max(9, Math.round((width * height) / 38000)));
    const pool = snowflakesRef.current;

    if (pool.length !== targetCount) {
      const nextPool = new Array(targetCount);
      for (let i = 0; i < targetCount; i++) {
        const z = 0.2 + Math.random() * 0.8; // depth: 0.2 (far) .. 1.0 (near)
        const baseSize = 26 + z * 26; // crisp glowing crystal sizes across Z depth
        nextPool[i] = {
          spriteIdx: i % 2,
          z,
          x: Math.random() * width,
          y: Math.random() * height,
          size: baseSize,
          half: baseSize * 0.5,
          speedY: 14 + z * 18, // gentle floating descent (14..32 px/s)
          driftX: (Math.random() - 0.5) * (6 + z * 8),
          swayAmp: 6 + z * 12,
          swayFreq: 0.35 + Math.random() * 0.45,
          swayPhase: Math.random() * Math.PI * 2,
          rotX: Math.random() * Math.PI * 2,
          rotY: Math.random() * Math.PI * 2,
          rotZ: Math.random() * Math.PI * 2,
          velX: (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.65),
          velY: (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.75),
          velZ: (Math.random() - 0.5) * 0.5,
          baseAlpha: 0.48 + z * 0.44,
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
        f.swayPhase += f.swayFreq * dt;
        f.y += f.speedY * dt;
        f.x += (f.driftX + Math.sin(f.swayPhase) * f.swayAmp) * dt;

        f.rotX += f.velX * dt;
        f.rotY += f.velY * dt;
        f.rotZ += f.velZ * dt;

        if (f.y - f.size > height) {
          f.y = -f.size;
          f.x = Math.random() * width;
        }
        if (f.x < -f.size) f.x = width + f.size;
        else if (f.x > width + f.size) f.x = -f.size;

        // 3D perspective foreshortening along X & Y axes + subtle Z-depth scale
        const cosX = Math.cos(f.rotX);
        const cosY = Math.cos(f.rotY);
        const depthPerspective = 0.85 + (0.15 * (1 + Math.sin(f.rotX)) * f.z);
        const scaleX = (Math.abs(cosY) < 0.08 ? (cosY < 0 ? -0.08 : 0.08) : cosY) * depthPerspective;
        const scaleY = (Math.abs(cosX) < 0.08 ? (cosX < 0 ? -0.08 : 0.08) : cosX) * depthPerspective;
        const shimmer = 0.55 + 0.45 * Math.abs(cosX * cosY);

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rotZ);
        ctx.scale(scaleX, scaleY);
        ctx.globalAlpha = f.baseAlpha * shimmer;
        ctx.drawImage(sprites[f.spriteIdx], -f.half, -f.half, f.size, f.size);
        ctx.restore();
      }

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
    // Cap at 2x DPR so glowing ❄️ emoji crystals remain crisp without heavy fillrate cost.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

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

export const ANDROID_SPOTIFY_INTENT =
  "intent://open.spotify.com/#Intent;scheme=https;package=com.spotify.music;action=android.intent.action.VIEW;S.browser_fallback_url=https%3A%2F%2Fopen.spotify.com%2F;end";

export const DESKTOP_VIDEO_SRC = "New%20Project%20%5BC3E1D98%5D.mp4";
export const MOBILE_VIDEO_SRC = "new%20intro.mp4";

export function detectDevice() {
  if (typeof navigator === "undefined") {
    return { isAndroid: false, isIOS: false, isMobile: false };
  }
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isIOS =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return {
    isAndroid,
    isIOS,
    isMobile: isAndroid || isIOS,
  };
}

export async function launchSpotify({
  isAndroid,
  isIOS,
  launchedRef,
  leftForSpotifyRef,
  iosFallbackTimerRef,
}) {
  if (launchedRef.current) return;
  launchedRef.current = true;

  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  if (isLocal) {
    try {
      const res = await fetch("/open-spotify", { method: "POST" });
      if (res.ok) return;
    } catch {
      // Fall back to URI launch if the local helper endpoint is unavailable.
    }
  }

  if (isAndroid) {
    try {
      window.location.href = ANDROID_SPOTIFY_INTENT;
    } catch {
      // Gracefully ignore if Android/browser security blocks external intent navigation.
    }
    return;
  }

  if (isIOS) {
    try {
      window.location.href = "spotify://";
      iosFallbackTimerRef.current = setTimeout(() => {
        iosFallbackTimerRef.current = null;
        if (!leftForSpotifyRef.current && document.visibilityState === "visible") {
          window.location.replace("https://open.spotify.com/");
        }
      }, 1500);
    } catch {
      // Gracefully ignore if browser security blocks external navigation.
    }
    return;
  }

  try {
    window.location.href = "spotify:";
  } catch {
    // Gracefully ignore if external protocol navigation is blocked.
  }
}

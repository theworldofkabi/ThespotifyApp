import React, { memo, useCallback, useEffect, useRef } from "react";
import { DESKTOP_VIDEO_SRC, launchSpotify } from "../utils/spotifyRedirect";

const DesktopIntro = memo(function DesktopIntro() {
  const videoRef = useRef(null);
  const videoCompletedRef = useRef(false);
  const launchedRef = useRef(false);
  const leftForSpotifyRef = useRef(false);
  const iosFallbackTimerRef = useRef(null);
  const fullscreenBlockedRef = useRef(false);

  const updateVideoFit = useCallback(() => {
    const video = videoRef.current;
    if (
      !video ||
      leftForSpotifyRef.current ||
      !video.videoWidth ||
      !video.videoHeight ||
      !window.innerHeight
    ) {
      return;
    }
    const videoAspect = video.videoWidth / video.videoHeight;
    const viewportAspect = window.innerWidth / window.innerHeight;
    const aspectRatioDiff = Math.max(
      videoAspect / viewportAspect,
      viewportAspect / videoAspect
    );
    // Fill edge-to-edge when screen and video proportions are close; avoid heavy cropping otherwise.
    video.style.objectFit = aspectRatioDiff <= 1.45 ? "cover" : "contain";
  }, []);

  const enterFullscreen = useCallback(async () => {
    if (
      fullscreenBlockedRef.current ||
      document.fullscreenElement ||
      document.webkitFullscreenElement
    ) {
      return;
    }
    const root = document.documentElement;
    const requestFs = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!requestFs) {
      fullscreenBlockedRef.current = true;
      return;
    }
    try {
      await requestFs.call(root);
    } catch {
      fullscreenBlockedRef.current = true;
    }
  }, []);

  const handleVideoEnded = useCallback(() => {
    videoCompletedRef.current = true;
    launchSpotify({
      isAndroid: false,
      isIOS: false,
      launchedRef,
      leftForSpotifyRef,
      iosFallbackTimerRef,
    });
  }, []);

  const handleDocumentClick = useCallback(async () => {
    if (leftForSpotifyRef.current || videoCompletedRef.current) return;
    enterFullscreen();
    const video = videoRef.current;
    if (!video) return;
    if (video.muted) {
      video.muted = false;
    }
    if (video.paused && !video.ended) {
      try {
        await video.play();
      } catch {
        // Ignore if playback is blocked.
      }
    }
  }, [enterFullscreen]);

  const handlePageBackgrounded = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      if (!video.paused) {
        video.pause();
      }
      video.muted = true;
    }
    if (launchedRef.current) {
      leftForSpotifyRef.current = true;
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = true;
      video.play().catch(() => {
        // Wait for user click if autoplay is disabled by browser settings.
      });
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        handlePageBackgrounded();
      }
    };

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageBackgrounded);
    window.addEventListener("resize", updateVideoFit);
    window.addEventListener("orientationchange", updateVideoFit);

    return () => {
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageBackgrounded);
      window.removeEventListener("resize", updateVideoFit);
      window.removeEventListener("orientationchange", updateVideoFit);
    };
  }, [handleDocumentClick, handlePageBackgrounded, updateVideoFit]);

  return (
    <video
      ref={videoRef}
      id="video"
      src={DESKTOP_VIDEO_SRC}
      autoPlay
      muted
      playsInline
      webkit-playsinline="true"
      preload="auto"
      onLoadedMetadata={updateVideoFit}
      onEnded={handleVideoEnded}
    />
  );
});

export default DesktopIntro;

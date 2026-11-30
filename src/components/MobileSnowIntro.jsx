import React, { memo, useCallback, useEffect, useRef } from "react";
import SnowfallCanvas from "./SnowfallCanvas";
import { launchSpotify, MOBILE_VIDEO_SRC } from "../utils/spotifyRedirect";

const MobileSnowIntro = memo(function MobileSnowIntro({ isAndroid, isIOS }) {
  const videoRef = useRef(null);
  const videoCompletedRef = useRef(false);
  const launchedRef = useRef(false);
  const leftForSpotifyRef = useRef(false);
  const iosFallbackTimerRef = useRef(null);

  const handleVideoEnded = useCallback(() => {
    videoCompletedRef.current = true;
    document.body.style.cursor = "pointer";
  }, []);

  const handleVideoError = useCallback(() => {
    if (!videoCompletedRef.current) {
      videoCompletedRef.current = true;
      document.body.style.cursor = "pointer";
    }
  }, []);

  const triggerSpotifyLaunch = useCallback(() => {
    launchSpotify({
      isAndroid,
      isIOS,
      launchedRef,
      leftForSpotifyRef,
      iosFallbackTimerRef,
    });
  }, [isAndroid, isIOS]);

  const handleDocumentClick = useCallback(async () => {
    if (leftForSpotifyRef.current) return;
    if (videoCompletedRef.current) {
      triggerSpotifyLaunch();
      return;
    }

    const video = videoRef.current;
    if (!video) return;
    if (video.muted) {
      video.muted = false;
    }
    if (video.paused && !video.ended) {
      try {
        await video.play();
      } catch {
        // Ignore if playback is blocked by browser settings.
      }
    }
  }, [triggerSpotifyLaunch]);

  const handlePageBackgrounded = useCallback(() => {
    if (iosFallbackTimerRef.current !== null) {
      clearTimeout(iosFallbackTimerRef.current);
      iosFallbackTimerRef.current = null;
    }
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
        // Wait for user tap if autoplay is disabled by browser settings.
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

    return () => {
      if (iosFallbackTimerRef.current !== null) {
        clearTimeout(iosFallbackTimerRef.current);
        iosFallbackTimerRef.current = null;
      }
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageBackgrounded);
    };
  }, [handleDocumentClick, handlePageBackgrounded]);

  return (
    <div className="mobile-active">
      <SnowfallCanvas leftForSpotifyRef={leftForSpotifyRef} />
      <video
        ref={videoRef}
        id="video"
        src={MOBILE_VIDEO_SRC}
        autoPlay
        muted
        playsInline
        webkit-playsinline="true"
        preload="auto"
        onEnded={handleVideoEnded}
        onError={handleVideoError}
      />
    </div>
  );
});

export default MobileSnowIntro;

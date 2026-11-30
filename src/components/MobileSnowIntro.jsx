import React, { memo, useCallback, useEffect, useRef } from "react";
import { launchSpotify, MOBILE_VIDEO_SRC } from "../utils/spotifyRedirect";

const MobileSnowIntro = memo(function MobileSnowIntro({ isAndroid, isIOS }) {
  const videoRef = useRef(null);
  const videoCompletedRef = useRef(false);
  const launchedRef = useRef(false);
  const leftForSpotifyRef = useRef(false);
  const iosFallbackTimerRef = useRef(null);

  const attemptPlay = useCallback(() => {
    const video = videoRef.current;
    if (
      !video ||
      videoCompletedRef.current ||
      leftForSpotifyRef.current ||
      document.visibilityState !== "visible"
    ) {
      return;
    }
    if (video.paused) {
      video.play().catch(() => {
        // Wait for user tap if autoplay is blocked by browser settings.
      });
    }
  }, []);

  const handleCanPlay = useCallback(() => {
    attemptPlay();
  }, [attemptPlay]);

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
      attemptPlay();
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        handlePageBackgrounded();
      } else if (document.visibilityState === "visible") {
        attemptPlay();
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
  }, [attemptPlay, handleDocumentClick, handlePageBackgrounded]);

  return (
    <div className="mobile-active">
      <video
        ref={videoRef}
        id="video"
        src={MOBILE_VIDEO_SRC}
        autoPlay
        muted
        playsInline
        webkit-playsinline="true"
        preload="auto"
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
        onCanPlay={handleCanPlay}
        onEnded={handleVideoEnded}
        onError={handleVideoError}
      />
    </div>
  );
});

export default MobileSnowIntro;

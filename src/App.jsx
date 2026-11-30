import React, { Suspense, lazy, useMemo } from "react";
import { detectDevice } from "./utils/spotifyRedirect";

const MobileSnowIntro = lazy(() => import("./components/MobileSnowIntro"));
const DesktopIntro = lazy(() => import("./components/DesktopIntro"));

export default function App() {
  const { isAndroid, isIOS, isMobile } = useMemo(() => detectDevice(), []);

  return (
    <Suspense fallback={null}>
      {isMobile ? (
        <MobileSnowIntro isAndroid={isAndroid} isIOS={isIOS} />
      ) : (
        <DesktopIntro />
      )}
    </Suspense>
  );
}

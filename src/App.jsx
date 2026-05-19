import { useEffect, useRef, useState } from 'react';
import { useMediaPipe } from './hooks/useMediaPipe.js';
import { MathBoard } from './mathboard/MathBoard.jsx';

export default function App() {
  const videoRef = useRef(null);
  const { ready, error: modelError, detect } = useMediaPipe();
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [airEnabled, setAirEnabled] = useState(true);

  useEffect(() => {
    let stream;
    let cancelled = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (cancelled || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      } catch (error) {
        setCameraError(
          error.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access and reload.'
            : `Camera unavailable: ${error.message}`
        );
      }
    })();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, []);

  const blockingError = cameraError || modelError;

  return (
    <div className="app">
      <video ref={videoRef} className="camera-feed" playsInline muted />

      <MathBoard
        videoRef={videoRef}
        detect={detect}
        cameraReady={cameraReady}
        modelReady={ready}
        airEnabled={airEnabled}
        onAirToggle={() => setAirEnabled(value => !value)}
      />

      {blockingError && (
        <div className="blocking-overlay">
          <div className="blocking-card">
            <h1>Math AirBoard</h1>
            <p>{blockingError}</p>
            <span>You can still use the board with mouse and keyboard.</span>
          </div>
        </div>
      )}

      {!blockingError && (!cameraReady || !ready) && (
        <div className="loading-pill">
          <span className="loading-dot" />
          {!cameraReady ? 'Starting camera' : 'Loading hand tracking'}
        </div>
      )}
    </div>
  );
}

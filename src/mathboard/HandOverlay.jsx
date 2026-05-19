import { useEffect, useRef } from 'react';

// MediaPipe hand landmark connections for skeleton drawing
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // index
  [0, 9], [9, 10], [10, 11], [11, 12],  // middle
  [0, 13], [13, 14], [14, 15], [15, 16], // ring
  [0, 17], [17, 18], [18, 19], [19, 20], // pinky
  [5, 9], [9, 13], [13, 17],             // palm
];

export function HandOverlay({ resultRef, width, height }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf = 0;

    const draw = () => {
      const result = resultRef?.current;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (result?.landmarks?.length) {
        for (const hand of result.landmarks) {
          ctx.strokeStyle = '#0ea5e9';
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          for (const [a, b] of HAND_CONNECTIONS) {
            ctx.beginPath();
            ctx.moveTo((1 - hand[a].x) * width, hand[a].y * height);
            ctx.lineTo((1 - hand[b].x) * width, hand[b].y * height);
            ctx.stroke();
          }

          for (const lm of hand) {
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc((1 - lm.x) * width, lm.y * height, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          const tip = hand[8];
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc((1 - tip.x) * width, tip.y * height, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [resultRef, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: 'fixed',
        right: '18px',
        bottom: '18px',
        width: '210px',
        height: '118px',
        transform: 'scaleX(-1)',
        borderRadius: '20px',
        pointerEvents: 'none',
        zIndex: 13,
      }}
    />
  );
}

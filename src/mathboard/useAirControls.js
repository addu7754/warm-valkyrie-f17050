import { createObjectFromRecognition, createTextObject, objectAtPoint, TOOLS } from './boardStore.js';
import { getFingerPose, getPrimaryHand, getTwoHandPinch, isPinching, landmarkToScreen, pinchMetrics, smoothPoint } from './gestureControls.js';
import { recognizeShape } from './shapeRecognition.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function scaleObject(object, scale, dx, dy) {
  if (!object) return {};
  const next = {
    x: object.x + dx,
    y: object.y + dy,
    rotation: object.rotation || 0,
  };

  if (object.type === 'circle') return { ...next, radius: Math.max(8, object.radius * scale) };
  if (object.type === 'rectangle') {
    return {
      ...next,
      width: Math.max(12, object.width * scale),
      height: Math.max(12, object.height * scale),
    };
  }
  if (object.type === 'text' || object.type === 'equation') {
    return {
      ...next,
      width: Math.max(48, object.width * scale),
      fontSize: Math.max(12, object.fontSize * scale),
    };
  }
  if (object.points?.length) {
    return {
      ...next,
      points: object.points.map(value => value * scale),
    };
  }
  return next;
}

export function createAirController({
  videoRef,
  detect,
  getEnabled,
  getSize,
  getState,
  getEquation,
  getBoardPoint,
  getScale,
  panViewportBy,
  dispatch,
  setCursor,
  setPreview,
  setHud,
  resultRef,
}) {
  let raf = 0;
  let smooth = null;
  let wasPinching = false;
  let wasFingerWriting = false;
  let wasTwoFingerMoving = false;
  let drawing = null;
  let grab = null;
  let boardPan = null;
  let resize = null;
  let lastHudUpdate = 0;
  let lastErase = 0;
  let lastPlace = 0;

  const setHudThrottled = (payload, now) => {
    if (now - lastHudUpdate > 90) {
      setHud(payload);
      lastHudUpdate = now;
    }
  };

  const finishDrawing = () => {
    if (!drawing) return;
    const points = drawing.points;
    const mode = drawing.mode;
    const smart = drawing.smart;
    drawing = null;
    setPreview(null);
    if (points.length < 2) return;
    const shape = mode === TOOLS.SHAPE ? recognizeShape(points) : smart ? recognizeShape(points, { smartPen: true }) : null;
    const object = createObjectFromRecognition(shape, points);
    dispatch({ type: 'ADD_OBJECT', object });
  };

  const tick = (now) => {
    const enabled = getEnabled();
    const size = getSize();

    if (!enabled || !size.width || !size.height) {
      raf = requestAnimationFrame(tick);
      return;
    }

    const video = videoRef.current;
    const result = video ? detect(video, now) : null;
    if (resultRef) resultRef.current = result;
    const state = getState();
    const twoHand = getTwoHandPinch(result, size.width, size.height, Boolean(resize));

    if (twoHand.active && state.selectedId) {
      const selected = state.objects.find(object => object.id === state.selectedId);
      finishDrawing();
      smooth = smoothPoint(smooth, twoHand.midpoint, 0.28);
      const boardMidpoint = getBoardPoint(smooth);
      setCursor({ x: smooth.x, y: smooth.y, active: true, mode: 'resize', gesture: 'two-hand resize', tracking: true });
      setHudThrottled({ tracking: true, pinching: true, mode: 'two-hand resize', gesture: 'two-hand resize', ratio: null }, now);

      if (!resize && selected) {
        resize = {
          id: selected.id,
          base: JSON.parse(JSON.stringify(selected)),
          startDistance: twoHand.distance,
          startMidpoint: boardMidpoint,
        };
        dispatch({ type: 'BEGIN_MUTATION' });
      } else if (resize) {
        const scale = Math.max(0.15, Math.min(5, twoHand.distance / resize.startDistance));
        const dx = boardMidpoint.x - resize.startMidpoint.x;
        const dy = boardMidpoint.y - resize.startMidpoint.y;
        dispatch({ type: 'UPDATE_OBJECT_LIVE', id: resize.id, patch: scaleObject(resize.base, scale, dx, dy) });
      }

      wasPinching = false;
      wasFingerWriting = false;
      wasTwoFingerMoving = false;
      boardPan = null;
      raf = requestAnimationFrame(tick);
      return;
    }

    resize = null;
    const hand = getPrimaryHand(result);
    if (!hand) {
      smooth = null;
      wasPinching = false;
      wasFingerWriting = false;
      wasTwoFingerMoving = false;
      grab = null;
      boardPan = null;
      finishDrawing();
      setCursor(cursor => (cursor ? { ...cursor, tracking: false, active: false } : null));
      setHudThrottled({ tracking: false, pinching: false, mode: state.tool, gesture: 'hover', ratio: null }, now);
      raf = requestAnimationFrame(tick);
      return;
    }

    const metrics = pinchMetrics(hand, size.width, size.height);
    const pose = getFingerPose(hand, size.width, size.height);
    const index = landmarkToScreen(hand[8], size.width, size.height);
    const pinching = isPinching(metrics, wasPinching);
    const oneFingerWriting = !pinching && pose?.oneFinger && (state.tool === TOOLS.PEN || state.tool === TOOLS.SHAPE);
    const twoFingerMoving = !pinching && !oneFingerWriting && pose?.twoFinger;
    const nextPoint = twoFingerMoving ? pose.twoFingerPoint : oneFingerWriting ? pose.indexPoint : metrics?.point || index;
    smooth = smoothPoint(smooth, nextPoint, oneFingerWriting ? 0.42 : 0.34);
    const scale = getScale();
    const boardPoint = getBoardPoint(smooth);
    const drawStep = 4 / scale;
    const hitPadding = 34 / scale;
    const justStartedPinch = pinching && !wasPinching;
    const justEndedPinch = !pinching && wasPinching;
    const justStartedFingerWriting = oneFingerWriting && !wasFingerWriting;
    const justEndedFingerWriting = !oneFingerWriting && wasFingerWriting;
    const justStartedTwoFinger = twoFingerMoving && !wasTwoFingerMoving;
    const justEndedTwoFinger = !twoFingerMoving && wasTwoFingerMoving;
    const gesture = oneFingerWriting
      ? state.tool === TOOLS.SHAPE ? 'one-finger shape' : 'one-finger pen'
      : twoFingerMoving ? boardPan ? 'two-finger pan' : 'two-finger move'
      : pinching ? 'pinch'
      : pose?.openPalm ? 'open palm'
      : 'hover';
    const active = pinching || oneFingerWriting || twoFingerMoving;

    setCursor({ x: smooth.x, y: smooth.y, active, mode: state.tool, gesture, tracking: true });
    setHudThrottled({ tracking: true, pinching, mode: state.tool, gesture, ratio: metrics?.ratio || null }, now);

    if (justEndedFingerWriting) finishDrawing();
    if (justEndedTwoFinger && !pinching) {
      grab = null;
      boardPan = null;
    }

    if (justStartedFingerWriting) {
      grab = null;
      boardPan = null;
      drawing = { points: [boardPoint], mode: state.tool, smart: state.tool === TOOLS.PEN };
      setPreview({ points: [boardPoint.x, boardPoint.y], mode: state.tool });
    }

    if (oneFingerWriting && drawing) {
      const last = drawing.points[drawing.points.length - 1];
      if (distance(last, boardPoint) > drawStep) {
        drawing.points.push(boardPoint);
        setPreview({ points: drawing.points.flatMap(point => [point.x, point.y]), mode: drawing.mode });
      }
    }

    if (justStartedTwoFinger) {
      finishDrawing();
      const target = objectAtPoint(state.objects, boardPoint, hitPadding);
      if (target) {
        dispatch({ type: 'SELECT', id: target.id });
        dispatch({ type: 'BEGIN_MUTATION' });
        grab = {
          id: target.id,
          dx: boardPoint.x - target.x,
          dy: boardPoint.y - target.y,
        };
        boardPan = null;
      } else {
        dispatch({ type: 'SELECT', id: null, keepTool: true });
        grab = null;
        boardPan = smooth;
      }
    }

    if (twoFingerMoving && grab) {
      dispatch({ type: 'UPDATE_OBJECT_LIVE', id: grab.id, patch: { x: boardPoint.x - grab.dx, y: boardPoint.y - grab.dy } });
    } else if (twoFingerMoving && boardPan) {
      panViewportBy(smooth.x - boardPan.x, smooth.y - boardPan.y);
      boardPan = smooth;
    }

    if (justStartedPinch) {
      boardPan = null;
      if (state.tool === TOOLS.SELECT) {
        const target = objectAtPoint(state.objects, boardPoint, 28 / scale);
        if (target) {
          dispatch({ type: 'SELECT', id: target.id });
          dispatch({ type: 'BEGIN_MUTATION' });
          grab = {
            id: target.id,
            dx: boardPoint.x - target.x,
            dy: boardPoint.y - target.y,
          };
        } else {
          dispatch({ type: 'SELECT', id: null, keepTool: true });
        }
      }

      if (state.tool === TOOLS.PEN || state.tool === TOOLS.SHAPE) {
        drawing = { points: [boardPoint], mode: state.tool, smart: state.tool === TOOLS.PEN };
        setPreview({ points: [boardPoint.x, boardPoint.y], mode: state.tool });
      }

      if (state.tool === TOOLS.TEXT && now - lastPlace > 450) {
        const text = window.prompt('Text to place on board:', 'Theorem');
        if (text) dispatch({ type: 'ADD_OBJECT', object: createTextObject(text, boardPoint.x, boardPoint.y, 'text') });
        lastPlace = now;
      }

      if (state.tool === TOOLS.EQUATION && now - lastPlace > 350) {
        dispatch({ type: 'ADD_OBJECT', object: createTextObject(getEquation(), boardPoint.x, boardPoint.y, 'equation') });
        lastPlace = now;
      }

      if (state.tool === TOOLS.ERASER) {
        dispatch({ type: 'ERASE_AT', point: boardPoint, padding: hitPadding });
        lastErase = now;
      }
    }

    if (pinching) {
      if (grab) {
        dispatch({ type: 'UPDATE_OBJECT_LIVE', id: grab.id, patch: { x: boardPoint.x - grab.dx, y: boardPoint.y - grab.dy } });
      }

      if (drawing) {
        const last = drawing.points[drawing.points.length - 1];
        if (distance(last, boardPoint) > drawStep) {
          drawing.points.push(boardPoint);
          setPreview({ points: drawing.points.flatMap(point => [point.x, point.y]), mode: drawing.mode });
        }
      }

      if (state.tool === TOOLS.ERASER && now - lastErase > 120) {
        dispatch({ type: 'ERASE_AT', point: boardPoint, padding: hitPadding });
        lastErase = now;
      }
    }

    if (justEndedPinch) {
      finishDrawing();
      grab = null;
      boardPan = null;
    }

    wasPinching = pinching;
    wasFingerWriting = oneFingerWriting;
    wasTwoFingerMoving = twoFingerMoving;
    raf = requestAnimationFrame(tick);
  };

  raf = requestAnimationFrame(tick);

  return () => cancelAnimationFrame(raf);
}

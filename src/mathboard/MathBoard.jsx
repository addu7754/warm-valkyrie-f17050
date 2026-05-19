import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Layer, Line, Rect, Stage, Text } from 'react-konva';
import { AirCursor } from './AirCursor.jsx';
import { BoardObject } from './BoardObject.jsx';
import { boardReducer, createObjectFromRecognition, createPenStroke, createTextObject, initialBoardState, TOOLS } from './boardStore.js';
import { EquationPalette } from './EquationPalette.jsx';
import { downloadStagePng } from './exportBoard.js';
import { recognizeShape } from './shapeRecognition.js';
import { SelectionTransformer } from './SelectionTransformer.jsx';
import { Toolbar } from './Toolbar.jsx';
import { createAirController } from './useAirControls.js';
import { HandOverlay } from './HandOverlay.jsx';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const MIN_SCALE = 0.35;
const MAX_SCALE = 2.5;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function screenToBoardPoint(point, viewport) {
  return {
    x: (point.x - viewport.x) / viewport.scale,
    y: (point.y - viewport.y) / viewport.scale,
  };
}

function useWindowSize() {
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));

  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return size;
}

function Grid({ width, height, viewport }) {
  const lines = useMemo(() => {
    const out = [];
    const step = 48;
    const minX = Math.floor((-viewport.x / viewport.scale) / step) * step - step;
    const maxX = Math.ceil(((width - viewport.x) / viewport.scale) / step) * step + step;
    const minY = Math.floor((-viewport.y / viewport.scale) / step) * step - step;
    const maxY = Math.ceil(((height - viewport.y) / viewport.scale) / step) * step + step;
    for (let x = minX; x <= maxX; x += step) out.push({ points: [x, minY, x, maxY], key: `v-${x}` });
    for (let y = minY; y <= maxY; y += step) out.push({ points: [minX, y, maxX, y], key: `h-${y}` });
    return out;
  }, [width, height, viewport]);

  const viewBox = useMemo(() => ({
    x: -viewport.x / viewport.scale,
    y: -viewport.y / viewport.scale,
    width: width / viewport.scale,
    height: height / viewport.scale,
  }), [height, viewport, width]);

  return (
    <>
      <Rect x={viewBox.x} y={viewBox.y} width={viewBox.width} height={viewBox.height} fill="#f8fafc" listening={false} />
      {lines.map(line => (
        <Line key={line.key} points={line.points} stroke="#dbeafe" strokeWidth={1 / viewport.scale} opacity={0.55} listening={false} />
      ))}
      <Line points={[viewBox.x, 0, viewBox.x + viewBox.width, 0]} stroke="#bfdbfe" strokeWidth={2 / viewport.scale} opacity={0.45} listening={false} />
      <Line points={[0, viewBox.y, 0, viewBox.y + viewBox.height]} stroke="#bfdbfe" strokeWidth={2 / viewport.scale} opacity={0.45} listening={false} />
    </>
  );
}

function getStagePoint(stage) {
  const point = stage.getPointerPosition();
  return point ? { x: point.x, y: point.y } : null;
}

export function MathBoard({ videoRef, detect, cameraReady, modelReady, airEnabled, onAirToggle }) {
  const stageRef = useRef(null);
  const stateRef = useRef(initialBoardState);
  const sizeRef = useRef({ width: window.innerWidth, height: window.innerHeight });
  const viewportRef = useRef({ x: 0, y: 0, scale: 1 });
  const drawingRef = useRef(null);
  const panningRef = useRef(null);
  const spacePressedRef = useRef(false);
  const resultRef = useRef(null);
  const [state, dispatch] = useReducer(boardReducer, initialBoardState);
  const [preview, setPreview] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [hud, setHud] = useState({ tracking: false, pinching: false, mode: initialBoardState.tool, gesture: 'hover', ratio: null });
  const [viewport, setViewport] = useState({ x: 0, y: 0, scale: 1 });
  const [selectedEquation, setSelectedEquation] = useState('a² + b² = c²');
  const size = useWindowSize();

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  const screenToBoard = useCallback((point) => screenToBoardPoint(point, viewportRef.current), []);

  const panViewportBy = useCallback((dx, dy) => {
    setViewport(current => ({
      ...current,
      x: current.x + dx,
      y: current.y + dy,
    }));
  }, []);

  const zoomViewportAt = useCallback((screenPoint, nextScale) => {
    setViewport(current => {
      const scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      const boardPoint = screenToBoardPoint(screenPoint, current);
      return {
        x: screenPoint.x - boardPoint.x * scale,
        y: screenPoint.y - boardPoint.y * scale,
        scale,
      };
    });
  }, []);

  const finishDrawing = useCallback(() => {
    const drawing = drawingRef.current;
    drawingRef.current = null;
    setPreview(null);
    if (!drawing || drawing.points.length < 2) return;

    const shape = drawing.mode === TOOLS.SHAPE
      ? recognizeShape(drawing.points)
      : drawing.mode === TOOLS.PEN ? recognizeShape(drawing.points, { smartPen: true }) : null;
    const object = shape ? createObjectFromRecognition(shape, drawing.points) : createPenStroke(drawing.points);

    dispatch({ type: 'ADD_OBJECT', object });
  }, []);

  const startDrawing = useCallback((point, mode) => {
    drawingRef.current = { mode, points: [point] };
    setPreview({ mode, points: [point.x, point.y] });
  }, []);

  const continueDrawing = useCallback((point) => {
    const drawing = drawingRef.current;
    if (!drawing) return;
    const last = drawing.points[drawing.points.length - 1];
    if (distance(last, point) < 3) return;
    drawing.points.push(point);
    setPreview({ mode: drawing.mode, points: drawing.points.flatMap(p => [p.x, p.y]) });
  }, []);

  const placeText = useCallback((point) => {
    const value = window.prompt('Text to place on board:', 'Given △ABC');
    if (!value) return;
    dispatch({ type: 'ADD_OBJECT', object: createTextObject(value, point.x, point.y, 'text') });
  }, []);

  const placeEquation = useCallback((point) => {
    dispatch({ type: 'ADD_OBJECT', object: createTextObject(selectedEquation, point.x, point.y, 'equation') });
  }, [selectedEquation]);

  const editText = useCallback((object) => {
    const value = window.prompt('Edit text:', object.text);
    if (!value) return;
    dispatch({ type: 'UPDATE_OBJECT', id: object.id, patch: { text: value, width: Math.max(80, value.length * 18) } });
  }, []);

  const handleStageDown = useCallback((event) => {
    const stage = event.target.getStage();
    const screenPoint = getStagePoint(stage);
    if (!screenPoint) return;

    if (event.evt.button === 1 || event.evt.button === 2 || spacePressedRef.current) {
      finishDrawing();
      panningRef.current = screenPoint;
      event.evt.preventDefault();
      return;
    }

    const point = screenToBoard(screenPoint);

    if (event.target === stage && state.tool === TOOLS.SELECT) {
      dispatch({ type: 'SELECT', id: null, keepTool: true });
      return;
    }

    if (event.target !== stage) return;

    if (state.tool === TOOLS.PEN || state.tool === TOOLS.SHAPE) startDrawing(point, state.tool);
    if (state.tool === TOOLS.TEXT) placeText(point);
    if (state.tool === TOOLS.EQUATION) placeEquation(point);
    if (state.tool === TOOLS.ERASER) dispatch({ type: 'ERASE_AT', point, padding: 30 / viewportRef.current.scale });
  }, [finishDrawing, placeEquation, placeText, screenToBoard, startDrawing, state.tool]);

  const handleStageMove = useCallback((event) => {
    const stage = event.target.getStage();
    const screenPoint = getStagePoint(stage);
    if (!screenPoint) return;

    if (panningRef.current) {
      panViewportBy(screenPoint.x - panningRef.current.x, screenPoint.y - panningRef.current.y);
      panningRef.current = screenPoint;
      return;
    }

    const point = screenToBoard(screenPoint);
    continueDrawing(point);
    if (state.tool === TOOLS.ERASER && event.evt.buttons === 1) dispatch({ type: 'ERASE_AT', point, padding: 30 / viewportRef.current.scale });
  }, [continueDrawing, panViewportBy, screenToBoard, state.tool]);

  const handleStageUp = useCallback(() => {
    if (panningRef.current) {
      panningRef.current = null;
      return;
    }
    finishDrawing();
  }, [finishDrawing]);

  const handleWheel = useCallback((event) => {
    event.evt.preventDefault();
    finishDrawing();

    const stage = event.target.getStage();
    const screenPoint = getStagePoint(stage) || { x: sizeRef.current.width / 2, y: sizeRef.current.height / 2 };
    if (event.evt.ctrlKey || event.evt.metaKey) {
      zoomViewportAt(screenPoint, viewportRef.current.scale * Math.exp(-event.evt.deltaY * 0.002));
      return;
    }

    panViewportBy(-event.evt.deltaX, -event.evt.deltaY);
  }, [finishDrawing, panViewportBy, zoomViewportAt]);

  const handleToolChange = useCallback((tool) => {
    finishDrawing();
    dispatch({ type: 'SET_TOOL', tool });
  }, [finishDrawing]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      const target = event.target;
      const editingInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (editingInput) return;
      if (event.code === 'Space') {
        event.preventDefault();
        spacePressedRef.current = true;
        return;
      }

      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'REDO' : 'UNDO' });
      } else if ((event.ctrlKey || event.metaKey) && key === 'y') {
        event.preventDefault();
        dispatch({ type: 'REDO' });
      } else if (key === 'backspace' || key === 'delete') {
        event.preventDefault();
        dispatch({ type: 'DELETE_SELECTED' });
      } else if (key === 'v') dispatch({ type: 'SET_TOOL', tool: TOOLS.SELECT });
      else if (key === 'p') dispatch({ type: 'SET_TOOL', tool: TOOLS.PEN });
      else if (key === 's') dispatch({ type: 'SET_TOOL', tool: TOOLS.SHAPE });
      else if (key === 't') dispatch({ type: 'SET_TOOL', tool: TOOLS.TEXT });
      else if (key === 'q') dispatch({ type: 'SET_TOOL', tool: TOOLS.EQUATION });
      else if (key === 'e') dispatch({ type: 'SET_TOOL', tool: TOOLS.ERASER });
    };
    const onKeyUp = (event) => {
      if (event.code === 'Space') spacePressedRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!detect || !videoRef || !airEnabled || !cameraReady || !modelReady) {
      setCursor(cursorState => (cursorState ? { ...cursorState, tracking: false, active: false } : null));
      return undefined;
    }

    return createAirController({
      videoRef,
      detect,
      getEnabled: () => airEnabled,
      getSize: () => sizeRef.current,
      getState: () => stateRef.current,
      getEquation: () => selectedEquation,
      getBoardPoint: screenToBoard,
      getScale: () => viewportRef.current.scale,
      panViewportBy,
      dispatch,
      setCursor,
      setPreview,
      setHud,
      resultRef,
    });
  }, [airEnabled, cameraReady, detect, modelReady, panViewportBy, screenToBoard, selectedEquation, videoRef]);

  const selectedObject = state.objects.find(object => object.id === state.selectedId);

  return (
    <div className="mathboard-shell">
      <Toolbar
        tool={state.tool}
        onToolChange={handleToolChange}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onClear={() => dispatch({ type: 'CLEAR' })}
        onExport={() => downloadStagePng(stageRef.current)}
        canUndo={state.history.length > 0}
        canRedo={state.future.length > 0}
        objectCount={state.objects.length}
      />

      <div className="air-status panel">
        <button className={airEnabled ? 'air-toggle active' : 'air-toggle'} type="button" onClick={onAirToggle}>
          {airEnabled ? 'Air control ON' : 'Air control OFF'}
        </button>
        <div className="status-row"><span>Camera</span><strong>{cameraReady ? 'ready' : 'waiting'}</strong></div>
        <div className="status-row"><span>Hand model</span><strong>{modelReady ? 'ready' : 'loading'}</strong></div>
        <div className="status-row"><span>Tracking</span><strong>{hud.tracking ? 'hand found' : 'no hand'}</strong></div>
        <div className="status-row"><span>Gesture</span><strong>{hud.gesture || (hud.pinching ? 'pinch' : 'hover')}</strong></div>
        <div className="hint-text">Infinite board: scroll to move, Ctrl+scroll to zoom, hold Space to drag. Air: 1 finger writes, 2 fingers move/pan.</div>
      </div>

      <EquationPalette visible={state.tool === TOOLS.EQUATION} onInsert={setSelectedEquation} />

      <div className="selected-equation panel">
        <span>Equation:</span>
        <strong>{selectedEquation}</strong>
      </div>

      {selectedObject && (
        <div className="property-panel panel">
          <strong>{selectedObject.type}</strong>
          <span>ID {selectedObject.id}</span>
          <button type="button" onClick={() => dispatch({ type: 'DELETE_SELECTED' })}>Delete selected</button>
        </div>
      )}

      {airEnabled && cameraReady && modelReady && (
        <HandOverlay resultRef={resultRef} width={320} height={180} />
      )}

      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        className="board-stage"
        onMouseDown={handleStageDown}
        onMouseMove={handleStageMove}
        onMouseUp={handleStageUp}
        onMouseLeave={handleStageUp}
        onTouchStart={handleStageDown}
        onTouchMove={handleStageMove}
        onTouchEnd={handleStageUp}
        onWheel={handleWheel}
        onContextMenu={event => event.evt.preventDefault()}
      >
        <Layer x={viewport.x} y={viewport.y} scaleX={viewport.scale} scaleY={viewport.scale}>
          <Grid width={size.width} height={size.height} viewport={viewport} />
        </Layer>
        <Layer x={viewport.x} y={viewport.y} scaleX={viewport.scale} scaleY={viewport.scale}>
          {state.objects.map(object => (
            <BoardObject
              key={object.id}
              object={object}
              isSelected={object.id === state.selectedId}
              onSelect={id => dispatch({ type: 'SELECT', id })}
              onChange={(id, patch) => dispatch({ type: 'UPDATE_OBJECT', id, patch })}
              onTextEdit={editText}
            />
          ))}
          {preview && (
            <Line
              points={preview.points}
              stroke={preview.mode === TOOLS.SHAPE ? '#0284c7' : '#0f172a'}
              strokeWidth={4}
              dash={preview.mode === TOOLS.SHAPE ? [12, 7] : undefined}
              lineCap="round"
              lineJoin="round"
              tension={preview.mode === TOOLS.PEN ? 0.42 : 0}
              listening={false}
            />
          )}
          <SelectionTransformer selectedId={state.selectedId} stageRef={stageRef} />
        </Layer>
        <Layer>
          <Text
            x={Math.max(24, size.width - 390)}
            y={size.height - 54}
            text={`Infinite board • ${Math.round(viewport.scale * 100)}% zoom`}
            fontSize={18}
            fill="#94a3b8"
            listening={false}
          />
          <AirCursor cursor={cursor} active={Boolean(cursor?.active)} mode={state.tool} tracking={Boolean(cursor?.tracking)} />
        </Layer>
      </Stage>
    </div>
  );
}

import { nanoid } from 'nanoid';

export const TOOLS = {
  SELECT: 'select',
  PEN: 'pen',
  SHAPE: 'shape',
  TEXT: 'text',
  EQUATION: 'equation',
  ERASER: 'eraser',
};

export const DEFAULT_STYLE = {
  stroke: '#0f172a',
  fill: 'transparent',
  strokeWidth: 4,
};

export const initialBoardState = {
  objects: [],
  selectedId: null,
  tool: TOOLS.PEN,
  history: [],
  future: [],
};

function snapshot(state) {
  return {
    objects: state.objects.map(object => ({
      ...object,
      points: object.points ? [...object.points] : undefined,
      style: object.style ? { ...object.style } : undefined,
    })),
    selectedId: state.selectedId,
  };
}

function withHistory(state, next) {
  return {
    ...state,
    ...next,
    history: [...state.history.slice(-79), snapshot(state)],
    future: [],
  };
}

function normalizePoints(points) {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    points: points.flatMap(p => [p.x - minX, p.y - minY]),
  };
}

function numberPointsToObjects(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 2) out.push({ x: points[i], y: points[i + 1] });
  return out;
}

export function createPenStroke(points, style = DEFAULT_STYLE) {
  const normalized = normalizePoints(points);
  return {
    id: nanoid(8),
    type: 'penStroke',
    x: normalized.x,
    y: normalized.y,
    points: normalized.points,
    rotation: 0,
    style: { ...style, fill: 'transparent' },
  };
}

export function createObjectFromRecognition(shape, rawPoints, style = DEFAULT_STYLE) {
  if (!shape) return createPenStroke(rawPoints, style);

  if (shape.type === 'line') {
    const [x1, y1, x2, y2] = shape.points;
    return {
      id: nanoid(8),
      type: 'line',
      x: x1,
      y: y1,
      points: [0, 0, x2 - x1, y2 - y1],
      rotation: 0,
      style: { ...style, fill: 'transparent' },
    };
  }

  if (shape.type === 'triangle') {
    const normalized = normalizePoints(numberPointsToObjects(shape.points));
    return {
      id: nanoid(8),
      type: 'triangle',
      x: normalized.x,
      y: normalized.y,
      points: normalized.points,
      rotation: 0,
      style: { ...style, fill: 'rgba(56, 189, 248, 0.08)' },
    };
  }

  if (shape.type === 'rectangle') {
    return {
      id: nanoid(8),
      type: 'rectangle',
      x: shape.x,
      y: shape.y,
      width: shape.width,
      height: shape.height,
      rotation: 0,
      style: { ...style, fill: 'rgba(34, 197, 94, 0.08)' },
    };
  }

  if (shape.type === 'circle') {
    return {
      id: nanoid(8),
      type: 'circle',
      x: shape.x,
      y: shape.y,
      radius: shape.radius,
      rotation: 0,
      style: { ...style, fill: 'rgba(168, 85, 247, 0.08)' },
    };
  }

  return createPenStroke(rawPoints, style);
}

export function createTextObject(text, x, y, type = 'text') {
  return {
    id: nanoid(8),
    type,
    x,
    y,
    width: Math.max(130, text.length * 18),
    text,
    fontSize: type === 'equation' ? 34 : 28,
    rotation: 0,
    style: {
      stroke: '#0f172a',
      fill: '#0f172a',
      strokeWidth: 1,
    },
  };
}

function objectBounds(object) {
  if (object.type === 'circle') {
    return {
      minX: object.x - object.radius,
      maxX: object.x + object.radius,
      minY: object.y - object.radius,
      maxY: object.y + object.radius,
    };
  }

  if (object.type === 'rectangle') {
    return {
      minX: object.x,
      maxX: object.x + object.width,
      minY: object.y,
      maxY: object.y + object.height,
    };
  }

  if (object.type === 'text' || object.type === 'equation') {
    return {
      minX: object.x,
      maxX: object.x + object.width,
      minY: object.y,
      maxY: object.y + object.fontSize * 1.35,
    };
  }

  if (object.points?.length) {
    const xs = [];
    const ys = [];
    for (let i = 0; i < object.points.length; i += 2) {
      xs.push(object.x + object.points[i]);
      ys.push(object.y + object.points[i + 1]);
    }
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };
  }

  return { minX: object.x, maxX: object.x, minY: object.y, maxY: object.y };
}

export function objectAtPoint(objects, point, padding = 22) {
  for (let i = objects.length - 1; i >= 0; i--) {
    const box = objectBounds(objects[i]);
    if (
      point.x >= box.minX - padding &&
      point.x <= box.maxX + padding &&
      point.y >= box.minY - padding &&
      point.y <= box.maxY + padding
    ) {
      return objects[i];
    }
  }
  return null;
}

export function boardReducer(state, action) {
  switch (action.type) {
    case 'SET_TOOL':
      return { ...state, tool: action.tool, selectedId: action.tool === TOOLS.SELECT ? state.selectedId : null };
    case 'SELECT':
      return { ...state, selectedId: action.id || null, tool: action.keepTool ? state.tool : TOOLS.SELECT };
    case 'ADD_OBJECT':
      return withHistory(state, {
        objects: [...state.objects, action.object],
        selectedId: action.select === false ? state.selectedId : action.object.id,
      });
    case 'UPDATE_OBJECT':
      return withHistory(state, {
        objects: state.objects.map(object => object.id === action.id ? { ...object, ...action.patch } : object),
      });
    case 'BEGIN_MUTATION':
      return {
        ...state,
        history: [...state.history.slice(-79), snapshot(state)],
        future: [],
      };
    case 'UPDATE_OBJECT_LIVE':
      return {
        ...state,
        objects: state.objects.map(object => object.id === action.id ? { ...object, ...action.patch } : object),
      };
    case 'DELETE_SELECTED':
      if (!state.selectedId) return state;
      return withHistory(state, {
        objects: state.objects.filter(object => object.id !== state.selectedId),
        selectedId: null,
      });
    case 'ERASE_AT': {
      const target = objectAtPoint(state.objects, action.point, action.padding);
      if (!target) return state;
      return withHistory(state, {
        objects: state.objects.filter(object => object.id !== target.id),
        selectedId: state.selectedId === target.id ? null : state.selectedId,
      });
    }
    case 'CLEAR':
      if (!state.objects.length) return state;
      return withHistory(state, { objects: [], selectedId: null });
    case 'UNDO': {
      const previous = state.history[state.history.length - 1];
      if (!previous) return state;
      return {
        ...state,
        objects: previous.objects,
        selectedId: previous.selectedId,
        history: state.history.slice(0, -1),
        future: [snapshot(state), ...state.future],
      };
    }
    case 'REDO': {
      const next = state.future[0];
      if (!next) return state;
      return {
        ...state,
        objects: next.objects,
        selectedId: next.selectedId,
        history: [...state.history, snapshot(state)],
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}

import { TOOLS } from './boardStore.js';

const TOOL_ITEMS = [
  { id: TOOLS.PEN, label: 'Pen', key: 'P' },
  { id: TOOLS.SHAPE, label: 'Smart Shape', key: 'S' },
  { id: TOOLS.SELECT, label: 'Select', key: 'V' },
  { id: TOOLS.TEXT, label: 'Text', key: 'T' },
  { id: TOOLS.EQUATION, label: 'Equation', key: 'Q' },
  { id: TOOLS.ERASER, label: 'Eraser', key: 'E' },
];

export function Toolbar({ tool, onToolChange, onUndo, onRedo, onClear, onExport, canUndo, canRedo, objectCount }) {
  return (
    <div className="toolbar panel">
      <div className="toolbar-brand">
        <span className="brand-mark">∴</span>
        <div>
          <strong>Math AirBoard</strong>
          <small>{objectCount} objects</small>
        </div>
      </div>
      <div className="toolbar-tools">
        {TOOL_ITEMS.map(item => (
          <button
            key={item.id}
            className={tool === item.id ? 'tool-btn active' : 'tool-btn'}
            onClick={() => onToolChange(item.id)}
            type="button"
          >
            <span>{item.label}</span>
            <kbd>{item.key}</kbd>
          </button>
        ))}
      </div>
      <div className="toolbar-actions">
        <button className="action-btn" onClick={onUndo} disabled={!canUndo} type="button">Undo</button>
        <button className="action-btn" onClick={onRedo} disabled={!canRedo} type="button">Redo</button>
        <button className="action-btn danger" onClick={onClear} type="button">Clear</button>
        <button className="action-btn primary" onClick={onExport} type="button">Export PNG</button>
      </div>
    </div>
  );
}

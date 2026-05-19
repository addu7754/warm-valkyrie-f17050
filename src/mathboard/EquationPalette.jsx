import { EQUATION_SHORTCUTS } from './equationShortcuts.js';

export function EquationPalette({ visible, onInsert }) {
  if (!visible) return null;

  return (
    <div className="equation-palette panel">
      <div className="palette-title">Equation snippets</div>
      <div className="equation-grid">
        {EQUATION_SHORTCUTS.map(item => (
          <button key={item.label} type="button" onClick={() => onInsert(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

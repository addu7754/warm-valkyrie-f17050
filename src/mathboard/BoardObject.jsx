import { Circle, Line, Rect, Text } from 'react-konva';

function commonProps(object, isSelected, onSelect, onChange) {
  return {
    id: object.id,
    x: object.x,
    y: object.y,
    rotation: object.rotation || 0,
    draggable: true,
    onClick: event => {
      event.cancelBubble = true;
      onSelect(object.id);
    },
    onTap: event => {
      event.cancelBubble = true;
      onSelect(object.id);
    },
    onDragStart: () => onSelect(object.id),
    onDragEnd: event => onChange(object.id, { x: event.target.x(), y: event.target.y() }),
    shadowColor: isSelected ? '#38bdf8' : 'transparent',
    shadowBlur: isSelected ? 12 : 0,
  };
}

function lineTransformPatch(object, node) {
  const scaleX = node.scaleX();
  const scaleY = node.scaleY();
  const points = object.points.map((value, index) => value * (index % 2 === 0 ? scaleX : scaleY));
  const patch = { x: node.x(), y: node.y(), rotation: node.rotation(), points };
  node.scaleX(1);
  node.scaleY(1);
  return patch;
}

export function BoardObject({ object, isSelected, onSelect, onChange, onTextEdit }) {
  const style = object.style || {};

  if (object.type === 'rectangle') {
    return (
      <Rect
        {...commonProps(object, isSelected, onSelect, onChange)}
        width={object.width}
        height={object.height}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={style.strokeWidth}
        onTransformEnd={event => {
          const node = event.target;
          const width = Math.max(8, object.width * node.scaleX());
          const height = Math.max(8, object.height * node.scaleY());
          const patch = { x: node.x(), y: node.y(), width, height, rotation: node.rotation() };
          node.scaleX(1);
          node.scaleY(1);
          onChange(object.id, patch);
        }}
      />
    );
  }

  if (object.type === 'circle') {
    return (
      <Circle
        {...commonProps(object, isSelected, onSelect, onChange)}
        radius={object.radius}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={style.strokeWidth}
        onTransformEnd={event => {
          const node = event.target;
          const scale = (Math.abs(node.scaleX()) + Math.abs(node.scaleY())) / 2;
          const patch = { x: node.x(), y: node.y(), radius: Math.max(8, object.radius * scale), rotation: node.rotation() };
          node.scaleX(1);
          node.scaleY(1);
          onChange(object.id, patch);
        }}
      />
    );
  }

  if (object.type === 'text' || object.type === 'equation') {
    return (
      <Text
        {...commonProps(object, isSelected, onSelect, onChange)}
        text={object.text}
        width={object.width}
        fontSize={object.fontSize}
        fontFamily="Inter, Arial, sans-serif"
        fontStyle={object.type === 'equation' ? '700' : '500'}
        fill={style.fill}
        padding={6}
        onDblClick={() => onTextEdit(object)}
        onDblTap={() => onTextEdit(object)}
        onTransformEnd={event => {
          const node = event.target;
          const width = Math.max(40, object.width * node.scaleX());
          const fontSize = Math.max(12, object.fontSize * node.scaleY());
          const patch = { x: node.x(), y: node.y(), width, fontSize, rotation: node.rotation() };
          node.scaleX(1);
          node.scaleY(1);
          onChange(object.id, patch);
        }}
      />
    );
  }

  const closed = object.type === 'triangle';
  return (
    <Line
      {...commonProps(object, isSelected, onSelect, onChange)}
      points={object.points}
      closed={closed}
      tension={object.type === 'penStroke' ? 0.42 : 0}
      lineCap="round"
      lineJoin="round"
      stroke={style.stroke}
      fill={closed ? style.fill : undefined}
      strokeWidth={style.strokeWidth}
      hitStrokeWidth={Math.max(24, style.strokeWidth * 4)}
      onTransformEnd={event => onChange(object.id, lineTransformPatch(object, event.target))}
    />
  );
}

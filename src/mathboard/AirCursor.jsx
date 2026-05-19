import { Circle, Group, Ring, Text } from 'react-konva';

export function AirCursor({ cursor, active, mode, tracking }) {
  if (!cursor || !tracking) return null;
  const label = cursor.gesture || (active ? 'pinch' : mode);

  return (
    <Group x={cursor.x} y={cursor.y} listening={false}>
      {/* Outer glow ring */}
      <Ring
        innerRadius={active ? 18 : 22}
        outerRadius={active ? 34 : 40}
        stroke={active ? '#f97316' : '#0ea5e9'}
        strokeWidth={4}
        opacity={0.45}
      />
      {/* Inner solid ring */}
      <Ring
        innerRadius={active ? 8 : 10}
        outerRadius={active ? 16 : 20}
        stroke={active ? '#f97316' : '#0ea5e9'}
        strokeWidth={active ? 4 : 3}
        opacity={0.95}
      />
      {/* Center dot */}
      <Circle
        radius={active ? 6 : 4}
        fill={active ? '#f97316' : '#0ea5e9'}
        shadowColor={active ? '#fdba74' : '#7dd3fc'}
        shadowBlur={active ? 20 : 14}
        shadowOpacity={0.9}
      />
      {/* Mode label */}
      <Text
        x={22}
        y={-40}
        text={`${active ? '✋' : '👆'} ${label.toUpperCase()}`}
        fontSize={13}
        fontStyle="bold"
        fill={active ? '#c2410c' : '#0369a1'}
        padding={5}
        background={active ? '#fff7ed' : '#e0f2fe'}
      />
    </Group>
  );
}

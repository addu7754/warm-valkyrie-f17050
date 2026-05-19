import { useEffect, useRef } from 'react';
import { Transformer } from 'react-konva';

export function SelectionTransformer({ selectedId, stageRef }) {
  const transformerRef = useRef(null);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;

    if (!selectedId) {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
      return;
    }

    const selectedNode = stage.findOne(`#${selectedId}`);
    transformer.nodes(selectedNode ? [selectedNode] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, stageRef]);

  return (
    <Transformer
      ref={transformerRef}
      rotateEnabled
      enabledAnchors={[
        'top-left',
        'top-center',
        'top-right',
        'middle-left',
        'middle-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
      ]}
      anchorSize={12}
      anchorCornerRadius={8}
      anchorStroke="#0284c7"
      anchorFill="#f8fafc"
      borderStroke="#0284c7"
      borderDash={[7, 5]}
      boundBoxFunc={(oldBox, newBox) => {
        if (newBox.width < 12 || newBox.height < 12) return oldBox;
        return newBox;
      }}
    />
  );
}

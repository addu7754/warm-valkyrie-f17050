export function downloadStagePng(stage, filename = 'math-airboard.png') {
  if (!stage) return;
  const dataUrl = stage.toDataURL({ pixelRatio: 2, mimeType: 'image/png' });
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}


import { useRef, useState, useEffect } from 'react';
import { useFileStore } from "@/lib/store";

export function DirectDrawCanvas({ pageIndex }: { pageIndex: number }) {
  const { addLayer, drawMode, drawColor, drawBrushSize, drawCanvasTrigger } = useFileStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const lastTriggerRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 595;
    canvas.height = 842;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    saveToHistory();
  }, [pageIndex]);

  useEffect(() => {
    if (
      drawCanvasTrigger.timestamp > lastTriggerRef.current && 
      drawCanvasTrigger.action &&
      drawCanvasTrigger.targetPage === pageIndex
    ) {
      lastTriggerRef.current = drawCanvasTrigger.timestamp;
      
      switch (drawCanvasTrigger.action) {
        case 'save':
          handleSave();
          break;
        case 'clear':
          handleClear();
          break;
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
      }
    }
  }, [drawCanvasTrigger, pageIndex]);

  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(imageData);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newIndex = historyIndex - 1;
    ctx.putImageData(history[newIndex], 0, 0);
    setHistoryIndex(newIndex);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newIndex = historyIndex + 1;
    ctx.putImageData(history[newIndex], 0, 0);
    setHistoryIndex(newIndex);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    saveToHistory();
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    addLayer({
      id: Date.now(),
      type: 'image',
      content: canvas.toDataURL('image/png'),
      x: 0,
      y: 0,
      page: pageIndex,
      width: 595,
      height: 842,
    });

    handleClear();
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    setStartPos({ x, y });

    if (drawMode === 'pen' || drawMode === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.strokeStyle = drawMode === 'eraser' ? 'rgba(255, 255, 255, 1)' : drawColor;
      ctx.lineWidth = drawBrushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = drawMode === 'eraser' ? 'destination-out' : 'source-over';
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (drawMode === 'pen' || drawMode === 'eraser') {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const stopDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.globalCompositeOperation = 'source-over';

    if (drawMode === 'line') {
      ctx.beginPath();
      ctx.moveTo(startPos.x, startPos.y);
      ctx.lineTo(x, y);
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawBrushSize;
      ctx.stroke();
    } else if (drawMode === 'rectangle') {
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawBrushSize;
      ctx.strokeRect(startPos.x, startPos.y, x - startPos.x, y - startPos.y);
    } else if (drawMode === 'circle') {
      const radius = Math.sqrt(Math.pow(x - startPos.x, 2) + Math.pow(y - startPos.y, 2));
      ctx.beginPath();
      ctx.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawBrushSize;
      ctx.stroke();
    }

    setIsDrawing(false);
    saveToHistory();
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute top-0 left-0 z-40 cursor-crosshair"
      style={{ width: '595px', height: '842px' }}
      onMouseDown={startDrawing}
      onMouseMove={draw}
      onMouseUp={stopDrawing}
      onMouseLeave={stopDrawing}
      data-testid="draw-canvas"
    />
  );
}

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { 
  Pencil, Eraser, Circle, Square, Minus, 
  Trash2, Palette, Undo, Redo, Check
} from "lucide-react";
import { useFileStore, type DrawMode } from "@/lib/store";

interface DrawToolPanelProps {
  onClose: () => void;
}

export function DrawToolPanel({ onClose }: DrawToolPanelProps) {
  const { 
    drawMode, drawColor, drawBrushSize,
    setDrawMode, setDrawColor, setDrawBrushSize,
    triggerDrawCanvasAction
  } = useFileStore();

  const COLORS = ['#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'];

  const tools: { mode: DrawMode; icon: typeof Pencil; label: string }[] = [
    { mode: 'pen', icon: Pencil, label: 'Pen' },
    { mode: 'eraser', icon: Eraser, label: 'Eraser' },
    { mode: 'line', icon: Minus, label: 'Line' },
    { mode: 'rectangle', icon: Square, label: 'Rectangle' },
    { mode: 'circle', icon: Circle, label: 'Circle' },
  ];

  return (
    <div className="bg-white dark:bg-gray-900 p-4 w-full h-full overflow-y-auto">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Pencil className="w-4 h-4" />
          Draw
        </h3>
        <button 
          onClick={onClose} 
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          data-testid="button-close-draw-panel"
        >
          x
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <Label className="mb-2 block">Tools</Label>
          <div className="flex gap-2 flex-wrap">
            {tools.map(tool => (
              <Button
                key={tool.mode}
                variant={drawMode === tool.mode ? "default" : "outline"}
                size="icon"
                onClick={() => setDrawMode(tool.mode)}
                title={tool.label}
                data-testid={`button-draw-tool-${tool.mode}`}
              >
                <tool.icon className="w-4 h-4" />
              </Button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Actions</Label>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              size="icon"
              onClick={() => triggerDrawCanvasAction('undo')}
              title="Undo"
              data-testid="button-draw-undo"
            >
              <Undo className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => triggerDrawCanvasAction('redo')}
              title="Redo"
              data-testid="button-draw-redo"
            >
              <Redo className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => triggerDrawCanvasAction('clear')}
              title="Clear"
              data-testid="button-draw-clear"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div>
          <Label className="flex items-center gap-2 mb-2">
            <Palette className="w-4 h-4" />
            Color
          </Label>
          <div className="flex gap-2 flex-wrap">
            {COLORS.map(c => (
              <button
                key={c}
                onClick={() => setDrawColor(c)}
                className={`w-7 h-7 rounded-full border-2 transition-transform ${
                  drawColor === c ? 'scale-110 border-gray-400' : 'border-gray-200 dark:border-gray-600'
                }`}
                style={{ backgroundColor: c }}
                data-testid={`button-draw-color-${c.replace('#', '')}`}
              />
            ))}
            <input
              type="color"
              value={drawColor}
              onChange={(e) => setDrawColor(e.target.value)}
              className="w-7 h-7 rounded cursor-pointer"
              data-testid="input-draw-color-custom"
            />
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Brush Size: {drawBrushSize}px</Label>
          <Slider
            value={[drawBrushSize]}
            onValueChange={([v]) => setDrawBrushSize(v)}
            min={1}
            max={20}
            step={1}
            data-testid="slider-draw-brush-size"
          />
        </div>

        <Button 
          onClick={() => triggerDrawCanvasAction('save')} 
          className="w-full gap-2"
          data-testid="button-draw-apply"
        >
          <Check className="w-4 h-4" />
          Apply Drawing
        </Button>

        <div className="p-3 bg-muted/50 rounded-md text-sm text-muted-foreground">
          <p>Draw directly on the PDF canvas. Click "Apply Drawing" to save your drawing to the document.</p>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState, useEffect } from "react";
// @ts-ignore
import Draggable from "react-draggable";
import {
  Trash2,
  GripHorizontal,
  Highlighter,
  Strikethrough,
  Underline,
  Minus,
  Square,
  Bold,
  Italic,
  Palette,
  Type,
} from "lucide-react";
import { useFileStore, EditableTextItem } from "@/lib/store";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DirectDrawCanvas } from "./DirectDrawCanvas";

interface CanvasProps {
  activeTool: string;
}

const FONTS = [
  "Arial",
  "Times New Roman",
  "Courier New",
  "Georgia",
  "Verdana",
  "Inter",
  "Helvetica",
];
const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64];

export function Canvas({ activeTool }: CanvasProps) {
  const {
    pdfPages,
    pageDimensions,
    extractedTextItems,
    activePage,
    layers,
    updateLayer,
    deleteLayer,
    updateExtractedTextItem,
    setExtractedTextItems,
    addLayer,
    selectedTextItems,
    toggleTextItemSelection,
    clearTextSelection,
    applyStyleToSelectedText,
    deleteSelectedTextItems,
    undo,
    redo,
  } = useFileStore();
  const nodeRef = useRef<HTMLDivElement>(null);
  const [selectedText, setSelectedText] = useState<string>("");
  const [selectionPosition, setSelectionPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [showAnnotationToolbar, setShowAnnotationToolbar] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [showTextEditToolbar, setShowTextEditToolbar] = useState(false);
  const [textToolbarPosition, setTextToolbarPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [isDraggingSelection, setIsDraggingSelection] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const getBackgroundImage = () => {
    if (pdfPages && pdfPages.length > activePage) {
      return pdfPages[activePage];
    }
    return null;
  };

  const handleTextSelection = () => {
    if (activeTool !== "select") return;

    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      const range = selection.getRangeAt(0);
      const rects = range.getClientRects();

      if (rects.length === 0) return;

      // Calculate bounding box for multi-line selection
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;

      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        minX = Math.min(minX, rect.left);
        minY = Math.min(minY, rect.top);
        maxX = Math.max(maxX, rect.right);
        maxY = Math.max(maxY, rect.bottom);
      }

      const canvasRect = nodeRef.current?.getBoundingClientRect();

      if (canvasRect) {
        setSelectedText(selection.toString());
        setSelectionPosition({
          x: (minX + maxX) / 2 - canvasRect.left,
          y: minY - canvasRect.top - 60,
        });
        setShowAnnotationToolbar(true);
      }
    } else {
      setShowAnnotationToolbar(false);
    }
  };

  const applyAnnotation = (
    type:
      | "highlight"
      | "strikethrough"
      | "underline"
      | "squiggle"
      | "redaction",
    color?: string,
  ) => {
    if (!selectedText || !selectionPosition) return;

    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const canvasRect = nodeRef.current
        ? nodeRef.current.getBoundingClientRect()
        : null;

      if (canvasRect) {
        const x = rect.left - canvasRect.left;
        const y = rect.top - canvasRect.top;

        addLayer({
          id: Date.now(),
          type: "annotation",
          content: selectedText,
          x,
          y,
          page: activePage,
          width: rect.width,
          height: rect.height,
          annotationType: type,
          annotationColor: color || "#FFFF00",
        });
      }
    }

    setShowAnnotationToolbar(false);
    window.getSelection()?.removeAllRanges();
  };

  const handleTextItemClick = (textItemId: string, e: React.MouseEvent) => {
    if (activeTool === "text" || activeTool === "select") {
      e.stopPropagation();

      // Multi-select with Ctrl/Cmd
      if (e.ctrlKey || e.metaKey) {
        toggleTextItemSelection(textItemId);

        // Update toolbar position for multi-select
        const rect = (e.target as HTMLElement).getBoundingClientRect();
        const canvasRect = nodeRef.current?.getBoundingClientRect();
        if (canvasRect && (selectedTextItems.length > 0 || textItemId)) {
          setTextToolbarPosition({
            x: rect.left - canvasRect.left + rect.width / 2,
            y: rect.top - canvasRect.top - 60,
          });
          setShowTextEditToolbar(true);
        }
      } else {
        // Single select - clear others first, then select this one
        clearTextSelection();
        toggleTextItemSelection(textItemId);

        // Show toolbar for single selection
        const rect = (e.target as HTMLElement).getBoundingClientRect();
        const canvasRect = nodeRef.current?.getBoundingClientRect();
        if (canvasRect) {
          setTextToolbarPosition({
            x: rect.left - canvasRect.left + rect.width / 2,
            y: rect.top - canvasRect.top - 60,
          });
          setShowTextEditToolbar(true);
        }
      }
    }
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isTextItem = target.hasAttribute('contenteditable') || 
                       target.closest('[contenteditable]');

    // Clear selection only if clicking on canvas background
    if (!isTextItem && (activeTool === "select" || activeTool === "text")) {
      if (!e.ctrlKey && !e.metaKey) {
        clearTextSelection();
        setShowTextEditToolbar(false);
      }
    }

    // Add new text item when clicking empty space with text tool
    if (activeTool === "text" && !isTextItem) {
      const canvasRect = nodeRef.current?.getBoundingClientRect();
      if (canvasRect) {
        const x = e.clientX - canvasRect.left;
        const y = e.clientY - canvasRect.top;

        // Create new text item at click position with empty text
        const newTextItem: EditableTextItem = {
          id: `new-text-${Date.now()}`,
          text: "",
          x: Math.max(0, x - 5),
          y: Math.max(0, y - 10),
          width: 50,
          height: 20,
          fontSize: 14,
          fontFamily: "Arial",
          color: "#000000",
          pageIndex: activePage,
          backgroundColor: "transparent",
          fontWeight: "normal",
          fontStyle: "normal",
        };

        // Add the new text item
        setExtractedTextItems([...extractedTextItems, newTextItem]);

        // Focus the new item immediately
        setTimeout(() => {
          const newElement = document.querySelector(`[contenteditable="true"]`) as HTMLElement;
          if (newElement && newElement.textContent === "") {
            newElement.focus();

            // Place cursor at the end
            const range = document.createRange();
            const selection = window.getSelection();
            range.selectNodeContents(newElement);
            range.collapse(false);
            selection?.removeAllRanges();
            selection?.addRange(range);
          }
        }, 50);
      }
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isTextItem = target.hasAttribute('contenteditable') || 
                       target.closest('[contenteditable]');

    // Only clear selection if clicking on empty space (not on text)
    if (!isTextItem && !e.ctrlKey && !e.metaKey && (activeTool === "select" || activeTool === "text")) {
      clearTextSelection();
      setShowTextEditToolbar(false);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    // No drag selection box - use native browser text selection
  };

  const handleCanvasMouseUp = (e: React.MouseEvent) => {
    // Check if user has selected text using native selection
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0 && activeTool === "select") {
      // Find all text items that intersect with the selection
      const range = selection.getRangeAt(0);
      const selectedElements = document.querySelectorAll('[contenteditable]');
      const selectedIds: string[] = [];

      selectedElements.forEach((element) => {
        const htmlElement = element as HTMLElement;
        const itemId = htmlElement.getAttribute('data-item-id');
        if (itemId && range.intersectsNode(element)) {
          selectedIds.push(itemId);
        }
      });

      if (selectedIds.length > 0) {
        clearTextSelection();
        selectedIds.forEach(id => toggleTextItemSelection(id));

        // Position toolbar based on selection position
        const canvasRect = nodeRef.current?.getBoundingClientRect();

        if (canvasRect) {
          setTextToolbarPosition({
            x: e.clientX - canvasRect.left,
            y: e.clientY - canvasRect.top - 60,
          });
          setShowTextEditToolbar(true);
        }
      }
    }
  };

  const getSelectedTextItem = () => {
    if (selectedTextItems.length === 1) {
      return extractedTextItems.find(
        (item) => item.id === selectedTextItems[0],
      );
    }
    if (selectedTextItems.length > 1) {
      return extractedTextItems.find(
        (item) => item.id === selectedTextItems[0],
      );
    }
    return null;
  };

  const updateSelectedTextStyle = (
    updates: Partial<(typeof extractedTextItems)[0]>,
  ) => {
    if (selectedTextItems.length > 0) {
      applyStyleToSelectedText(updates);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        redo();
      }
      if (e.key === "Delete" && selectedTextItems.length > 0) {
        e.preventDefault();
        deleteSelectedTextItems();
        setShowTextEditToolbar(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedTextItems, undo, redo, deleteSelectedTextItems]);

  useEffect(() => {
    document.addEventListener("mouseup", handleTextSelection);
    return () => {
      document.removeEventListener("mouseup", handleTextSelection);
    };
  }, [activeTool]);

  return (
    <div
      className="flex-1 bg-gray-100 overflow-y-auto overflow-x-auto p-4 flex justify-center items-start relative canvas-click-area canvas-scroll-container"
      style={{ maxHeight: "calc(100vh - 64px)" }}
    >
      <div className="space-y-8">
        {pdfPages.map((page, pageIndex) => {
          const dimensions = pageDimensions[pageIndex] || {
            width: 595,
            height: 842,
          };
          return (
            <div
              key={pageIndex}
              data-page-index={pageIndex}
              className={`relative bg-white shadow-lg select-text mx-auto ${pageIndex === activePage ? "ring-2 ring-primary" : ""}`}
              style={{
                width: `${dimensions.width}px`,
                height: `${dimensions.height}px`,
                backgroundImage: `url(${page})`,
                backgroundSize: "contain",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "top left",
                pointerEvents: "auto",
              }}
              ref={pageIndex === activePage ? nodeRef : null}
              data-testid="canvas-container"
              onClick={handleCanvasClick}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
            >
              {/* Invisible line guides for text tool */}
              {activeTool === "text" && pageIndex === activePage && (
                <div className="absolute inset-0 pointer-events-none">
                  {Array.from({ length: Math.floor(dimensions.height / 25) }).map((_, i) => (
                    <div
                      key={i}
                      className="absolute left-0 right-0 border-b border-dashed border-blue-200 opacity-30"
                      style={{ top: `${i * 25}px` }}
                    />
                  ))}
                </div>
              )}
              {/* Editable PDF Text Layer */}
              {extractedTextItems
                .filter((item) => item.pageIndex === pageIndex)
                .map((textItem) => {
                  const isSelected = selectedTextItems.includes(textItem.id);
                  const textColor =
                    textItem.color || textItem.originalColor || "#000000";

                  return (
                    <div
                      key={textItem.id}
                      style={{
                        position: "absolute",
                        left: `${textItem.x}px`,
                        top: `${textItem.y}px`,
                      }}
                    >
                      <div
                        data-item-id={textItem.id}
                        contentEditable={activeTool === "text" && selectedTextItems.length <= 1}
                        suppressContentEditableWarning
                        onClick={(e) => handleTextItemClick(textItem.id, e)}
                        onInput={(e) => {
                          const element = e.currentTarget;
                          const newText = element.textContent || "";

                          // Save cursor position BEFORE any changes
                          const selection = window.getSelection();
                          const range = selection?.getRangeAt(0);
                          let cursorOffset = 0;

                          // Calculate cursor offset from start of text
                          if (range && range.startContainer) {
                            const preCaretRange = range.cloneRange();
                            preCaretRange.selectNodeContents(element);
                            preCaretRange.setEnd(range.startContainer, range.startOffset);
                            cursorOffset = preCaretRange.toString().length;
                          }

                          // Calculate new dimensions with proper line height
                          const tempDiv = document.createElement('div');
                          tempDiv.style.cssText = window.getComputedStyle(element).cssText;
                          tempDiv.style.position = 'absolute';
                          tempDiv.style.visibility = 'hidden';
                          tempDiv.style.width = 'auto';
                          tempDiv.style.height = 'auto';
                          tempDiv.style.whiteSpace = 'pre-wrap';
                          tempDiv.style.maxWidth = `${dimensions.width - textItem.x - 20}px`;
                          tempDiv.style.wordWrap = 'break-word';
                          tempDiv.style.lineHeight = '1.4';
                          tempDiv.textContent = newText;
                          document.body.appendChild(tempDiv);

                          const newWidth = Math.max(tempDiv.offsetWidth, 50);
                          const newHeight = Math.max(tempDiv.offsetHeight, textItem.fontSize * 1.4);
                          document.body.removeChild(tempDiv);

                          // Check if text overflows and needs to wrap to next line
                          const maxWidth = dimensions.width - textItem.x - 20;
                          const currentItem = extractedTextItems.find(item => item.id === textItem.id);

                          if (currentItem && currentItem.text !== newText) {
                            // Calculate exact height difference based on line count
                            const oldLineCount = Math.ceil(currentItem.text.length / 50);
                            const newLineCount = Math.ceil(newText.length / 50);
                            const lineHeight = textItem.fontSize * 1.4;
                            const heightDiff = (newLineCount - oldLineCount) * lineHeight;

                            // Update current item
                            updateExtractedTextItem(textItem.id, {
                              text: newText,
                              width: Math.min(newWidth, maxWidth),
                              height: newHeight,
                            });

                            // Handle text overflow - push down subsequent lines with proper spacing
                            if (heightDiff > 0) {
                              const itemsToMove = extractedTextItems.filter(
                                item => item.pageIndex === textItem.pageIndex && 
                                        item.y > textItem.y + currentItem.height &&
                                        item.id !== textItem.id
                              );

                              itemsToMove.forEach(item => {
                                updateExtractedTextItem(item.id, {
                                  y: item.y + heightDiff
                                });
                              });
                            }

                            // Restore cursor position
                            requestAnimationFrame(() => {
                              const newSelection = window.getSelection();
                              if (newSelection && element.firstChild) {
                                try {
                                  const newRange = document.createRange();
                                  const textNode = element.firstChild;
                                  const offset = Math.min(cursorOffset, textNode.textContent?.length || 0);
                                  newRange.setStart(textNode, offset);
                                  newRange.collapse(true);
                                  newSelection.removeAllRanges();
                                  newSelection.addRange(newRange);
                                } catch (e) {
                                  console.error('Cursor restore failed:', e);
                                }
                              }
                            });
                          }
                        }}
                        onBlur={(e) => {
                          const newText = e.currentTarget.textContent || "";
                          if (newText !== textItem.text) {
                            updateExtractedTextItem(textItem.id, {
                              text: newText,
                            });
                          }
                        }}
                        style={{
                          fontSize: `${textItem.fontSize}px`,
                          fontFamily: textItem.fontFamily || "Arial",
                          color: textColor,
                          fontWeight: textItem.fontWeight || "normal",
                          fontStyle: textItem.fontStyle || "normal",
                          width: 'auto',
                          maxWidth: `${dimensions.width - textItem.x - 20}px`,
                          minWidth: '20px',
                          minHeight: `${textItem.fontSize * 1.4}px`,
                          whiteSpace: "pre-wrap",
                          wordWrap: "break-word",
                          overflowWrap: "break-word",
                          cursor:
                            activeTool === "text" && !isSelected
                              ? "text"
                              : activeTool === "select" || isSelected
                                ? "pointer"
                                : "default",
                          outline: isSelected ? "2px solid #3b82f6" : activeTool === "text" ? "1px dashed rgba(0,0,0,0.1)" : "none",
                          userSelect: (activeTool === "text" || activeTool === "select") && !isSelected ? "text" : "none",
                          pointerEvents: "auto",
                          lineHeight: "1.4",
                          padding: "2px 4px",
                          margin: "0",
                          backgroundColor: isSelected
                            ? "rgba(59, 130, 246, 0.1)"
                            : activeTool === "text" 
                              ? "rgba(255, 255, 255, 0.01)"
                              : "transparent",
                          display: "inline-block",
                          transition: "background-color 0.15s, outline 0.15s",
                        }}
                      >
                        {textItem.text}
                      </div>
                      {isSelected && activeTool === "select" && (
                        <div
                          style={{
                            position: "absolute",
                            top: "-2px",
                            left: "-2px",
                            right: "-2px",
                            bottom: "-2px",
                            border: "2px solid #3b82f6",
                            borderRadius: "2px",
                            pointerEvents: "none",
                          }}
                        />
                      )}
                    </div>
                  );
                })}





              {/* Multi-selection indicator */}
              {selectedTextItems.length > 1 && pageIndex === activePage && (
                <div
                  className="absolute top-4 right-4 z-50 bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-medium shadow-lg"
                >
                  {selectedTextItems.length} items selected
                </div>
              )}

              {/* Text Selection Annotation Toolbar */}
              {showAnnotationToolbar &&
                selectionPosition &&
                activeTool === "select" &&
                pageIndex === activePage && (
                  <div
                    className="absolute z-50 bg-white shadow-lg border rounded-lg p-2 flex gap-1"
                    style={{
                      left: `${selectionPosition.x}px`,
                      top: `${selectionPosition.y}px`,
                      transform: "translateX(-50%)",
                    }}
                  >
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:bg-yellow-100"
                      onClick={() => applyAnnotation("highlight", "#FFFF00")}
                      title="Highlight"
                    >
                      <Highlighter className="w-4 h-4 text-yellow-600" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:bg-red-100"
                      onClick={() =>
                        applyAnnotation("strikethrough", "#FF0000")
                      }
                      title="Strikethrough"
                    >
                      <Strikethrough className="w-4 h-4 text-red-600" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:bg-blue-100"
                      onClick={() => applyAnnotation("underline", "#0000FF")}
                      title="Underline"
                    >
                      <Underline className="w-4 h-4 text-blue-600" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:bg-green-100"
                      onClick={() => applyAnnotation("squiggle", "#00FF00")}
                      title="Squiggle"
                    >
                      <Minus
                        className="w-4 h-4 text-green-600"
                        style={{ textDecoration: "wavy underline" }}
                      />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:bg-gray-100"
                      onClick={() => applyAnnotation("redaction", "#000000")}
                      title="Redaction"
                    >
                      <Square
                        className="w-4 h-4 text-gray-800"
                        fill="currentColor"
                      />
                    </Button>
                  </div>
                )}
              {/* Direct Draw Canvas Overlay */}
              {activeTool === "draw" && pageIndex === activePage && (
                <DirectDrawCanvas pageIndex={pageIndex} />
              )}

              {/* Draggable Layers */}
              {layers
                .filter((l) => l.page === pageIndex)
                .map((layer) => {
                  const layerRef = { current: null };
                  return (
                    <Draggable
                      key={layer.id}
                      position={{ x: layer.x, y: layer.y }}
                      onStop={(e: any, data: any) =>
                        updateLayer(layer.id, { x: data.x, y: data.y })
                      }
                      bounds="parent"
                      handle=".handle"
                      nodeRef={layerRef}
                      disabled={
                        layer.type === "text" && activeTool !== "select"
                      }
                    >
                      <div
                        ref={layerRef}
                        className="absolute group z-10 inline-block"
                        style={{ pointerEvents: "auto" }}
                      >
                        {activeTool === "select" && (
                          <div className="absolute -top-6 left-0 right-0 hidden group-hover:flex justify-between bg-white shadow-sm rounded border px-2 py-1 z-20">
                            <GripHorizontal className="w-4 h-4 text-gray-400 cursor-move handle" />
                            <Trash2
                              className="w-4 h-4 text-red-500 cursor-pointer hover:bg-red-50 rounded"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteLayer(layer.id);
                              }}
                            />
                          </div>
                        )}

                        {layer.type === "text" && (
                          <div
                            className={`border-2 ${activeTool === "select" ? "hover:border-blue-400 border-transparent" : "border-transparent"} ${layer.isOriginalPdfText ? "bg-transparent" : "bg-white/50"}`}
                            style={{
                              padding: layer.isOriginalPdfText ? "0" : "4px",
                            }}
                          >
                            <textarea
                              className="bg-transparent outline-none resize-none"
                              value={layer.content}
                              onChange={(e) => {
                                updateLayer(layer.id, {
                                  content: e.target.value,
                                });
                              }}
                              style={{
                                fontSize: `${layer.fontSize || 16}px`,
                                fontFamily: layer.fontFamily || "sans-serif",
                                color: layer.fontColor || "#000000",
                                fontWeight: layer.fontWeight || "normal",
                                fontStyle: layer.fontStyle || "normal",
                                textAlign: (layer.textAlign as any) || "left",
                                minWidth: layer.isOriginalPdfText
                                  ? `${layer.width}px`
                                  : "100px",
                                width: layer.isOriginalPdfText
                                  ? `${layer.width}px`
                                  : `${Math.max(100, layer.content.length * (layer.fontSize || 16) * 0.6)}px`,
                                height: layer.isOriginalPdfText
                                  ? `${layer.height}px`
                                  : "auto",
                                lineHeight: layer.isOriginalPdfText
                                  ? `${layer.height}px`
                                  : "normal",
                                pointerEvents: "auto",
                                userSelect: "text",
                                cursor: "text",
                                whiteSpace: layer.isOriginalPdfText
                                  ? "nowrap"
                                  : "pre-wrap",
                                overflow: "hidden",
                              }}
                              rows={
                                layer.isOriginalPdfText
                                  ? 1
                                  : layer.content.split("\n").length || 1
                              }
                              onClick={(e) => e.stopPropagation()}
                              onMouseDown={(e) => e.stopPropagation()}
                              onFocus={(e) => {
                                e.currentTarget.style.outline =
                                  "1px solid #3b82f6";
                              }}
                              onBlur={(e) => {
                                e.currentTarget.style.outline = "none";
                              }}
                            />
                          </div>
                        )}

                        {layer.type === "image" && (
                          <div
                            className={`relative ${activeTool === "select" ? "cursor-move" : ""}`}
                            style={{
                              width: `${layer.width || 200}px`,
                              height: `${layer.height || 150}px`,
                            }}
                          >
                            <img
                              src={layer.content}
                              alt="Layer"
                              className="handle"
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "contain",
                                pointerEvents: activeTool === "select" ? "auto" : "none",
                                cursor: activeTool === "select" ? "move" : "default",
                              }}
                            />
                            {activeTool === "select" && (() => {
                              const minWidth = 50;
                              const currentWidth = layer.width || 200;
                              const currentHeight = layer.height || 150;
                              const aspectRatio = currentWidth / currentHeight;
                              const minHeight = minWidth / aspectRatio;

                              const handleResize = (
                                e: React.MouseEvent,
                                corner: 'nw' | 'ne' | 'sw' | 'se'
                              ) => {
                                e.stopPropagation();
                                e.preventDefault();
                                const canvasRect = nodeRef.current?.getBoundingClientRect();
                                if (!canvasRect) return;

                                // Capture the fixed anchor point at the moment of mousedown
                                const layerW = layer.width || 200;
                                const layerH = layer.height || 150;
                                const layerX = layer.x;
                                const layerY = layer.y;

                                // Determine which corner is the fixed anchor
                                let fixedX: number, fixedY: number;
                                if (corner === 'nw') {
                                  // Dragging NW, SE (bottom-right) stays fixed
                                  fixedX = layerX + layerW;
                                  fixedY = layerY + layerH;
                                } else if (corner === 'ne') {
                                  // Dragging NE, SW (bottom-left) stays fixed
                                  fixedX = layerX;
                                  fixedY = layerY + layerH;
                                } else if (corner === 'sw') {
                                  // Dragging SW, NE (top-right) stays fixed
                                  fixedX = layerX + layerW;
                                  fixedY = layerY;
                                } else {
                                  // Dragging SE, NW (top-left) stays fixed
                                  fixedX = layerX;
                                  fixedY = layerY;
                                }

                                const handleMouseMove = (moveEvent: MouseEvent) => {
                                  const pointerX = moveEvent.clientX - canvasRect.left;
                                  const pointerY = moveEvent.clientY - canvasRect.top;

                                  // Calculate raw dimensions based on pointer distance from fixed anchor
                                  let rawWidth = Math.abs(pointerX - fixedX);
                                  let rawHeight = Math.abs(pointerY - fixedY);

                                  // Enforce minimum size
                                  rawWidth = Math.max(minWidth, rawWidth);
                                  rawHeight = Math.max(minHeight, rawHeight);

                                  // Maintain aspect ratio - use the larger dimension
                                  let finalWidth: number, finalHeight: number;
                                  const heightFromWidth = rawWidth / aspectRatio;
                                  const widthFromHeight = rawHeight * aspectRatio;

                                  if (heightFromWidth <= rawHeight) {
                                    finalWidth = rawWidth;
                                    finalHeight = heightFromWidth;
                                  } else {
                                    finalHeight = rawHeight;
                                    finalWidth = widthFromHeight;
                                  }

                                  finalWidth = Math.max(minWidth, finalWidth);
                                  finalHeight = Math.max(minHeight, finalHeight);

                                  // Calculate new position based on which corner is being dragged
                                  let newX: number, newY: number;
                                  if (corner === 'nw') {
                                    // Fixed anchor is SE, so new position is anchor minus size
                                    newX = fixedX - finalWidth;
                                    newY = fixedY - finalHeight;
                                  } else if (corner === 'ne') {
                                    // Fixed anchor is SW, x stays at fixedX, y moves up
                                    newX = fixedX;
                                    newY = fixedY - finalHeight;
                                  } else if (corner === 'sw') {
                                    // Fixed anchor is NE, x moves left, y stays at fixedY
                                    newX = fixedX - finalWidth;
                                    newY = fixedY;
                                  } else {
                                    // Fixed anchor is NW, position stays at fixed point
                                    newX = fixedX;
                                    newY = fixedY;
                                  }

                                  updateLayer(layer.id, {
                                    width: finalWidth,
                                    height: finalHeight,
                                    x: newX,
                                    y: newY
                                  });
                                };

                                const handleMouseUp = () => {
                                  document.removeEventListener("mousemove", handleMouseMove);
                                  document.removeEventListener("mouseup", handleMouseUp);
                                };
                                document.addEventListener("mousemove", handleMouseMove);
                                document.addEventListener("mouseup", handleMouseUp);
                              };

                              return (
                                <>
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: "-4px",
                                      left: "-4px",
                                      right: "-4px",
                                      bottom: "-4px",
                                      border: "2px solid #3b82f6",
                                      borderRadius: "4px",
                                      pointerEvents: "none",
                                    }}
                                  />
                                  {/* NW corner - bottom-right stays fixed */}
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: "-6px",
                                      left: "-6px",
                                      width: "12px",
                                      height: "12px",
                                      backgroundColor: "#3b82f6",
                                      borderRadius: "50%",
                                      cursor: "nw-resize",
                                      pointerEvents: "auto",
                                    }}
                                    onMouseDown={(e) => handleResize(e, 'nw')}
                                  />
                                  {/* NE corner - bottom-left stays fixed */}
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: "-6px",
                                      right: "-6px",
                                      width: "12px",
                                      height: "12px",
                                      backgroundColor: "#3b82f6",
                                      borderRadius: "50%",
                                      cursor: "ne-resize",
                                      pointerEvents: "auto",
                                    }}
                                    onMouseDown={(e) => handleResize(e, 'ne')}
                                  />
                                  {/* SW corner - top-right stays fixed */}
                                  <div
                                    style={{
                                      position: "absolute",
                                      bottom: "-6px",
                                      left: "-6px",
                                      width: "12px",
                                      height: "12px",
                                      backgroundColor: "#3b82f6",
                                      borderRadius: "50%",
                                      cursor: "sw-resize",
                                      pointerEvents: "auto",
                                    }}
                                    onMouseDown={(e) => handleResize(e, 'sw')}
                                  />
                                  {/* SE corner - top-left stays fixed */}
                                  <div
                                    style={{
                                      position: "absolute",
                                      bottom: "-6px",
                                      right: "-6px",
                                      width: "12px",
                                      height: "12px",
                                      backgroundColor: "#3b82f6",
                                      borderRadius: "50%",
                                      cursor: "se-resize",
                                      pointerEvents: "auto",
                                    }}
                                    onMouseDown={(e) => handleResize(e, 'se')}
                                  />
                                </>
                              );
                            })()}
                          </div>
                        )}

                        {layer.type === "annotation" && (
                          <div
                            className={`relative ${activeTool === "select" ? "hover:border-2 hover:border-primary border-dashed" : ""}`}
                            style={{
                              width: `${layer.width}px`,
                              height: `${layer.height}px`,
                              position: "relative",
                              pointerEvents: activeTool === "select" ? "auto" : "none",
                            }}
                          >
                            {layer.annotationType === "highlight" && (
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  backgroundColor: layer.annotationColor,
                                  opacity: 0.4,
                                }}
                              />
                            )}
                            {layer.annotationType === "strikethrough" && (
                              <div
                                style={{
                                  width: "100%",
                                  height: "2px",
                                  backgroundColor: layer.annotationColor,
                                  position: "absolute",
                                  top: "50%",
                                  left: 0,
                                }}
                              />
                            )}
                            {layer.annotationType === "underline" && (
                              <div
                                style={{
                                  width: "100%",
                                  height: "2px",
                                  backgroundColor: layer.annotationColor,
                                  position: "absolute",
                                  bottom: 0,
                                  left: 0,
                                }}
                              />
                            )}
                            {layer.annotationType === "squiggle" && (
                              <svg
                                width="100%"
                                height="100%"
                                style={{
                                  position: "absolute",
                                  bottom: 0,
                                  left: 0,
                                }}
                              >
                                <path
                                  d={`M 0 ${layer.height || 30} Q 5 ${(layer.height || 30) - 3} 10 ${layer.height || 30} T 20 ${layer.height || 30} T 30 ${layer.height || 30} T 40 ${layer.height || 30} T 50 ${layer.height || 30} T 60 ${layer.height || 30} T 70 ${layer.height || 30} T 80 ${layer.height || 30} T 90 ${layer.height || 30} T 100 ${layer.height || 30}`}
                                  stroke={layer.annotationColor}
                                  fill="none"
                                  strokeWidth="2"
                                />
                              </svg>
                            )}
                            {layer.annotationType === "redaction" && (
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  backgroundColor: layer.annotationColor,
                                  opacity: 1,
                                }}
                              />
                            )}
                            {activeTool === "select" && (() => {
                              const minWidth = 50;
                              const currentWidth = layer.width || 200;
                              const currentHeight = layer.height || 30;

                              const handleResize = (
                                e: React.MouseEvent,
                                corner: 'se'
                              ) => {
                                e.stopPropagation();
                                e.preventDefault();
                                const canvasRect = nodeRef.current?.getBoundingClientRect();
                                if (!canvasRect) return;

                                const startX = e.clientX;
                                const startY = e.clientY;
                                const startWidth = layer.width || 200;
                                const startHeight = layer.height || 30;

                                const handleMouseMove = (moveEvent: MouseEvent) => {
                                  const deltaX = moveEvent.clientX - startX;
                                  const deltaY = moveEvent.clientY - startY;

                                  const newWidth = Math.max(minWidth, startWidth + deltaX);
                                  const newHeight = Math.max(20, startHeight + deltaY);

                                  updateLayer(layer.id, {
                                    width: newWidth,
                                    height: newHeight
                                  });
                                };

                                const handleMouseUp = () => {
                                  document.removeEventListener("mousemove", handleMouseMove);
                                  document.removeEventListener("mouseup", handleMouseUp);
                                };
                                document.addEventListener("mousemove", handleMouseMove);
                                document.addEventListener("mouseup", handleMouseUp);
                              };

                              return (
                                <>
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: "-2px",
                                      left: "-2px",
                                      right: "-2px",
                                      bottom: "-2px",
                                      border: "2px solid #3b82f6",
                                      borderRadius: "4px",
                                      pointerEvents: "none",
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: "absolute",
                                      bottom: "-6px",
                                      right: "-6px",
                                      width: "12px",
                                      height: "12px",
                                      backgroundColor: "#3b82f6",
                                      borderRadius: "50%",
                                      cursor: "se-resize",
                                      pointerEvents: "auto",
                                    }}
                                    onMouseDown={(e) => handleResize(e, 'se')}
                                  />
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </Draggable>
                  );
                })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
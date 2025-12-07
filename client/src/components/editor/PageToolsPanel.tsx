import { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Layers, Scissors, LayoutList, RefreshCw, Trash2, Upload, RotateCw, RotateCcw } from "lucide-react";
import { useFileStore } from "@/lib/store";
import { loadPdfAsImages } from "@/lib/pdfUtils";
import { useToast } from "@/hooks/use-toast";

interface PageToolsPanelProps {
  onClose: () => void;
  initialTab?: string;
}

export function PageToolsPanel({ onClose, initialTab = "merge" }: PageToolsPanelProps) {
  const { pdfPages, setPdfPages, pageDimensions, setPageDimensions, addPdfPages } = useFileStore();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draggedPage, setDraggedPage] = useState<number | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [pageRotations, setPageRotations] = useState<{ [key: number]: number }>({});

  const handleMergeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const { extractTextFromPdf } = await import('@/lib/pdfTextExtractor');
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.type === 'application/pdf') {
          const result = await loadPdfAsImages(file);
          addPdfPages(result.images, result.dimensions);
          
          // Extract text from merged PDF
          const extractedItems = await extractTextFromPdf(file, result.dimensions);
          const currentLength = pdfPages.length;
          
          // Adjust page indices for merged pages
          const adjustedItems = extractedItems.map(item => ({
            ...item,
            pageIndex: item.pageIndex + currentLength
          }));
          
          setExtractedTextItems([...extractedTextItems, ...adjustedItems]);
        }
      }
      toast({ title: "Files merged successfully" });
    } catch (error) {
      console.error('Error merging files:', error);
      toast({ title: "Error merging files", variant: "destructive" });
    }
  };

  const handleSplitPDF = () => {
    if (selectedPages.length === 0) {
      toast({ title: "Please select pages to split", variant: "destructive" });
      return;
    }

    const newPages = selectedPages.map(idx => pdfPages[idx]);
    const newDimensions = selectedPages.map(idx => pageDimensions[idx]);
    
    setPdfPages(newPages, newDimensions);
    setSelectedPages([]);
    toast({ title: "PDF split successfully" });
  };

  const handleDragStart = (index: number) => {
    setDraggedPage(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (index: number) => {
    if (draggedPage === null) return;

    const newPages = [...pdfPages];
    const newDimensions = [...pageDimensions];
    
    const draggedPageData = newPages[draggedPage];
    const draggedDimensionData = newDimensions[draggedPage];
    
    newPages.splice(draggedPage, 1);
    newDimensions.splice(draggedPage, 1);
    newPages.splice(index, 0, draggedPageData);
    newDimensions.splice(index, 0, draggedDimensionData);
    
    setPdfPages(newPages, newDimensions);
    setDraggedPage(null);
    toast({ title: "Pages rearranged" });
  };

  const handleDeletePage = (index: number) => {
    const newPages = pdfPages.filter((_, i) => i !== index);
    const newDimensions = pageDimensions.filter((_, i) => i !== index);
    setPdfPages(newPages, newDimensions);
    toast({ title: "Page deleted" });
  };

  const handleRotatePage = (index: number, degrees: number) => {
    const currentRotation = pageRotations[index] || 0;
    const newRotation = (currentRotation + degrees) % 360;
    setPageRotations({ ...pageRotations, [index]: newRotation });
    
    // Apply rotation to the page image
    const canvas = document.createElement('canvas');
    const img = new Image();
    img.onload = () => {
      const radians = (newRotation * Math.PI) / 180;
      
      // Calculate new dimensions based on rotation
      if (newRotation === 90 || newRotation === 270) {
        canvas.width = img.height;
        canvas.height = img.width;
      } else {
        canvas.width = img.width;
        canvas.height = img.height;
      }
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(radians);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        
        const newPages = [...pdfPages];
        const newDimensions = [...pageDimensions];
        newPages[index] = canvas.toDataURL('image/png');
        
        // Update dimensions for rotated page
        if (newRotation === 90 || newRotation === 270) {
          newDimensions[index] = {
            width: pageDimensions[index].height,
            height: pageDimensions[index].width
          };
        }
        
        setPdfPages(newPages, newDimensions);
        toast({ title: `Page rotated ${degrees}°` });
      }
    };
    img.src = pdfPages[index];
  };

  const togglePageSelection = (index: number) => {
    setSelectedPages(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  return (
    <div className="bg-white p-6 w-full h-full overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Page Tools</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="application/pdf"
        multiple
        onChange={handleMergeFiles}
      />

      <Tabs defaultValue={initialTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="merge">Merge</TabsTrigger>
          <TabsTrigger value="split">Split</TabsTrigger>
          <TabsTrigger value="rearrange">Rearrange</TabsTrigger>
          <TabsTrigger value="rotate">Rotate</TabsTrigger>
        </TabsList>

        <TabsContent value="merge" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Merge multiple PDFs into one document.</p>
          <Button className="w-full gap-2" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4" />
            Select Files to Merge
          </Button>
          <p className="text-xs text-gray-500">Current pages: {pdfPages.length}</p>
        </TabsContent>

        <TabsContent value="split" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Select pages to extract into a new document.</p>
          <div className="grid grid-cols-3 gap-2 max-h-96 overflow-y-auto">
            {pdfPages.map((page, idx) => (
              <div 
                key={idx} 
                onClick={() => togglePageSelection(idx)}
                className={`border rounded p-2 cursor-pointer hover:border-primary ${
                  selectedPages.includes(idx) ? 'border-primary bg-primary/10' : ''
                }`}
              >
                <img src={page} alt={`Page ${idx + 1}`} className="w-full h-auto mb-1" />
                <div className="text-xs text-center">Page {idx + 1}</div>
              </div>
            ))}
          </div>
          <Button className="w-full gap-2" onClick={handleSplitPDF} disabled={selectedPages.length === 0}>
            <Scissors className="w-4 h-4" />
            Split Selected Pages ({selectedPages.length})
          </Button>
        </TabsContent>

        <TabsContent value="rearrange" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Drag and drop pages to rearrange them.</p>
          <div className="grid grid-cols-3 gap-2 max-h-96 overflow-y-auto">
            {pdfPages.map((page, idx) => (
              <div 
                key={idx}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={() => handleDrop(idx)}
                className="border rounded p-2 cursor-move hover:border-primary relative group"
              >
                <img src={page} alt={`Page ${idx + 1}`} className="w-full h-auto mb-1" />
                <div className="text-xs text-center">Page {idx + 1}</div>
                <Button
                  size="icon"
                  variant="destructive"
                  className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeletePage(idx);
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="rotate" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Rotate pages in your PDF.</p>
          <div className="grid grid-cols-3 gap-2 max-h-96 overflow-y-auto">
            {pdfPages.map((page, idx) => (
              <div key={idx} className="border rounded p-2 hover:border-primary">
                <img 
                  src={page} 
                  alt={`Page ${idx + 1}`} 
                  className="w-full h-auto mb-2"
                  style={{ transform: `rotate(${pageRotations[idx] || 0}deg)` }}
                />
                <div className="text-xs text-center mb-2">Page {idx + 1} ({pageRotations[idx] || 0}°)</div>
                <div className="grid grid-cols-2 gap-1 mb-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleRotatePage(idx, 90)}
                  >
                    90°
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleRotatePage(idx, 180)}
                  >
                    180°
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleRotatePage(idx, 270)}
                  >
                    270°
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleRotatePage(idx, -90)}
                  >
                    <RotateCcw className="w-3 h-3" /> -90°
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
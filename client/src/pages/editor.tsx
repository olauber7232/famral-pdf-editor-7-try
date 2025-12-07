import { useEffect, useState } from "react";
import { useFileStore } from "@/lib/store";
import { Canvas } from "@/components/editor/Canvas";
import { Toolbar } from "@/components/editor/Toolbar";
import { Sidebar } from "@/components/editor/Sidebar";
import { useToast } from "@/hooks/use-toast";
import {
  loadPdfAsImages,
  loadPdfTextLayers,
  createBlankPage,
} from "@/lib/pdfUtils";
import { extractTextFromPdf } from "@/lib/pdfTextExtractor";
import { InlineTextEditor } from "@/components/editor/InlineTextEditor";
import { SignToolPanel } from "@/components/editor/SignToolPanel";
import { ImageToolPanel } from "@/components/editor/ImageToolPanel";
import { PageToolsPanel } from "@/components/editor/PageToolsPanel";
import { CompressPanel } from "@/components/editor/CompressPanel";
import { ProtectPanel } from "@/components/editor/ProtectPanel";
import { ConvertPanel } from "@/components/editor/ConvertPanel";
import { ShapesPanel } from "@/components/editor/ShapesPanel";
import { DirectDrawCanvas } from "@/components/editor/DirectDrawCanvas";
import { TextEditPanel } from "@/components/editor/TextEditPanel";
import { DrawToolPanel } from "@/components/editor/DrawToolPanel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
import { checkDownloadLimit } from "@/lib/storage";

export default function Editor() {
  const queryParams = new URLSearchParams(window.location.search);
  const initialTool = queryParams.get("tool") || "select";

  const {
    file,
    pdfPages,
    setPdfPages,
    setPdfTextLayers,
    setExtractedTextItems,
    setActiveTool,
    activeTool,
    setPageDimensions,
    extractedTextItems, // Assuming this is available in the store
    layers, // Assuming this is available in the store for downloaded content
  } = useFileStore();
  const [showLimitDialog, setShowLimitDialog] = useState(false);
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [showInlineTextEditor, setShowInlineTextEditor] = useState(false);
  const [inlineEditorPosition, setInlineEditorPosition] = useState({
    x: 0,
    y: 0,
  });
  const { toast } = useToast();

  useEffect(() => {
    const loadFile = async () => {
      if (!file) {
        const blank = await createBlankPage();
        setPdfPages([blank.image], [blank.dimensions]);
        return;
      }

      if (file.type === "application/pdf") {
        try {
          toast({
            title: "Loading PDF...",
            description: "Extracting text and rendering pages",
          });

          const result = await loadPdfAsImages(file);
          const extractedText = await extractTextFromPdf(file);

          console.log("Extracted text items:", extractedText.slice(0, 5)); // Debug first 5 items
          console.log("Page dimensions:", result.dimensions); // Debug dimensions

          if (result.images && result.images.length > 0) {
            setPdfPages(result.images, result.dimensions);
            setExtractedTextItems(extractedText);

            toast({
              title: "PDF loaded successfully",
              description: `${result.images.length} pages with ${extractedText.length} editable text items`,
            });
          } else {
            throw new Error("No pages loaded from PDF");
          }
        } catch (error) {
          console.error("PDF Loading error:", error);
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          toast({
            title: "Error loading PDF",
            description: `Failed to load PDF: ${errorMessage}`,
            variant: "destructive",
          });
          const blank = await createBlankPage();
          setPdfPages([blank.image], [blank.dimensions]);
        }
      } else if (file.type.startsWith("image/")) {
        try {
          const reader = new FileReader();
          reader.onload = (e) => {
            const result = e.target?.result as string;
            if (result) {
              const img = new Image();
              img.onload = () => {
                setPdfPages(
                  [result],
                  [{ width: img.width, height: img.height }],
                );
                toast({ title: "Image loaded successfully" });
              };
              img.onerror = () => {
                setPdfPages([result], [{ width: 595, height: 842 }]);
                toast({ title: "Image loaded successfully" });
              };
              img.src = result;
            }
          };
          reader.onerror = () => {
            toast({ title: "Error loading image", variant: "destructive" });
          };
          reader.readAsDataURL(file);
        } catch (error) {
          console.error("Image loading error:", error);
          toast({ title: "Error loading image", variant: "destructive" });
        }
      }
    };

    loadFile();
  }, [file, setPdfPages, setExtractedTextItems, toast]);

  useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);

  const handleDownload = async () => {
    if (!file) {
      toast({
        title: "No file to download",
        description: "Please upload a PDF first",
        variant: "destructive",
      });
      return;
    }

    try {
      const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');

      // Load the original PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();

      // First, process all edited text items (these are modifications to existing PDF text)
      for (const textItem of extractedTextItems) {
        const page = pages[textItem.pageIndex];
        if (!page) continue;

        try {
          const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          
          const color = textItem.color || textItem.originalColor || '#000000';
          const r = parseInt(color.slice(1, 3), 16) / 255;
          const g = parseInt(color.slice(3, 5), 16) / 255;
          const b = parseInt(color.slice(5, 7), 16) / 255;

          const pageHeight = page.getHeight();
          
          // Draw the edited text
          page.drawText(textItem.text, {
            x: textItem.x,
            y: pageHeight - textItem.y - textItem.fontSize,
            size: textItem.fontSize,
            font: font,
            color: rgb(r, g, b),
          });
        } catch (err) {
          console.error('Error adding edited text:', err);
        }
      }

      // Then, process all layers (new additions like images, signatures, drawings)
      for (const layer of layers) {
        const page = pages[layer.page];
        if (!page) continue;

        if (layer.type === 'image') {
          try {
            const response = await fetch(layer.content);
            const imageBytes = await response.arrayBuffer();

            let image;
            if (layer.content.includes('image/png') || layer.content.includes('png')) {
              image = await pdfDoc.embedPng(imageBytes);
            } else {
              image = await pdfDoc.embedJpg(imageBytes);
            }

            const pageHeight = page.getHeight();
            page.drawImage(image, {
              x: layer.x,
              y: pageHeight - layer.y - (layer.height || 150),
              width: layer.width || 200,
              height: layer.height || 150,
            });
          } catch (err) {
            console.error('Error adding image layer:', err);
          }
        } else if (layer.type === 'text' && !layer.isOriginalPdfText) {
          try {
            const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

            const color = layer.fontColor || '#000000';
            const r = parseInt(color.slice(1, 3), 16) / 255;
            const g = parseInt(color.slice(3, 5), 16) / 255;
            const b = parseInt(color.slice(5, 7), 16) / 255;

            const pageHeight = page.getHeight();
            page.drawText(layer.content, {
              x: layer.x,
              y: pageHeight - layer.y - (layer.fontSize || 16),
              size: layer.fontSize || 16,
              font: font,
              color: rgb(r, g, b),
            });
          } catch (err) {
            console.error('Error adding new text layer:', err);
          }
        } else if (layer.type === 'annotation') {
          try {
            const pageHeight = page.getHeight();
            
            if (layer.annotationType === 'highlight') {
              const color = layer.annotationColor || '#FFFF00';
              const r = parseInt(color.slice(1, 3), 16) / 255;
              const g = parseInt(color.slice(3, 5), 16) / 255;
              const b = parseInt(color.slice(5, 7), 16) / 255;
              
              page.drawRectangle({
                x: layer.x,
                y: pageHeight - layer.y - (layer.height || 20),
                width: layer.width || 100,
                height: layer.height || 20,
                color: rgb(r, g, b),
                opacity: 0.4,
              });
            }
          } catch (err) {
            console.error('Error adding annotation:', err);
          }
        }
      }

      // Save the modified PDF
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });

      // Create download link
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name.replace('.pdf', '_edited.pdf') || 'edited_document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Download Complete!",
        description: "Your edited PDF has been downloaded successfully.",
      });
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast({
        title: "Download Failed",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  const toolPanelMap: Record<string, React.ReactNode> = {
    text: <TextEditPanel onClose={() => setActivePanel(null)} />,
    sign: <SignToolPanel onClose={() => setActivePanel(null)} />,
    draw: <DrawToolPanel onClose={() => setActivePanel(null)} />,
    image: <ImageToolPanel onClose={() => setActivePanel(null)} />,
    markdown: <ShapesPanel onClose={() => setActivePanel(null)} />,
    merge: (
      <PageToolsPanel initialTab="merge" onClose={() => setActivePanel(null)} />
    ),
    split: (
      <PageToolsPanel initialTab="split" onClose={() => setActivePanel(null)} />
    ),
    rearrange: (
      <PageToolsPanel
        initialTab="rearrange"
        onClose={() => setActivePanel(null)}
      />
    ),
    rotate: (
      <PageToolsPanel
        initialTab="rotate"
        onClose={() => setActivePanel(null)}
      />
    ),
    compress: <CompressPanel onClose={() => setActivePanel(null)} />,
    protect: <ProtectPanel onClose={() => setActivePanel(null)} />,
    "convert-pdf": <ConvertPanel onClose={() => setActivePanel(null)} />,
  };

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      <Toolbar
        activeTool={activeTool}
        setActiveTool={(tool) => {
          setActiveTool(tool);
          if (
            [
              "text",
              "sign",
              "draw",
              "image",
              "markdown",
              "merge",
              "split",
              "rearrange",
              "rotate",
              "compress",
              "protect",
              "convert-pdf",
            ].includes(tool)
          ) {
            setActivePanel(tool);
          } else {
            setActivePanel(null); // Close panel if tool is not one that opens a panel
          }
        }}
        onDownload={handleDownload}
      />

      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar />
        <div className="flex-1 relative overflow-hidden flex">
          <div className="flex-1 relative overflow-hidden">
            <Canvas activeTool={activeTool} />
          </div>

          {activePanel && (
            <div className="w-96 border-l bg-white overflow-y-auto shrink-0">
              {toolPanelMap[activePanel]}
            </div>
          )}
        </div>
      </div>
      <Dialog open={showLimitDialog} onOpenChange={setShowLimitDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-xl">
              Daily Limit Reached
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              You have reached your daily limit of 5 downloads. Please contact
              us for unlimited access.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center justify-center p-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-full">
              <Mail className="w-8 h-8 text-primary" />
            </div>
            <p className="font-medium text-lg">contact@famral.com</p>
            <Button
              onClick={() => setShowLimitDialog(false)}
              className="w-full mt-2"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
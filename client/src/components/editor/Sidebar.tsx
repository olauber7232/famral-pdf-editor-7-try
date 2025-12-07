import {
  Plus,
  ChevronDown,
  GripVertical,
  Upload,
  Type,
  X,
  FileText,
  PenTool,
  Image as ImageIcon,
  FileCode,
  Layers,
  Scissors,
  RefreshCw,
  Minimize2,
  Lock,
  FileType,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFileStore } from "@/lib/store";
import { createBlankPage, loadPdfAsImages } from "@/lib/pdfUtils";
import { useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { TextToolPanel } from "./TextToolPanel";
import { SignToolPanel } from "./SignToolPanel";
import { ImageToolPanel } from "./ImageToolPanel";
import { DrawToolPanel } from "./DrawToolPanel";

export function Sidebar() {
  const {
    pdfPages,
    addPdfPages,
    activePage,
    setActivePage,
    pageDimensions,
    extractedTextItems,
    activeTool,
    setActiveTool,
    addLayer,
    layers,
    setLayers,
    selectedLayerId,
    setSelectedLayerId,
    addTextItem,
    updateTextItem,
    selectTextItem,
    deleteTextItem,
    images,
    setImages,
    addShapes,
    shapes,
    setShapes,
    drawings,
    setDrawings,
    activeTab,
    setActiveTab,
    downloadPdf,
  } = useFileStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sidebarScrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const handleAddPage = async () => {
    const result = await createBlankPage();
    addPdfPages([result.image], [result.dimensions]);
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const result = await loadPdfAsImages(file);
        addPdfPages(result.images, result.dimensions);
        toast({ title: `Added ${result.images.length} pages` });
      } catch (error) {
        toast({ title: "Error loading PDF", variant: "destructive" });
      }
    }
    e.target.value = "";
  };

  const handlePageClick = (index: number) => {
    setActivePage(index);
    // Scroll canvas to the selected page
    const pageElement = document.querySelector(`[data-page-index="${index}"]`);
    if (pageElement) {
      pageElement.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Sync sidebar scroll with canvas scroll
  useEffect(() => {
    const canvasContainer = document.querySelector(".canvas-scroll-container");
    if (!canvasContainer || !sidebarScrollRef.current) return;

    const handleCanvasScroll = () => {
      const pages = document.querySelectorAll("[data-page-index]");
      let currentPage = 0;

      pages.forEach((page, index) => {
        const rect = page.getBoundingClientRect();
        const containerRect = canvasContainer.getBoundingClientRect();
        if (rect.top <= containerRect.top + 100) {
          currentPage = index;
        }
      });

      if (currentPage !== activePage) {
        setActivePage(currentPage);
      }

      // Scroll sidebar to match
      const sidebarPages = sidebarScrollRef.current?.querySelectorAll(".sidebar-page");
      if (sidebarPages && sidebarPages[currentPage]) {
        sidebarPages[currentPage].scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };

    canvasContainer.addEventListener("scroll", handleCanvasScroll);
    return () => canvasContainer.removeEventListener("scroll", handleCanvasScroll);
  }, [activePage, setActivePage]);

  const handleDownloadPdf = () => {
    toast({ title: "Downloading PDF..." });
    downloadPdf();
  };

  return (
    <div className="w-64 bg-gray-50 border-r flex flex-col h-full shrink-0">
      <div className="p-4 border-b space-y-2">
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept=".pdf"
          onChange={handleUploadPdf}
        />

        <Button
          variant="outline"
          className="w-full justify-between bg-white"
          onClick={handleAddPage}
        >
          <span className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Page
          </span>
          <ChevronDown className="w-4 h-4 opacity-50" />
        </Button>

        <Button
          variant="outline"
          className="w-full justify-between bg-white"
          onClick={() => fileInputRef.current?.click()}
        >
          <span className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Merge PDF
          </span>
        </Button>
        <Button
          variant="outline"
          className="w-full justify-between bg-white"
          onClick={handleDownloadPdf}
        >
          <span className="flex items-center gap-2">
            <FileType className="w-4 h-4" />
            Download PDF
          </span>
        </Button>
      </div>

      <div ref={sidebarScrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {pdfPages.map((page, index) => {
          const pageText = extractedTextItems
            .filter((item) => item.pageIndex === index)
            .slice(0, 5)
            .map((item) => item.text)
            .join(" ")
            .trim();

          return (
            <div
              key={index}
              onClick={() => handlePageClick(index)}
              className={`sidebar-page relative group cursor-pointer transition-all ${
                activePage === index
                  ? "ring-2 ring-primary"
                  : "hover:ring-2 hover:ring-gray-300"
              }`}
            >
              <div className="absolute left-2 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400 -ml-6">
                {index + 1}
              </div>

              <div
                className="bg-white shadow-sm border rounded-sm overflow-hidden relative"
                style={{
                  aspectRatio: pageDimensions[index]
                    ? `${pageDimensions[index].width} / ${pageDimensions[index].height}`
                    : "3 / 4",
                }}
              >
                <img
                  src={page}
                  alt={`Page ${index + 1}`}
                  className="w-full h-full object-contain"
                />
                {pageText.length > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                    <p className="text-white text-[7px] line-clamp-2 leading-tight">
                      {pageText.substring(0, 120)}{pageText.length > 120 ? '...' : ''}
                    </p>
                  </div>
                )}
              </div>

              <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="p-1 bg-white rounded shadow cursor-grab">
                  <GripVertical className="w-3 h-3 text-gray-500" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      
    </div>
  );
}
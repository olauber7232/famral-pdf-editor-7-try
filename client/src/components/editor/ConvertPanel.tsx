
import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RefreshCw, Download, FileText, Image, FileCode, File } from "lucide-react";
import { useFileStore } from "@/lib/store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Slider } from "@/components/ui/slider";

interface ConvertPanelProps {
  onClose: () => void;
}

export function ConvertPanel({ onClose }: ConvertPanelProps) {
  const { pdfFile, pdfPages } = useFileStore();
  const { toast } = useToast();
  const [outputFormat, setOutputFormat] = useState<'word' | 'excel' | 'powerpoint' | 'image' | 'html' | 'txt'>('word');
  const [imageFormat, setImageFormat] = useState<'jpg' | 'png' | 'tiff'>('jpg');
  const [imageQuality, setImageQuality] = useState([90]);
  const [maintainLayout, setMaintainLayout] = useState(true);
  const [extractImages, setExtractImages] = useState(false);
  const [ocrEnabled, setOcrEnabled] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [conversionComplete, setConversionComplete] = useState(false);
  const [selectedPages, setSelectedPages] = useState<'all' | 'current' | 'range'>('all');

  const formatOptions = {
    word: { icon: FileText, name: 'Microsoft Word (.docx)', color: 'blue' },
    excel: { icon: FileText, name: 'Microsoft Excel (.xlsx)', color: 'green' },
    powerpoint: { icon: FileText, name: 'PowerPoint (.pptx)', color: 'orange' },
    image: { icon: Image, name: 'Images (JPG/PNG/TIFF)', color: 'purple' },
    html: { icon: FileCode, name: 'HTML (.html)', color: 'red' },
    txt: { icon: File, name: 'Plain Text (.txt)', color: 'gray' },
  };

  const handleConvert = async () => {
    if (!pdfFile) {
      toast({
        title: "Error",
        description: "No PDF file loaded",
        variant: "destructive",
      });
      return;
    }

    setIsConverting(true);
    setConversionComplete(false);

    try {
      // Simulate conversion process
      await new Promise(resolve => setTimeout(resolve, 3000));

      setConversionComplete(true);
      toast({
        title: "Conversion Complete!",
        description: `PDF converted to ${formatOptions[outputFormat].name}`,
      });
    } catch (error) {
      toast({
        title: "Conversion Failed",
        description: "An error occurred during conversion",
        variant: "destructive",
      });
    } finally {
      setIsConverting(false);
    }
  };

  const handleDownload = () => {
    if (!conversionComplete) {
      toast({
        title: "No converted file",
        description: "Please convert the file first",
        variant: "destructive",
      });
      return;
    }

    const fileExtension = outputFormat === 'word' ? 'docx' : 
                          outputFormat === 'excel' ? 'xlsx' :
                          outputFormat === 'powerpoint' ? 'pptx' :
                          outputFormat === 'image' ? imageFormat :
                          outputFormat === 'html' ? 'html' : 'txt';

    toast({
      title: "Download Started",
      description: `Your ${fileExtension.toUpperCase()} file is downloading`,
    });
  };

  const FormatIcon = formatOptions[outputFormat].icon;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <RefreshCw className="w-5 h-5" />
          Convert PDF
        </h3>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>

      {/* Output Format Selection */}
      <div className="space-y-3">
        <Label>Convert To</Label>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(formatOptions).map(([key, { icon: Icon, name, color }]) => (
            <button
              key={key}
              onClick={() => setOutputFormat(key as any)}
              className={`p-4 rounded-lg border-2 transition-all ${
                outputFormat === key
                  ? `border-${color}-500 bg-${color}-50`
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <Icon className={`w-6 h-6 mx-auto mb-2 ${outputFormat === key ? `text-${color}-600` : 'text-gray-400'}`} />
              <p className={`text-xs font-medium ${outputFormat === key ? `text-${color}-900` : 'text-gray-600'}`}>
                {name.split('(')[0]}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Image Format Options */}
      {outputFormat === 'image' && (
        <>
          <div className="space-y-3">
            <Label>Image Format</Label>
            <Select value={imageFormat} onValueChange={(v: any) => setImageFormat(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="jpg">JPEG (.jpg) - Best for photos</SelectItem>
                <SelectItem value="png">PNG (.png) - Best for graphics</SelectItem>
                <SelectItem value="tiff">TIFF (.tiff) - Best for archival</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <Label>Image Quality: {imageQuality[0]}%</Label>
            <Slider
              value={imageQuality}
              onValueChange={setImageQuality}
              min={10}
              max={100}
              step={5}
              className="w-full"
            />
          </div>
        </>
      )}

      {/* Page Selection */}
      <div className="space-y-3">
        <Label>Pages to Convert</Label>
        <Select value={selectedPages} onValueChange={(v: any) => setSelectedPages(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Pages ({pdfPages.length})</SelectItem>
            <SelectItem value="current">Current Page Only</SelectItem>
            <SelectItem value="range">Custom Range</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Conversion Options */}
      <div className="space-y-4 border-t pt-4">
        <Label className="font-semibold">Conversion Options</Label>
        
        {(outputFormat === 'word' || outputFormat === 'html') && (
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-medium">Maintain Original Layout</span>
              <p className="text-xs text-gray-500">Preserve formatting and structure</p>
            </div>
            <Switch checked={maintainLayout} onCheckedChange={setMaintainLayout} />
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-medium">Extract Images</span>
            <p className="text-xs text-gray-500">Save embedded images separately</p>
          </div>
          <Switch checked={extractImages} onCheckedChange={setExtractImages} />
        </div>

        {(outputFormat === 'word' || outputFormat === 'txt') && (
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-medium">Enable OCR</span>
              <p className="text-xs text-gray-500">Extract text from scanned PDFs</p>
            </div>
            <Switch checked={ocrEnabled} onCheckedChange={setOcrEnabled} />
          </div>
        )}
      </div>

      {/* Conversion Preview */}
      {conversionComplete && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-500 text-white p-2 rounded-full">
              <FormatIcon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-green-900">Conversion Successful!</p>
              <p className="text-sm text-green-700">
                Your PDF has been converted to {formatOptions[outputFormat].name}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-3 pt-4">
        <Button 
          className="w-full" 
          onClick={handleConvert}
          disabled={isConverting || !pdfFile}
        >
          {isConverting ? (
            <>Converting...</>
          ) : (
            <>
              <RefreshCw className="w-4 h-4 mr-2" />
              Convert to {formatOptions[outputFormat].name.split('(')[0]}
            </>
          )}
        </Button>

        {conversionComplete && (
          <Button 
            variant="outline" 
            className="w-full"
            onClick={handleDownload}
          >
            <Download className="w-4 h-4 mr-2" />
            Download Converted File
          </Button>
        )}
      </div>

      {/* Conversion Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <p className="font-semibold mb-2 text-blue-900">💡 Conversion Tips:</p>
        <ul className="space-y-1 text-blue-800 text-xs">
          <li>• Word format is best for editing text content</li>
          <li>• Image format preserves exact visual appearance</li>
          <li>• Enable OCR for scanned PDF documents</li>
          <li>• HTML format is great for web publishing</li>
        </ul>
      </div>
    </div>
  );
}

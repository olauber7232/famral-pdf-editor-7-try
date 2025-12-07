
import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Minimize2, Download, Settings, Image, FileText } from "lucide-react";
import { useFileStore } from "@/lib/store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";

interface CompressPanelProps {
  onClose: () => void;
}

export function CompressPanel({ onClose }: CompressPanelProps) {
  const { pdfFile } = useFileStore();
  const { toast } = useToast();
  const [quality, setQuality] = useState([75]);
  const [compressionLevel, setCompressionLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [optimizeImages, setOptimizeImages] = useState(true);
  const [reduceFonts, setReduceFonts] = useState(true);
  const [removeMetadata, setRemoveMetadata] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [compressedSize, setCompressedSize] = useState<number>(0);

  useEffect(() => {
    if (pdfFile) {
      setOriginalSize(pdfFile.size);
    }
  }, [pdfFile]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const getCompressionRatio = () => {
    if (originalSize === 0) return 0;
    const ratio = ((originalSize - compressedSize) / originalSize) * 100;
    return Math.round(ratio);
  };

  const handleCompress = async () => {
    if (!pdfFile) {
      toast({
        title: "Error",
        description: "No PDF file loaded",
        variant: "destructive",
      });
      return;
    }

    setIsCompressing(true);

    try {
      // Simulate compression with quality settings
      const qualityFactor = quality[0] / 100;
      const levelMultiplier = compressionLevel === 'high' ? 0.5 : compressionLevel === 'medium' ? 0.7 : 0.85;
      const imageFactor = optimizeImages ? 0.8 : 1;
      const fontFactor = reduceFonts ? 0.95 : 1;
      const metadataFactor = removeMetadata ? 0.98 : 1;

      // Simulate compression calculation
      const estimatedSize = Math.round(
        originalSize * qualityFactor * levelMultiplier * imageFactor * fontFactor * metadataFactor
      );

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      setCompressedSize(estimatedSize);

      toast({
        title: "Compression Complete!",
        description: `File size reduced by ${getCompressionRatio()}%`,
      });
    } catch (error) {
      toast({
        title: "Compression Failed",
        description: "An error occurred during compression",
        variant: "destructive",
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDownload = () => {
    if (compressedSize === 0) {
      toast({
        title: "No compressed file",
        description: "Please compress the file first",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Download Started",
      description: "Your compressed PDF is downloading",
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <Minimize2 className="w-5 h-5" />
          Compress PDF
        </h3>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>

      {/* File Info */}
      <div className="bg-gray-50 rounded-lg p-4 space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium">Original Size:</span>
          <span className="text-sm font-bold">{formatFileSize(originalSize)}</span>
        </div>
        {compressedSize > 0 && (
          <>
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">Compressed Size:</span>
              <span className="text-sm font-bold text-green-600">{formatFileSize(compressedSize)}</span>
            </div>
            <div className="flex justify-between items-center border-t pt-2">
              <span className="text-sm font-medium">Saved:</span>
              <span className="text-sm font-bold text-blue-600">{getCompressionRatio()}%</span>
            </div>
          </>
        )}
      </div>

      {/* Compression Level */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Compression Level
        </Label>
        <Select value={compressionLevel} onValueChange={(v: any) => setCompressionLevel(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="low">Low (Best Quality)</SelectItem>
            <SelectItem value="medium">Medium (Balanced)</SelectItem>
            <SelectItem value="high">High (Maximum Compression)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Quality Slider */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <Label>Image Quality: {quality[0]}%</Label>
        </div>
        <Slider
          value={quality}
          onValueChange={setQuality}
          min={10}
          max={100}
          step={5}
          className="w-full"
        />
        <p className="text-xs text-gray-500">
          Lower quality = smaller file size, but reduced image clarity
        </p>
      </div>

      {/* Advanced Options */}
      <div className="space-y-4 border-t pt-4">
        <Label className="font-semibold">Advanced Options</Label>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Image className="w-4 h-4" />
            <span className="text-sm">Optimize Images</span>
          </div>
          <Switch checked={optimizeImages} onCheckedChange={setOptimizeImages} />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            <span className="text-sm">Reduce Font Embedding</span>
          </div>
          <Switch checked={reduceFonts} onCheckedChange={setReduceFonts} />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            <span className="text-sm">Remove Metadata</span>
          </div>
          <Switch checked={removeMetadata} onCheckedChange={setRemoveMetadata} />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3 pt-4">
        <Button 
          className="w-full" 
          onClick={handleCompress}
          disabled={isCompressing || !pdfFile}
        >
          {isCompressing ? (
            <>Processing...</>
          ) : (
            <>
              <Minimize2 className="w-4 h-4 mr-2" />
              Compress PDF
            </>
          )}
        </Button>

        {compressedSize > 0 && (
          <Button 
            variant="outline" 
            className="w-full"
            onClick={handleDownload}
          >
            <Download className="w-4 h-4 mr-2" />
            Download Compressed PDF
          </Button>
        )}
      </div>

      {/* Tips */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <p className="font-semibold mb-2 text-blue-900">💡 Tips for Best Results:</p>
        <ul className="space-y-1 text-blue-800 text-xs">
          <li>• Medium compression provides the best balance</li>
          <li>• High compression may reduce image quality significantly</li>
          <li>• Optimizing images saves the most space</li>
          <li>• Remove metadata to reduce file size by 2-5%</li>
        </ul>
      </div>
    </div>
  );
}

import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface ExtractedTextItem {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  pageIndex: number;
  color: string;
  fontWeight?: string;
  fontStyle?: string;
  backgroundColor: string;
  originalColor: string;
}

function sampleBackgroundColor(canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';

  const sampleX = Math.max(0, Math.min(Math.floor(x), canvas.width - 1));
  const sampleY = Math.max(0, Math.min(Math.floor(y), canvas.height - 1));
  const sampleWidth = Math.max(1, Math.min(Math.floor(width), canvas.width - sampleX));
  const sampleHeight = Math.max(1, Math.min(Math.floor(height), canvas.height - sampleY));

  try {
    const imageData = ctx.getImageData(sampleX, sampleY, sampleWidth, sampleHeight);
    const data = imageData.data;

    let r = 0, g = 0, b = 0, count = 0;

    for (let i = 0; i < Math.min(data.length, 400); i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }

    if (count > 0) {
      r = Math.round(r / count);
      g = Math.round(g / count);
      b = Math.round(b / count);
      return `rgb(${r}, ${g}, ${b})`;
    }
  } catch (e) {
    console.warn('Could not sample background color:', e);
  }

  return '#ffffff';
}

function sampleTextColor(canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#000000';

  // Sample a larger area to find the most saturated/darkest pixels (actual text)
  const sampleWidth = Math.min(Math.ceil(width), 20);
  const sampleHeight = Math.min(Math.ceil(height), 10);
  const sampleX = Math.max(0, Math.min(Math.floor(x + width * 0.3), canvas.width - sampleWidth));
  const sampleY = Math.max(0, Math.min(Math.floor(y + height * 0.3), canvas.height - sampleHeight));
  
  try {
    const imageData = ctx.getImageData(sampleX, sampleY, sampleWidth, sampleHeight);
    const data = imageData.data;

    // Collect all non-white, non-transparent pixels with their saturation
    const colors: { r: number; g: number; b: number; brightness: number; saturation: number }[] = [];

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];

      // Skip transparent or very light pixels
      if (a < 128) continue;

      const brightness = (r + g + b) / 3;
      
      // Skip very light pixels (likely background or anti-aliasing)
      if (brightness > 240) continue;

      // Calculate saturation to prefer more saturated colors (actual text vs anti-aliasing)
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const saturation = max === 0 ? 0 : (max - min) / max;

      colors.push({ r, g, b, brightness, saturation });
    }

    if (colors.length > 0) {
      // Sort by darkness first (lower brightness = darker), then by saturation
      // This prioritizes actual text pixels over anti-aliased edges
      colors.sort((a, b) => {
        const darknessDiff = a.brightness - b.brightness;
        if (Math.abs(darknessDiff) > 30) return darknessDiff;
        return b.saturation - a.saturation; // Prefer more saturated if brightness similar
      });

      // Take the darkest color from the top 20% to avoid outliers
      const topColors = colors.slice(0, Math.max(1, Math.floor(colors.length * 0.2)));
      const textColor = topColors[0];
      
      return `#${textColor.r.toString(16).padStart(2, '0')}${textColor.g.toString(16).padStart(2, '0')}${textColor.b.toString(16).padStart(2, '0')}`;
    }
  } catch (e) {
    console.warn('Could not sample text color:', e);
  }

  // Default to black if no color found
  return '#000000';
}

function createTextSuppressedContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')!;
  const originalFillText = ctx.fillText.bind(ctx);
  const originalStrokeText = ctx.strokeText.bind(ctx);

  ctx.fillText = function() {};
  ctx.strokeText = function() {};

  return ctx;
}

function mergeAdjacentTextItems(items: ExtractedTextItem[]): ExtractedTextItem[] {
  if (items.length === 0) return items;

  // Group by page first
  const pageGroups = new Map<number, ExtractedTextItem[]>();
  items.forEach(item => {
    if (!pageGroups.has(item.pageIndex)) {
      pageGroups.set(item.pageIndex, []);
    }
    pageGroups.get(item.pageIndex)!.push(item);
  });

  const mergedItems: ExtractedTextItem[] = [];

  pageGroups.forEach((pageItems, pageIndex) => {
    // Sort by Y first (top to bottom), then by X (left to right)
    const sorted = [...pageItems].sort((a, b) => {
      const yDiff = a.y - b.y;
      if (Math.abs(yDiff) > 3) return yDiff; // Different lines
      return a.x - b.x; // Same line, sort by X
    });

    let currentGroup: ExtractedTextItem[] = [];
    
    sorted.forEach((item, index) => {
      if (currentGroup.length === 0) {
        currentGroup.push(item);
        return;
      }

      const lastItem = currentGroup[currentGroup.length - 1];
      const yTolerance = 3; // Pixels tolerance for same line
      const xGap = item.x - (lastItem.x + lastItem.width);
      const maxGap = lastItem.fontSize * 0.5; // Max gap between words

      // Check if on same line and close enough horizontally
      const sameLine = Math.abs(item.y - lastItem.y) <= yTolerance;
      const adjacent = xGap >= 0 && xGap <= maxGap;

      if (sameLine && adjacent) {
        // Merge with current group
        currentGroup.push(item);
      } else {
        // Finalize current group and start new one
        if (currentGroup.length > 0) {
          mergedItems.push(mergeGroup(currentGroup));
        }
        currentGroup = [item];
      }
    });

    // Don't forget the last group
    if (currentGroup.length > 0) {
      mergedItems.push(mergeGroup(currentGroup));
    }
  });

  return mergedItems;
}

function mergeGroup(group: ExtractedTextItem[]): ExtractedTextItem {
  if (group.length === 1) return group[0];

  // Combine text with spaces
  const mergedText = group.map(item => item.text).join(' ');
  
  // Calculate combined dimensions
  const minX = Math.min(...group.map(item => item.x));
  const maxX = Math.max(...group.map(item => item.x + item.width));
  const minY = Math.min(...group.map(item => item.y));
  const maxY = Math.max(...group.map(item => item.y + item.height));

  // Use properties from first item as base
  const firstItem = group[0];

  return {
    ...firstItem,
    id: `merged-${firstItem.id}`,
    text: mergedText,
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export async function extractTextFromPdf(file: File): Promise<ExtractedTextItem[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const arrayBuffer = e.target?.result as ArrayBuffer;

        const loadingTask = pdfjsLib.getDocument({
          data: arrayBuffer,
          useWorkerFetch: false,
          isEvalSupported: false,
        });

        const pdf = await loadingTask.promise;
        const allTextItems: ExtractedTextItem[] = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1 });

          const textCanvas = document.createElement('canvas');
          textCanvas.width = viewport.width;
          textCanvas.height = viewport.height;
          const textContext = textCanvas.getContext('2d', { willReadFrequently: true });

          if (textContext) {
            textContext.fillStyle = '#ffffff';
            textContext.fillRect(0, 0, textCanvas.width, textCanvas.height);
            
            await page.render({
              canvasContext: textContext,
              viewport: viewport,
            } as any).promise;
          }

          const bgCanvas = document.createElement('canvas');
          bgCanvas.width = viewport.width;
          bgCanvas.height = viewport.height;
          
          // Get context with willReadFrequently before text suppression
          const bgCtx = bgCanvas.getContext('2d', { willReadFrequently: true });
          if (!bgCtx) continue;
          
          const bgContext = bgCtx;
          // Apply text suppression
          const originalFillText = bgContext.fillText.bind(bgContext);
          const originalStrokeText = bgContext.strokeText.bind(bgContext);
          bgContext.fillText = function() {};
          bgContext.strokeText = function() {};

          bgContext.fillStyle = '#ffffff';
          bgContext.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

          await page.render({
            canvasContext: bgContext,
            viewport: viewport,
          } as any).promise;

          const textContent = await page.getTextContent();

          textContent.items.forEach((item: any, index: number) => {
            if (!item.str || !item.str.trim()) return;

            const cleanText = item.str.replace(/\0/g, '').replace(/\uFFFD/g, '').trim();
            if (!cleanText) return;

            const t = item.transform;
            const fontHeight = Math.sqrt(t[2] * t[2] + t[3] * t[3]);

            let x = t[4];
            let y = viewport.height - t[5] - fontHeight;

            const width = (item.width) || item.str.length * fontHeight * 0.6;

            let fontWeight = 'normal';
            let fontStyle = 'normal';

            if (item.fontName) {
                const fontNameLower = item.fontName.toLowerCase();
                if (fontNameLower.includes('bold')) {
                    fontWeight = 'bold';
                }
                if (fontNameLower.includes('italic') || fontNameLower.includes('oblique')) {
                    fontStyle = 'italic';
                }
            }

            const backgroundColor = sampleBackgroundColor(bgCanvas, x, y, width, fontHeight);

            const textColor = sampleTextColor(textCanvas, x, y, width, fontHeight);

            allTextItems.push({
              id: `text-${pageNum}-${index}-${Date.now()}`,
              text: cleanText,
              x,
              y,
              width,
              height: fontHeight,
              fontSize: fontHeight,
              fontFamily: item.fontName || 'sans-serif',
              color: textColor,
              fontWeight,
              fontStyle,
              pageIndex: pageNum - 1,
              backgroundColor,
              originalColor: textColor,
            });
          });
        }

        // Merge adjacent items before returning
        const mergedItems = mergeAdjacentTextItems(allTextItems);
        resolve(mergedItems);
      } catch (error) {
        console.error('Error extracting text from PDF:', error);
        reject(error);
      }
    };

    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
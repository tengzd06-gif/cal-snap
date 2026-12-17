export interface ProcessedImage {
  aiDataUrl: string;
  thumbnailDataUrl: string;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取该图片文件'));
    };
    img.src = url;
  });
}

function resizeToDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): string {
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, maxDimension / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('浏览器不支持 Canvas 图片处理');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compress a user-selected/captured photo into:
 * - aiDataUrl (<=1024px) for multimodal AI upload
 * - thumbnailDataUrl (<=160px) for lightweight IndexedDB storage
 */
export async function processFoodImage(file: File): Promise<ProcessedImage> {
  const img = await loadImage(file);
  const aiDataUrl = resizeToDataUrl(img, 1024, 0.82);
  const thumbnailDataUrl = resizeToDataUrl(img, 160, 0.7);
  return { aiDataUrl, thumbnailDataUrl };
}

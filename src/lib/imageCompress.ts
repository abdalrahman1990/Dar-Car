import { BLUEPRINT_LIMITS } from './catalog.ts';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_SOURCE_BYTES = 12 * 1024 * 1024; // 12 MB raw upload guard
const DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر قراءة ملف الصورة. تأكد من أنه صورة صالحة.'));
    };
    img.src = objectUrl;
  });
}

function estimateDimensions(width: number, height: number, maxSide: number): { w: number; h: number } {
  if (width <= maxSide && height <= maxSide) return { w: width, h: height };
  if (width >= height) {
    return { w: maxSide, h: Math.max(1, Math.round((height * maxSide) / width)) };
  }
  return { w: Math.max(1, Math.round((width * maxSide) / height)), h: maxSide };
}

/**
 * Compresses a user-selected photo into a compact JPEG data URL guaranteed
 * to satisfy Firestore review photo size and format limits.
 */
export async function compressReviewPhoto(file: File): Promise<string> {
  if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة (JPG أو PNG أو WebP).');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('حجم الصورة كبير جداً. الحد الأقصى 12 ميجابايت قبل الضغط.');
  }

  const img = await loadImageElement(file);
  const attempts: { maxSide: number; quality: number }[] = [
    { maxSide: 520, quality: 0.68 },
    { maxSide: 440, quality: 0.58 },
    { maxSide: 360, quality: 0.5 },
    { maxSide: 300, quality: 0.42 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور حالياً.');
  }

  for (const attempt of attempts) {
    const { w, h } = estimateDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, attempt.maxSide);
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
    if (
      dataUrl.length >= 20 &&
      dataUrl.length <= BLUEPRINT_LIMITS.reviewPhotoMaxLen &&
      DATA_URL_REGEX.test(dataUrl)
    ) {
      return dataUrl;
    }
  }

  throw new Error('تعذر ضغط هذه الصورة إلى الحجم المطلوب. جرّب صورة أصغر.');
}

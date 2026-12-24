export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function formatPriceRange(min: number, max: number): string {
  if (min === max) return formatNaira(min);
  return `${formatNaira(min)} – ${formatNaira(max)}`;
}

export function computeDeposit60(total: number): number {
  return Math.round(total * 0.6);
}

export function computeBalance40(total: number): number {
  return total - computeDeposit60(total);
}

export interface RefundBreakdown {
  grossPaid: number;
  refundFeePercent: 5;
  refundFeeAmount: number;
  netRefundAmount: number;
}

export function computeRefundBreakdown(grossPaid: number): RefundBreakdown {
  const safeGross = Math.max(0, Math.round(grossPaid));
  const refundFeeAmount = Math.round(safeGross * 0.05);
  return {
    grossPaid: safeGross,
    refundFeePercent: 5,
    refundFeeAmount,
    netRefundAmount: safeGross - refundFeeAmount,
  };
}

export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr${h > 1 ? 's' : ''}` : `${h} hr ${m} min`;
}

export function formatDateShort(isoOrDate: string): string {
  const parsed = new Date(isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function randomUint32(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

export function generateId(prefix: string): string {
  const rand = randomUint32().toString(36).slice(0, 6);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateReferralCode(name: string): string {
  const letters = name
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'J');
  const digits = 1000 + (randomUint32() % 9000);
  return `JW-${letters}${digits}`;
}

export function paginate<T>(items: T[], page: number, pageSize: number): {
  slice: T[];
  totalPages: number;
  safePage: number;
  total: number;
} {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    slice: items.slice(start, start + pageSize),
    totalPages,
    safePage,
    total,
  };
}

export function compressImageFile(file: File, maxDimension = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please upload a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 8 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height >= width && height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not read the selected image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to load the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^\/(?:src\/assets\/)?images\/[a-z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(trimmed)) {
    return !trimmed.includes('..');
  }
  if (trimmed.startsWith('data:image/')) {
    return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 650_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

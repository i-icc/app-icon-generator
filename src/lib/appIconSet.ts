import JSZip from 'jszip';

export type ResizeMode = 'cover' | 'contain';

export type IconImage = {
  idiom: 'iphone' | 'ipad' | 'ios-marketing';
  size: string;
  scale: '1x' | '2x' | '3x';
  filename: string;
  pixels: number;
};

export type IconFile = {
  filename: string;
  pixels: number;
};

export type ImageMetadata = {
  width: number;
  height: number;
  type: string;
  sizeInBytes: number;
};

export type GenerateOptions = {
  resizeMode: ResizeMode;
  backgroundColor: string;
  onProgress?: (completed: number, total: number) => void;
};

type DrawableImage = HTMLImageElement | ImageBitmap;

export const ICON_IMAGES: IconImage[] = [
  { idiom: 'iphone', size: '20x20', scale: '2x', filename: 'Icon-App-20x20@2x.png', pixels: 40 },
  { idiom: 'iphone', size: '20x20', scale: '3x', filename: 'Icon-App-20x20@3x.png', pixels: 60 },
  { idiom: 'iphone', size: '29x29', scale: '2x', filename: 'Icon-App-29x29@2x.png', pixels: 58 },
  { idiom: 'iphone', size: '29x29', scale: '3x', filename: 'Icon-App-29x29@3x.png', pixels: 87 },
  { idiom: 'iphone', size: '40x40', scale: '2x', filename: 'Icon-App-40x40@2x.png', pixels: 80 },
  { idiom: 'iphone', size: '40x40', scale: '3x', filename: 'Icon-App-40x40@3x.png', pixels: 120 },
  { idiom: 'iphone', size: '60x60', scale: '2x', filename: 'Icon-App-60x60@2x.png', pixels: 120 },
  { idiom: 'iphone', size: '60x60', scale: '3x', filename: 'Icon-App-60x60@3x.png', pixels: 180 },
  { idiom: 'ipad', size: '20x20', scale: '1x', filename: 'Icon-App-20x20@1x.png', pixels: 20 },
  { idiom: 'ipad', size: '20x20', scale: '2x', filename: 'Icon-App-20x20@2x.png', pixels: 40 },
  { idiom: 'ipad', size: '29x29', scale: '1x', filename: 'Icon-App-29x29@1x.png', pixels: 29 },
  { idiom: 'ipad', size: '29x29', scale: '2x', filename: 'Icon-App-29x29@2x.png', pixels: 58 },
  { idiom: 'ipad', size: '40x40', scale: '1x', filename: 'Icon-App-40x40@1x.png', pixels: 40 },
  { idiom: 'ipad', size: '40x40', scale: '2x', filename: 'Icon-App-40x40@2x.png', pixels: 80 },
  { idiom: 'ipad', size: '76x76', scale: '1x', filename: 'Icon-App-76x76@1x.png', pixels: 76 },
  { idiom: 'ipad', size: '76x76', scale: '2x', filename: 'Icon-App-76x76@2x.png', pixels: 152 },
  { idiom: 'ipad', size: '83.5x83.5', scale: '2x', filename: 'Icon-App-83.5x83.5@2x.png', pixels: 167 },
  {
    idiom: 'ios-marketing',
    size: '1024x1024',
    scale: '1x',
    filename: 'Icon-App-1024x1024@1x.png',
    pixels: 1024,
  },
];

export const ICON_FILES: IconFile[] = Array.from(
  ICON_IMAGES.reduce((files, image) => {
    files.set(image.filename, { filename: image.filename, pixels: image.pixels });
    return files;
  }, new Map<string, IconFile>()).values(),
).sort((left, right) => left.pixels - right.pixels || left.filename.localeCompare(right.filename));

export async function readImageMetadata(file: File): Promise<ImageMetadata> {
  assertImageFile(file);

  const source = await loadImage(file);
  const { width, height } = getImageSize(source);
  releaseImage(source);

  return {
    width,
    height,
    type: file.type || 'image',
    sizeInBytes: file.size,
  };
}

export async function generateAppIconZip(file: File, options: GenerateOptions): Promise<Blob> {
  assertImageFile(file);

  const source = await loadImage(file);
  const zip = new JSZip();
  const appIconSet = zip.folder('AppIcon.appiconset');

  if (!appIconSet) {
    releaseImage(source);
    throw new Error('ZIP フォルダを作成できませんでした。');
  }

  let completed = 0;

  try {
    for (const iconFile of ICON_FILES) {
      const blob = await renderIcon(source, iconFile.pixels, options);
      appIconSet.file(iconFile.filename, blob);
      completed += 1;
      options.onProgress?.(completed, ICON_FILES.length);
    }

    appIconSet.file('Contents.json', JSON.stringify(createContentsJson(), null, 2));
    zip.file('README.txt', createReadme(file.name, options));

    return zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  } finally {
    releaseImage(source);
  }
}

function assertImageFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error('PNG、JPEG、WebP などの画像ファイルを選択してください。');
  }
}

async function loadImage(file: File): Promise<DrawableImage> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall back to HTMLImageElement for browser/format combinations that ImageBitmap cannot decode.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  const image = new Image();

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('画像を読み込めませんでした。'));
      image.decoding = 'async';
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return image;
}

function getImageSize(source: DrawableImage): { width: number; height: number } {
  if ('naturalWidth' in source) {
    return {
      width: source.naturalWidth,
      height: source.naturalHeight,
    };
  }

  return {
    width: source.width,
    height: source.height,
  };
}

function releaseImage(source: DrawableImage): void {
  if ('close' in source) {
    source.close();
  }
}

async function renderIcon(source: DrawableImage, size: number, options: GenerateOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext('2d', { alpha: false });

  if (!context) {
    throw new Error('Canvas を初期化できませんでした。');
  }

  const { width: sourceWidth, height: sourceHeight } = getImageSize(source);
  const scale =
    options.resizeMode === 'cover'
      ? Math.max(size / sourceWidth, size / sourceHeight)
      : Math.min(size / sourceWidth, size / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const drawX = (size - drawWidth) / 2;
  const drawY = (size - drawHeight) / 2;

  context.fillStyle = options.backgroundColor;
  context.fillRect(0, 0, size, size);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, drawX, drawY, drawWidth, drawHeight);

  return canvasToBlob(canvas);
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }

      reject(new Error('PNG 画像を書き出せませんでした。'));
    }, 'image/png');
  });
}

function createContentsJson(): {
  images: Array<Omit<IconImage, 'pixels'>>;
  info: { author: string; version: number };
} {
  return {
    images: ICON_IMAGES.map((image) => ({
      idiom: image.idiom,
      size: image.size,
      scale: image.scale,
      filename: image.filename,
    })),
    info: {
      author: 'xcode',
      version: 1,
    },
  };
}

function createReadme(sourceName: string, options: GenerateOptions): string {
  return [
    'AppIcon.appiconset',
    '',
    `Source: ${sourceName}`,
    `Resize mode: ${options.resizeMode}`,
    `Background: ${options.backgroundColor}`,
    '',
    'Drop AppIcon.appiconset into Assets.xcassets, or replace the generated PNG files as needed.',
  ].join('\n');
}

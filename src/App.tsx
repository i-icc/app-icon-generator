import { type ChangeEvent, type DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  generateAppIconZip,
  ICON_FILES,
  ICON_IMAGES,
  readImageMetadata,
  type ImageMetadata,
  type ResizeMode,
} from './lib/appIconSet';

const OUTPUT_FILENAME = 'AppIcon.appiconset.zip';

export function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resizeMode, setResizeMode] = useState<ResizeMode>('cover');
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [dragActive, setDragActive] = useState(false);
  const [loadingMetadata, setLoadingMetadata] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    if (!file) {
      setMetadata(null);
      setLoadingMetadata(false);
      return;
    }

    let cancelled = false;
    setMetadata(null);
    setLoadingMetadata(true);

    readImageMetadata(file)
      .then((nextMetadata) => {
        if (!cancelled) {
          setMetadata(nextMetadata);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(toErrorMessage(reason));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMetadata(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  const imageWarning = useMemo(() => {
    if (!metadata) {
      return null;
    }

    if (metadata.width < 1024 || metadata.height < 1024) {
      return '1024 x 1024 未満です。App Store 用としては大きい元画像を使うのがおすすめです。';
    }

    if (metadata.width !== metadata.height) {
      return resizeMode === 'cover'
        ? '正方形ではないため、中央からトリミングして生成します。'
        : '正方形ではないため、背景色で余白を埋めて生成します。';
    }

    return null;
  }, [metadata, resizeMode]);

  const canGenerate = Boolean(file && !loadingMetadata && !generating);

  function selectFile(nextFile: File | undefined): void {
    if (!nextFile) {
      return;
    }

    setFile(nextFile);
    setMetadata(null);
    setError(null);
    setNotice(null);
    setProgress(0);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>): void {
    selectFile(event.target.files?.[0]);
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setDragActive(false);
    selectFile(event.dataTransfer.files[0]);
  }

  async function handleGenerate(): Promise<void> {
    if (!file) {
      return;
    }

    setGenerating(true);
    setError(null);
    setNotice(null);
    setProgress(0);

    try {
      const zip = await generateAppIconZip(file, {
        resizeMode,
        backgroundColor,
        onProgress: (completed, total) => setProgress(completed / total),
      });

      downloadBlob(zip, OUTPUT_FILENAME);
      setNotice(`${ICON_FILES.length} 個の PNG と Contents.json を ZIP にまとめました。`);
    } catch (reason) {
      setError(toErrorMessage(reason));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace" aria-labelledby="page-title">
        <div className="intro">
          <p className="eyebrow">iOS AppIcon.appiconset</p>
          <h1 id="page-title">App Icon Generator</h1>
          <p className="lede">
            1 枚の画像から Xcode と App Store に必要な iPhone / iPad 用アイコンを生成します。
          </p>
        </div>

        <div className="tool-grid">
          <div className="panel upload-panel">
            <label
              className={`drop-zone${dragActive ? ' is-active' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={inputRef}
                className="file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
                onChange={handleInputChange}
              />
              <span className="upload-mark" aria-hidden="true" />
              <span className="drop-title">画像をドロップ</span>
              <span className="drop-subtitle">またはクリックして PNG / JPG / WebP を選択</span>
            </label>

            {previewUrl ? (
              <div className="preview-row">
                <div className="preview-frame">
                  <img src={previewUrl} alt="選択した元画像のプレビュー" />
                </div>
                <div className="file-details">
                  <p className="file-name">{file?.name}</p>
                  {loadingMetadata ? <p>画像情報を確認中...</p> : null}
                  {metadata ? (
                    <>
                      <p>{metadata.width} x {metadata.height}px</p>
                      <p>{formatFileSize(metadata.sizeInBytes)} / {metadata.type}</p>
                    </>
                  ) : null}
                </div>
              </div>
            ) : null}

            {imageWarning ? <p className="callout warning">{imageWarning}</p> : null}
            {error ? <p className="callout error">{error}</p> : null}
            {notice ? <p className="callout success">{notice}</p> : null}
          </div>

          <div className="panel controls-panel">
            <div className="control-group">
              <div>
                <h2>リサイズ</h2>
                <p>正方形ではない画像の扱いを選べます。</p>
              </div>
              <div className="segmented-control" role="group" aria-label="リサイズ方法">
                <button
                  type="button"
                  className={resizeMode === 'cover' ? 'is-selected' : ''}
                  onClick={() => setResizeMode('cover')}
                >
                  中央トリミング
                </button>
                <button
                  type="button"
                  className={resizeMode === 'contain' ? 'is-selected' : ''}
                  onClick={() => setResizeMode('contain')}
                >
                  余白あり
                </button>
              </div>
            </div>

            <div className="control-group">
              <div>
                <h2>背景色</h2>
                <p>透過部分や余白をこの色で塗りつぶします。</p>
              </div>
              <label className="color-control">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(event) => setBackgroundColor(event.target.value)}
                />
                <span>{backgroundColor.toUpperCase()}</span>
              </label>
            </div>

            <button className="generate-button" type="button" disabled={!canGenerate} onClick={handleGenerate}>
              {generating ? '生成中...' : 'ZIP を生成'}
            </button>

            {generating ? (
              <div className="progress" aria-label="生成進捗" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </div>
            ) : null}
          </div>
        </div>

        <section className="output-section" aria-labelledby="output-title">
          <div>
            <h2 id="output-title">出力内容</h2>
            <p>
              {ICON_FILES.length} 個の PNG と Xcode 用 Contents.json を AppIcon.appiconset にまとめます。
            </p>
          </div>
          <div className="spec-grid">
            {ICON_IMAGES.map((image) => (
              <div className="spec-item" key={`${image.idiom}-${image.size}-${image.scale}`}>
                <span>{image.pixels}px</span>
                <strong>{image.size} @{image.scale}</strong>
                <small>{image.idiom}</small>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}

function downloadBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function toErrorMessage(reason: unknown): string {
  if (reason instanceof Error) {
    return reason.message;
  }

  return '処理中にエラーが発生しました。';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

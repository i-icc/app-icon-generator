# app-icon-generator

App Store と Xcode `AppIcon.appiconset` で使う iOS アプリアイコンを一括生成するブラウザアプリです。

## app
[app-icon-generator](https://i-icc.github.io/app-icon-generator)

## 開発環境
Node.js と npm で起動できます。画像処理はブラウザ内で完結し、サーバー API は使いません。

```bash
npm install
npm run dev
```

## ビルド

GitHub Pages でホストしやすいように、静的ファイルを `docs/` に出力します。

```bash
npm run build
```

GitHub Pages は repository の `main` ブランチ `/docs` を公開元に設定してください。

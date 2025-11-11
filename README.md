# app-icon-generator

app store で使用する画像のサイズを一斉に生成するブラウザアプリ

## app
[app-icon-generator](https://i-icc.github.io/app-icon-generator)

## 開発環境
ローカルで `yarn dev` を実行する前に、Node.js に同梱されている Corepack を有効化して Yarn 4.9.1 を使う必要があります。

```bash
# 一度だけ実行すれば OK
corepack enable

# 念のため要求バージョンを取得してアクティブ化
corepack prepare yarn@4.9.1 --activate

# 依存関係のインストールと開発サーバー起動
yarn install
yarn dev
```

Corepack が使えない環境の場合は `npm install` → `npm run dev` でも動作しますが、lock ファイルとの整合性のために Corepack + Yarn を推奨しています。

# Zentaku - FilmServer (HLS トランスコーダ & ストリーミング)

[![English](https://img.shields.io/badge/Language-English-blue)](./README.md) [![日本語](https://img.shields.io/badge/Language-%E6%97%A5%E6%9C%AC%E8%AA%9E-red)](#)

これは、**Zentaku** プラットフォーム専用のローカル HLS ストリーミングおよびビデオ変換サービスです。アップロードされた MP4/MKV ビデオファイルを処理し、Python を介して HLS (`.m3u8` および `.ts`) 形式にトランスコードし、フロントエンドに配信します。

---

## 🌐 プロジェクトエコシステム

1. **[Zentaku_BE (バックエンド)](https://github.com/itsdoanguen/Zentaku)** - コアAPIサービス。
2. **[pbl5_webFE (Webフロントエンド)](https://github.com/UmaMusumeEnjoyer/Zentaku)** - ユーザー向けのWebインターフェース。
3. **[shared-logic (共有ライブラリ)](https://github.com/UmaMusumeEnjoyer/pbl5_fe_shared-logic)** - クライアント間で共有される共通の状態とロジック。
4. **[FilmServer (HLS トランスコーダ)]()** - *現在位置！* (ここにGitHubリンクを追加してください)

---

## 🛠 技術スタック

- **ランタイム:** Node.js & Python 3
- **フレームワーク:** Express.js
- **ファイル処理:** Multer
- **ビデオ変換:** FFmpeg (Python サブプロセス経由)

---

## ✨ 主な機能

- **自動 HLS トランスコーディング:** アップロードされたビデオファイルを最適化されたチャンクストリーム (`.m3u8` & `.ts`) に変換します。
- **字幕抽出:** ビデオと一緒に `.vtt` 字幕を自動的に処理して配信します。
- **高度な CORS & Range サポート:** 正確なシークとクロスオリジンのビデオ再生をサポートします。
- **バックグラウンド処理:** Python スクリプトは非同期で実行され、Node.js サーバーをブロックしません。
- **ライブ進捗トラッキング:** フロントエンドはAPIを介して変換の進捗と完了予定時間（ETA）を追跡できます。

---

## 🚀 インストールとセットアップ

### 前提条件
- **Node.js** (v18+)
- **Python 3.x**
- システムの PATH に追加された **FFmpeg**

### 手順

1. **リポジトリのクローン:**
   ```bash
   git clone <YOUR_REPO_URL>
   cd FilmServer
   ```

2. **Node.js 依存関係のインストール:**
   ```bash
   npm install
   ```

3. **サーバーの起動:**
   ```bash
   npm start
   ```
   *サーバーはデフォルトで `http://localhost:3636` で実行されます。*

---

## 📂 動画ディレクトリ構造

APIとフロントエンドがエピソードを正しく取得できるように、`movies/` ディレクトリ内の変換されたファイルは以下の特定の構造に従う必要があります：

```text
movies/
└── {animeId}/                 # アニメのID (例: 108941)
    ├── 01/                    # 2桁でゼロ埋めされたエピソード番号 (例: 01, 02)
    │   ├── index.m3u8         # HLSマスタープレイリスト
    │   ├── 000.ts             # ビデオチャンク
    │   ├── 001.ts             # ビデオチャンク
    │   └── 01.vtt             # 字幕ファイル (オプション、フォルダ名と一致すること)
    └── 02/
        ├── index.m3u8
        ├── ...
```
*(注: `/api/upload/episode` エンドポイントを使用する場合、この構造は自動的に生成されます)。*

---

## 📁 無視されるフォルダ (データディレクトリ)

このリポジトリは大量のデータを生成します。巨大なファイルがプッシュされるのを防ぐため、`.gitignore` ファイルは以下を無視するように構成されています：
- `movies/`: 処理された HLS ストリームを保存します。
- `temp_uploads/` & `temp/`: 変換前の生ビデオファイルの一時ストレージ。
- `ngrok.exe`: ローカルトンネリング用の実行ファイル。
- `*.mp4`, `*.mkv`: 生のビデオファイル。

---

## 📄 ライセンス

このプロジェクトは ISC ライセンスの下でライセンスされています。

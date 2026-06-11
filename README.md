# Zentaku - FilmServer (HLS Transcoder & Streaming)

[![English](https://img.shields.io/badge/Language-English-blue)](#) [![日本語](https://img.shields.io/badge/Language-%E6%97%A5%E6%9C%AC%E8%AA%9E-red)](./README.ja.md)

This is the dedicated local HLS Streaming and Video Conversion service for the **Zentaku** platform. It processes uploaded MP4/MKV video files, transcodes them into HLS (`.m3u8` and `.ts`) format via Python, and serves them to the frontend.

---

## 🌐 Project Ecosystem

1. **[Zentaku_BE (Backend)](https://github.com/itsdoanguen/Zentaku)** - The core API service.
2. **[pbl5_webFE (Web Frontend)](https://github.com/UmaMusumeEnjoyer/Zentaku)** - The user-facing web interface.
3. **[shared-logic (Shared Library)](https://github.com/UmaMusumeEnjoyer/pbl5_fe_shared-logic)** - Common state and logic shared across clients.
4. **[FilmServer (HLS Transcoder)]()** - *You are here!* (Add your GitHub link here)

---

## 🛠 Tech Stack

- **Runtime:** Node.js & Python 3
- **Framework:** Express.js
- **File Processing:** Multer
- **Video Conversion:** FFmpeg (via Python subprocess)

---

## ✨ Key Features

- **Automated HLS Transcoding:** Converts uploaded video files into optimized chunked streams (`.m3u8` & `.ts`).
- **Subtitle Extraction:** Automatically processes and serves `.vtt` subtitles alongside videos.
- **Advanced CORS & Range Support:** Supports precise seeking and cross-origin video playback.
- **Background Processing:** Python scripts run asynchronously to prevent blocking the Node.js server.
- **Live Progress Tracking:** The frontend can track conversion progress and ETA via API.

---

## 🚀 Installation & Setup

### Prerequisites
- **Node.js** (v18+)
- **Python 3.x**
- **FFmpeg** installed and added to your system's PATH.

### Steps

1. **Clone the repository:**
   ```bash
   git clone <YOUR_REPO_URL>
   cd FilmServer
   ```

2. **Install Node.js dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```
   *The server runs on `http://localhost:3636` by default.*

---

## 📂 Movie Directory Structure

To ensure the API and frontend can correctly fetch your episodes, the converted files in the `movies/` directory must follow this specific strict structure:

```text
movies/
└── {animeId}/                 # ID of the Anime (e.g., 108941)
    ├── 01/                    # Episode number, padded to 2 digits (e.g., 01, 02)
    │   ├── index.m3u8         # HLS master playlist
    │   ├── 000.ts             # Video chunk
    │   ├── 001.ts             # Video chunk
    │   └── 01.vtt             # Subtitle file (optional, must match folder name)
    └── 02/
        ├── index.m3u8
        ├── ...
```
*(Note: If you use the `/api/upload/episode` endpoint, this structure is generated automatically).*

---

## 📁 Ignored Folders (Data Directories)

This repository generates a lot of data. The `.gitignore` file is configured to ignore the following to prevent pushing large files:
- `movies/`: Stores the processed HLS streams.
- `temp_uploads/` & `temp/`: Temporary storage for raw video files before conversion.
- `ngrok.exe`: Local tunneling executable.
- `*.mp4`, `*.mkv`: Raw video files.

---

## 📄 License

This project is licensed under the ISC License.

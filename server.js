const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { spawn } = require('child_process');
const app = express();

// Bật CORS nâng cao cho phép frontend ở IP khác lấy file với Range headers
app.use(cors({
    origin: function (origin, callback) {
        callback(null, true);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    credentials: true,
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length']
}));

app.use(express.json());

// ==================== FILE UPLOAD CONFIG ====================

const MOVIES_DIR = path.join(__dirname, 'movies');
const TEMP_DIR = path.join(__dirname, 'temp_uploads');

// Ensure directories exist
if (!fs.existsSync(MOVIES_DIR)) fs.mkdirSync(MOVIES_DIR, { recursive: true });
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

const uploadStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, TEMP_DIR);
    },
    filename: (_req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${uniqueSuffix}${ext}`);
    }
});

const uploadFilter = (_req, file, cb) => {
    const allowedMimes = [
        'video/mp4', 'video/x-matroska', 'video/webm',  // Video
        'text/vtt', 'application/octet-stream'             // Subtitle (.vtt)
    ];
    const allowedExts = ['.mp4', '.mkv', '.webm', '.vtt'];
    const ext = path.extname(file.originalname).toLowerCase();

    if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error(`Invalid file type: ${file.mimetype} (${ext}). Allowed: mp4, mkv, webm, vtt`));
    }
};

const upload = multer({
    storage: uploadStorage,
    fileFilter: uploadFilter,
    limits: { fileSize: 5 * 1024 * 1024 * 1024 } // 5GB max
});

// Track ongoing conversions
const activeConversions = new Map();

// ==================== STATIC FILE SERVING ====================

// Phục vụ các file tĩnh trong thư mục "movies"
app.use('/movies', express.static(MOVIES_DIR, {
    setHeaders: function (res, filePath) {
        if (filePath.endsWith('.m3u8')) {
            res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        } else if (filePath.endsWith('.ts')) {
            res.setHeader('Content-Type', 'video/MP2T');
        } else if (filePath.endsWith('.vtt')) {
            res.setHeader('Content-Type', 'text/vtt');
        }
    }
}));

// ==================== API ENDPOINTS ====================

// GET /api/movies - List all movies with episode counts
app.get('/api/movies', (req, res) => {
    try {
        if (!fs.existsSync(MOVIES_DIR)) return res.json({ success: true, movies: {} });
        
        const dirs = fs.readdirSync(MOVIES_DIR, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory());
            
        const moviesData = {};
        for (const dir of dirs) {
            const animeId = parseInt(dir.name, 10);
            if (!isNaN(animeId)) {
                const animePath = path.join(MOVIES_DIR, dir.name);
                const episodes = fs.readdirSync(animePath, { withFileTypes: true })
                    .filter(d => d.isDirectory());
                moviesData[animeId] = episodes.length;
            }
        }
        res.json({ success: true, movies: moviesData });
    } catch (err) {
        console.error("Error reading movies directory:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// GET /api/episodes/:animeId - List episodes for a specific anime
app.get('/api/episodes/:animeId', (req, res) => {
    try {
        const animeId = req.params.animeId;
        const animePath = path.join(MOVIES_DIR, animeId);

        if (!fs.existsSync(animePath)) {
            return res.json({ success: true, episodes: [] });
        }

        const episodeDirs = fs.readdirSync(animePath, { withFileTypes: true })
            .filter(d => d.isDirectory())
            .map(d => d.name)
            .sort();

        const episodes = episodeDirs.map(epDir => {
            const epPath = path.join(animePath, epDir);
            const files = fs.readdirSync(epPath);
            const hasHls = files.some(f => f === 'index.m3u8');
            const hasSubtitle = files.some(f => f.endsWith('.vtt'));
            return {
                episodeNumber: epDir,
                hasHls,
                hasSubtitle,
                files: files
            };
        });

        res.json({ success: true, episodes });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// DELETE /api/movies/:animeId - Delete an ENTIRE anime completely from server
app.delete('/api/movies/:animeId', (req, res) => {
    try {
        const { animeId } = req.params;
        const animePath = path.join(MOVIES_DIR, String(animeId));

        if (!fs.existsSync(animePath)) {
            return res.status(404).json({ success: false, error: 'Anime not found on server' });
        }

        // Delete the entire anime directory and all its episodes
        fs.rmSync(animePath, { recursive: true, force: true });
        console.log(`🗑️ Deleted entire anime directory: ${animePath}`);

        res.json({ success: true, message: 'Entire anime deleted successfully' });
    } catch (err) {
        console.error('Delete anime error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// DELETE /api/movies/:animeId/:episodeNumber - Delete an episode completely from server
app.delete('/api/movies/:animeId/:episodeNumber', (req, res) => {
    try {
        const { animeId, episodeNumber } = req.params;
        const epStr = String(episodeNumber).padStart(2, '0');
        const episodePath = path.join(MOVIES_DIR, String(animeId), epStr);

        if (!fs.existsSync(episodePath)) {
            return res.status(404).json({ success: false, error: 'Episode not found' });
        }

        // Delete the directory and its contents
        fs.rmSync(episodePath, { recursive: true, force: true });
        console.log(`🗑️ Deleted episode directory: ${episodePath}`);

        // Check if anime directory is empty, if so, delete it too
        const animePath = path.join(MOVIES_DIR, String(animeId));
        if (fs.existsSync(animePath)) {
            const remainingEps = fs.readdirSync(animePath);
            if (remainingEps.length === 0) {
                fs.rmSync(animePath, { recursive: true, force: true });
                console.log(`🗑️ Deleted empty anime directory: ${animePath}`);
            }
        }

        res.json({ success: true, message: 'Episode deleted successfully' });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/upload/episode - Upload video and subtitle for an episode
app.post('/api/upload/episode',
    upload.fields([
        { name: 'video', maxCount: 1 },
        { name: 'subtitle', maxCount: 1 }
    ]),
    (req, res) => {
        try {
            const { animeId, episodeNumber } = req.body;

            if (!animeId || !episodeNumber) {
                // Clean up uploaded files
                if (req.files) {
                    Object.values(req.files).flat().forEach(f => {
                        if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
                    });
                }
                return res.status(400).json({
                    success: false,
                    error: 'animeId and episodeNumber are required'
                });
            }

            const epStr = String(episodeNumber).padStart(2, '0');
            const episodeDir = path.join(MOVIES_DIR, String(animeId), epStr);
            
            // If the episode directory already exists (Replace Source scenario), delete it fully
            if (fs.existsSync(episodeDir)) {
                fs.rmSync(episodeDir, { recursive: true, force: true });
                console.log(`🗑️ Cleared existing episode directory for replacement: ${episodeDir}`);
            }
            fs.mkdirSync(episodeDir, { recursive: true });

            const result = { animeId, episodeNumber: epStr, videoPath: null, subtitlePath: null };

            // Move video file to temp (for later conversion)
            if (req.files && req.files['video'] && req.files['video'][0]) {
                const videoFile = req.files['video'][0];
                // Keep in temp for conversion, store path
                result.videoPath = videoFile.path;
                result.videoOriginalName = videoFile.originalname;
            }

            // Move subtitle file directly to episode directory
            if (req.files && req.files['subtitle'] && req.files['subtitle'][0]) {
                const subtitleFile = req.files['subtitle'][0];
                const subtitleDest = path.join(episodeDir, `${epStr}.vtt`);
                fs.renameSync(subtitleFile.path, subtitleDest);
                result.subtitlePath = subtitleDest;
            }

            console.log(`📁 Upload received for anime ${animeId} episode ${epStr}`);
            res.json({ success: true, data: result });
        } catch (err) {
            console.error('Upload error:', err);
            res.status(500).json({ success: false, error: err.message });
        }
    }
);

// POST /api/convert/episode - Trigger HLS conversion for an uploaded video
app.post('/api/convert/episode', (req, res) => {
    const { animeId, episodeNumber, videoPath } = req.body;

    if (!animeId || !episodeNumber || !videoPath) {
        return res.status(400).json({
            success: false,
            error: 'animeId, episodeNumber, and videoPath are required'
        });
    }

    if (!fs.existsSync(videoPath)) {
        return res.status(400).json({
            success: false,
            error: `Video file not found at: ${videoPath}`
        });
    }

    const epStr = String(episodeNumber).padStart(2, '0');
    const outputFolder = path.join(MOVIES_DIR, String(animeId), epStr);
    const conversionKey = `${animeId}-${epStr}`;

    // Check if already converting
    if (activeConversions.has(conversionKey)) {
        return res.json({
            success: true,
            status: 'already_processing',
            message: `Conversion already in progress for anime ${animeId} episode ${epStr}`
        });
    }

    // Start background conversion
    const pythonScript = path.join(__dirname, 'convert_single_episode.py');
    const pythonProcess = spawn('python', [pythonScript, videoPath, outputFolder, '10']);

    activeConversions.set(conversionKey, {
        startedAt: new Date().toISOString(),
        animeId,
        episodeNumber: epStr,
        pid: pythonProcess.pid,
        progress: 0,
        eta: -1
    });

    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
        const lines = data.toString().split('\n');
        for (const line of lines) {
            if (!line.trim()) continue;
            try {
                const parsed = JSON.parse(line.trim());
                if (parsed.type === 'progress') {
                    const conv = activeConversions.get(conversionKey);
                    if (conv) {
                        conv.progress = parsed.progress;
                        conv.eta = parsed.eta;
                    }
                    console.log(`📊 Progress: anime ${animeId} ep ${epStr} → ${parsed.progress}% (ETA: ${parsed.eta}s)`);
                } else if (parsed.success !== undefined) {
                    const conv = activeConversions.get(conversionKey);
                    if (conv) {
                        conv.result = parsed;
                    }
                }
            } catch (e) {
                // ignore non-JSON lines
            }
        }
    });

    pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
    });

    pythonProcess.on('close', (code) => {
        const conv = activeConversions.get(conversionKey);

        // Clean up temp video file
        try {
            if (fs.existsSync(videoPath)) fs.unlinkSync(videoPath);
        } catch (e) {
            console.error(`Failed to clean temp file: ${e.message}`);
        }

        if (code === 0) {
            console.log(`✅ Conversion complete: anime ${animeId} ep ${epStr}`);
            if (conv?.result) {
                console.log(`   Encoder: ${conv.result.encoder}, Time: ${conv.result.elapsed_seconds}s`);
            }
            // Mark as completed with 100% and keep visible for 30s
            if (conv) {
                conv.progress = 100;
                conv.eta = 0;
                conv.status = 'completed';
            }
            setTimeout(() => activeConversions.delete(conversionKey), 30000);
        } else {
            console.error(`❌ Conversion failed: anime ${animeId} ep ${epStr}`);
            console.error(`   stderr: ${stderr.slice(-300)}`);
            activeConversions.delete(conversionKey);
        }
    });

    // Respond immediately - conversion runs in background
    res.json({
        success: true,
        status: 'processing',
        message: `HLS conversion started for anime ${animeId} episode ${epStr}. This may take several minutes.`,
        conversionKey
    });
});

// GET /api/convert/status - Check active conversions
app.get('/api/convert/status', (req, res) => {
    const conversions = {};
    for (const [key, val] of activeConversions.entries()) {
        conversions[key] = val;
    }
    res.json({ success: true, activeConversions: conversions });
});

// ==================== START SERVER ====================

const FILM_PORT = process.env.FILM_PORT || 3636;
app.listen(FILM_PORT, () => {
    console.log(`HLS Server running on http://localhost:${FILM_PORT}`);
});
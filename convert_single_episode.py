"""
Convert a single video file to HLS format.
Called by Zentaku_BE via child_process.spawn.

Usage:
  python convert_single_episode.py <input_file> <output_folder> [segment_time]

Arguments:
  input_file     Path to the raw video file (.mp4 or .mkv)
  output_folder  Path to the output directory (will be created if not exists)
  segment_time   Optional HLS segment duration in seconds (default: 10)

Output:
  - index.m3u8 and indexN.ts files in the output_folder
  - Prints JSON status to stdout for the calling process to parse
"""

import subprocess
import os
import sys
import json
import time

def get_video_duration(input_file):
    try:
        cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', input_file]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        return float(result.stdout.strip())
    except Exception:
        return 0.0

def convert_to_hls(input_file, output_folder, segment_time=10):
    """Convert a single video file to HLS (M3U8 + TS segments)."""

    if not os.path.isfile(input_file):
        print(json.dumps({
            "success": False,
            "error": f"Input file not found: {input_file}"
        }))
        sys.exit(1)

    if not os.path.exists(output_folder):
        os.makedirs(output_folder, exist_ok=True)

    output_m3u8 = os.path.join(output_folder, "index.m3u8")

    start_time = time.time()
    duration = get_video_duration(input_file)

    # Try GPU encoding first (NVIDIA NVENC), fallback to CPU
    # Use 0:v:0? and 0:a:0? so it won't crash if audio/video track is missing
    commands = [
        # GPU (NVENC) - fast
        [
            'ffmpeg', '-y',
            '-hwaccel', 'auto',
            '-i', input_file,
            '-map', '0:v:0?',
            '-map', '0:a:0?',
            '-c:v', 'h264_nvenc',
            '-pix_fmt', 'yuv420p',
            '-preset', 'p4',
            '-rc', 'vbr',
            '-cq', '23',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-sn', '-dn',
            '-start_number', '0',
            '-hls_time', str(segment_time),
            '-hls_list_size', '0',
            '-f', 'hls',
            output_m3u8
        ],
        # CPU (libx264) - fallback
        [
            'ffmpeg', '-y',
            '-i', input_file,
            '-map', '0:v:0?',
            '-map', '0:a:0?',
            '-c:v', 'libx264',
            '-preset', 'fast',
            '-crf', '23',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-sn', '-dn',
            '-start_number', '0',
            '-hls_time', str(segment_time),
            '-hls_list_size', '0',
            '-f', 'hls',
            output_m3u8
        ]
    ]

    last_error = None
    for cmd in commands:
        try:
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            
            last_progress_time = 0
            # FFmpeg writes progress to stderr using \r (carriage return),
            # NOT \n (newline). We must read byte-by-byte and split on \r or \n.
            buffer = b''
            while True:
                byte = process.stderr.read(1)
                if not byte:
                    break
                if byte in (b'\r', b'\n'):
                    line = buffer.decode('utf-8', errors='replace').strip()
                    buffer = b''
                    if not line:
                        continue
                    if "time=" in line:
                        try:
                            time_str = line.split("time=")[1].split(" ")[0]
                            if ":" in time_str:
                                h, m, s = time_str.split(":")
                                current_sec = float(h)*3600 + float(m)*60 + float(s)
                                if duration > 0:
                                    percent = round((current_sec / duration) * 100, 2)
                                    if percent > 100: percent = 100.0
                                    
                                    now = time.time()
                                    elapsed = now - start_time
                                    if now - last_progress_time >= 1.0 or percent == 100:
                                        last_progress_time = now
                                        if percent > 0:
                                            total_est = elapsed / (percent / 100)
                                            eta = round(total_est - elapsed)
                                        else:
                                            eta = 0
                                            
                                        print(json.dumps({
                                            "type": "progress",
                                            "progress": percent,
                                            "eta": eta
                                        }), flush=True)
                        except Exception:
                            pass
                    else:
                        last_error = line
                else:
                    buffer += byte

            process.wait()
            if process.returncode == 0:
                elapsed = round(time.time() - start_time, 2)
                encoder = 'nvenc' if 'h264_nvenc' in cmd else 'libx264'
                print(json.dumps({
                    "success": True,
                    "encoder": encoder,
                    "elapsed_seconds": elapsed,
                    "output_folder": output_folder,
                    "output_m3u8": output_m3u8
                }), flush=True)
                return
            else:
                # If GPU failed, try CPU
                continue
        except FileNotFoundError:
            print(json.dumps({
                "success": False,
                "error": "ffmpeg not found. Please install ffmpeg and add it to PATH."
            }))
            sys.exit(1)

    # All encoders failed
    print(json.dumps({
        "success": False,
        "error": f"All encoding methods failed. Last error: {last_error}"
    }))
    sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({
            "success": False,
            "error": "Usage: python convert_single_episode.py <input_file> <output_folder> [segment_time]"
        }))
        sys.exit(1)

    input_file = sys.argv[1]
    output_folder = sys.argv[2]
    segment_time = int(sys.argv[3]) if len(sys.argv) > 3 else 10

    convert_to_hls(input_file, output_folder, segment_time)

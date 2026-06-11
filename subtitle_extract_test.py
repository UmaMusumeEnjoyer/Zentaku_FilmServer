import subprocess
import os
from pathlib import Path

def extract_sub_batch(input_folder, output_folder, sub_index=0):
    """
    Quét toàn bộ thư mục và trích xuất track phụ đề chỉ định từ các file .mkv.
    
    input_folder: Đường dẫn thư mục chứa các file .mkv
    output_folder: Nơi lưu các file .vtt sau khi trích xuất
    sub_index: Chỉ số track sub muốn lấy (0 là track đầu tiên)
    """
    
    # Tạo thư mục đầu ra nếu chưa có
    if not os.path.exists(output_folder):
        os.makedirs(output_folder)
        print(f" đã tạo thư mục: {output_folder}")

    # Lấy danh sách tất cả file .mkv
    mkv_files = list(Path(input_folder).glob("*.mkv"))
    
    if not mkv_files:
        print("❌ Không tìm thấy file .mkv nào trong thư mục này.")
        return

    print(f"🚀 Tìm thấy {len(mkv_files)} file. Bắt đầu xử lý...\n")

    for mkv_path in mkv_files:
        # Tạo tên file đầu ra dựa trên tên file gốc
        file_name = mkv_path.stem  # Lấy tên file không bao gồm đuôi
        output_vtt = os.path.join(output_folder, f"{file_name}.vtt")

        print(f"🎬 Đang xử lý: {mkv_path.name}")

        cmd = [
            'ffmpeg',
            '-y',
            '-i', str(mkv_path),
            '-map', f'0:s:{sub_index}',
            output_vtt
        ]

        try:
            # Chạy lệnh FFmpeg
            # stderr=subprocess.DEVNULL để ẩn bớt các dòng thông báo kỹ thuật của ffmpeg
            subprocess.run(cmd, check=True, stderr=subprocess.PIPE)
            print(f"  ✅ Đã trích xuất xong -> {file_name}.vtt")
        except subprocess.CalledProcessError:
            print(f"  ❌ Lỗi: Có thể file này không có track sub thứ {sub_index}.")
        except Exception as e:
            print(f"  ❌ Lỗi không xác định: {e}")

    print("\n" + "="*30)
    print("✨ TẤT CẢ ĐÃ HOÀN TẤT!")

# ==========================================
# CẤU HÌNH ĐƯỜNG DẪN TẠI ĐÂY
# ==========================================
if __name__ == "__main__":
    # 1. Thư mục chứa các file mkv của bạn (Dùng r"đường_dẫn" để tránh lỗi dấu gạch chéo trên Windows)
    thu_muc_nguon = r"E:\CODE\PBL\PBL5\FilmServer\[MiniMTBB] Steins;Gate S1 (BD 1080p)"
    
    # 2. Thư mục bạn muốn lưu file .vtt
    thu_muc_ich = r"E:\CODE\PBL\PBL5\FilmServer\steins;gate_sub"
    
    # 3. Track sub muốn lấy (0 là track đầu tiên, thường là track mặc định)
    track_so = 0

    extract_sub_batch(thu_muc_nguon, thu_muc_ich, track_so)
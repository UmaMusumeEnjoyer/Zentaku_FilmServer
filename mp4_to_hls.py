import subprocess
import os
from pathlib import Path

def convert_mkv_to_hls_batch(input_folder, output_base_folder, segment_time=6):
    if not os.path.exists(output_base_folder):
        os.makedirs(output_base_folder)

    mkv_files = list(Path(input_folder).glob("*.mkv"))
    
    if not mkv_files:
        print("❌ Không tìm thấy file .mkv nào.")
        return

    print(f"🚀 Bắt đầu đóng gói {len(mkv_files)} tập phim sang định dạng HLS (M3U8)...\n")

    for mkv_path in mkv_files:
        file_name = mkv_path.stem
        episode_folder = os.path.join(output_base_folder, file_name)
        if not os.path.exists(episode_folder):
            os.makedirs(episode_folder)
        
        output_m3u8 = os.path.join(episode_folder, "index.m3u8")

        print(f"🎬 Đang xử lý: {file_name}")

        # Lệnh FFmpeg ĐÃ ĐƯỢC CẬP NHẬT để sửa lỗi 4294967274
        # cmd = [
        #     'ffmpeg',
        #     '-y',
        #     '-i', str(mkv_path),
        #     '-map', '0:v:0',    # CHỈ lấy track video đầu tiên
        #     '-map', '0:a:0',    # CHỈ lấy track audio đầu tiên
        #     '-c:v', 'libx264',  # Convert video sang H.264 (tương thích mọi trình duyệt web)
        #     '-preset', 'fast',  # Cân bằng giữa tốc độ convert và chất lượng
        #     '-crf', '23',       # Mức nén chuẩn để giữ hình ảnh đẹp (18-28 là phổ biến)
        #     '-c:a', 'aac',      # Convert audio sang AAC (chuẩn bắt buộc cho web)
        #     '-b:a', '192k',     # Đảm bảo chất lượng âm thanh tốt
        #     '-sn',              # BỎ QUA toàn bộ phụ đề bên trong mkv
        #     '-dn',              # BỎ QUA toàn bộ dữ liệu đính kèm (như font chữ)
        #     '-start_number', '0',
        #     '-hls_time', str(segment_time),
        #     '-hls_list_size', '0',
        #     '-f', 'hls',
        #     output_m3u8
        # ]
        cmd = [
            'ffmpeg',
            '-y',
            '-hwaccel', 'auto',
            '-i', str(mkv_path),
            '-map', '0:v:0',    
            '-map', '0:a:0',    
            '-c:v', 'h264_nvenc',  # Dùng GPU NVIDIA
            '-pix_fmt', 'yuv420p', # 👈 QUAN TRỌNG: Ép video về 8-bit để card NVIDIA nhận diện được
            '-preset', 'p4',       # 👈 'p4' là preset cân bằng tốt nhất cho NVENC đời mới (hoặc dùng 'fast')
            '-rc', 'vbr',          # 👈 Bật chế độ Variable Bitrate cho NVENC
            '-cq', '23',           # Mức nén chất lượng (như -crf)
            '-c:a', 'aac',      
            '-b:a', '192k',     
            '-sn',              
            '-dn',              
            '-start_number', '0',
            '-hls_time', str(segment_time),
            '-hls_list_size', '0',
            '-f', 'hls',
            output_m3u8
        ]

        try:
            # Lần này chúng ta in lỗi ra để dễ debug nếu vẫn gặp sự cố
            subprocess.run(cmd, check=True, stderr=subprocess.PIPE, text=True)
            print(f"  ✅ Hoàn tất! Lưu tại: {episode_folder}/")
        except subprocess.CalledProcessError as e:
            # Sửa lại phần in lỗi để bạn thấy rõ lý do nếu nó hỏng
            print(f"  ❌ Lỗi khi xử lý {file_name}:")
            print(f"  Chi tiết lỗi: {e.stderr[-500:]}") # In 500 ký tự lỗi cuối cùng

    print("\n" + "="*30)
    print("✨ TẤT CẢ TẬP PHIM ĐÃ ĐƯỢC CHUYỂN ĐỔI XONG!")

if __name__ == "__main__":
    # Đảm bảo đường dẫn của bạn đúng
    thu_muc_phim_goc = r"E:\CODE\PBL\PBL5\FilmServer\[MiniMTBB] Steins;Gate S1 (BD 1080p)"
    thu_muc_output_hls = r"E:\CODE\PBL\PBL5\FilmServer\steins;gate_hls"
    
    thoi_gian_doan_cat = 10 

    convert_mkv_to_hls_batch(thu_muc_phim_goc, thu_muc_output_hls, thoi_gian_doan_cat)
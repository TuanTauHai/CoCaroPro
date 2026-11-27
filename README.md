# 🎮 Cờ Caro Pro (Gomoku Việt Nam)

Ứng dụng web trò chơi **Cờ Caro (Gomoku)** được xây dựng bằng HTML5, CSS3 (Tailwind CSS) và JavaScript thuần theo kiến trúc hướng đối tượng (OOP) tách mô-đun rõ ràng.

---

## 🛠️ Quá trình phát triển & Nâng cấp dự án

Dự án được xây dựng và hoàn thiện qua các giai đoạn:
1. **Xây dựng lõi trò chơi & Giao diện:** Tạo bàn cờ linh hoạt kích thước (`10x10`, `15x15`, `20x20`), hỗ trợ giao diện Sáng/Tối (Dark Mode), đồng hồ đếm ngược 30s/lượt, bảng tỉ số và hiệu ứng âm thanh tổng hợp bằng **Web Audio API**.
2. **Phát triển Trí tuệ nhân tạo (AI):** Xây dựng thuật toán chấm điểm thế cờ tấn công & phòng thủ với 3 cấp độ (**Dễ**, **Trung bình**, **Khó**) cùng tính năng **Gợi ý nước đi (Hint)** và **Đi lại (Undo)**.
3. **Bổ sung luật chơi:** Hỗ trợ chuyển đổi giữa luật **Gomoku Quốc tế** (đủ 5 quân liên tiếp là thắng) và **Caro Việt Nam** (chặn 2 đầu không tính thắng).
4. **Tích hợp chế độ 2 Tab Đồng bộ:** Sử dụng **BroadcastChannel API** giúp 2 tab trên cùng một trình duyệt tự động nhận diện, phân vai X/O và đồng bộ hóa mọi nước đi theo thời gian thực mà không cần máy chủ backend.
5. **Tái cấu trúc mã nguồn (Refactoring sang OOP):** Tách toàn bộ mã nguồn từ một tệp duy nhất thành các tệp HTML, CSS và 4 Class JavaScript độc lập để dễ bảo trì và mở rộng.

---

## 📂 Cấu trúc thư mục dự án

```text
CoCaroPro/
├── index.html              # Khung giao diện chính và liên kết tài nguyên
├── style.css               # Hiệu ứng hoạt ảnh quân cờ, ô gợi ý, ô chiến thắng
├── README.md               # Tài liệu mô tả và hướng dẫn sử dụng dự án
└── js/
    ├── SoundManager.js     # Class quản lý hiệu ứng âm thanh Web Audio API
    ├── CaroAI.js           # Class thuật toán chấm điểm thế cờ và tìm nước đi AI
    ├── TabSyncManager.js   # Class đồng bộ trạng thái 2 tab qua BroadcastChannel
    └── CaroGame.js         # Class điều phối chính (bàn cờ, luật chơi, sự kiện UI)
```

---

## ✨ Tính năng nổi bật

* **3 Chế độ chơi:**
  * **Chơi với Máy (PvE):** Đấu với AI thông minh qua 3 mức độ khó.
  * **2 Người trên 1 máy (PvP):** Luân phiên đánh trực tiếp trên cùng màn hình.
  * **2 Tab Trình Duyệt (Đồng bộ):** Mở 2 tab trình duyệt để tự ghép đôi và thi đấu thời gian thực.
* **Công cụ hỗ trợ:** Đi lại nước cờ (Undo), Gợi ý nước đi tối ưu (Hint), Đồng hồ giới hạn 30 giây/lượt.
* **Trải nghiệm người dùng:** Âm thanh sống động không cần tải file `.mp3` ngoài, tự động nhận diện giao diện Sáng/Tối.

---

## 🚀 Hướng dẫn chạy dự án

### Cách 1: Chạy trực tiếp trên trình duyệt (Nhanh nhất)
1. Mở thư mục `CoCaroPro` trên máy tính.
2. Nhấp đúp chuột vào tệp **`index.html`** để mở bằng trình duyệt (Chrome, Edge, Brave...).

### Cách 2: Chạy bằng Visual Studio
1. Mở **Visual Studio** $\rightarrow$ chọn **File** $\rightarrow$ **Open** $\rightarrow$ **Folder...** và trỏ tới thư mục `CoCaroPro`.
2. Mở khung **Solution Explorer** (`Ctrl + Alt + L`), bấm chuột phải vào **`index.html`** và chọn **View in Browser** (yêu cầu đã cài gói *ASP.NET and web development* / *IIS Express*).

### Hướng dẫn chơi chế độ 2 Tab Đồng bộ
1. Mở `index.html` ở **Tab 1** và chọn chế độ **2 Tab Trình Duyệt (Đồng bộ)**.
2. Mở thêm **Tab 2** trên cùng trình duyệt với đường dẫn của `index.html` và chọn cùng chế độ.
3. Hai tab sẽ tự động ghép đôi sau 1 giây (Tab mở trước cầm quân **X**, Tab mở sau cầm quân **O**).
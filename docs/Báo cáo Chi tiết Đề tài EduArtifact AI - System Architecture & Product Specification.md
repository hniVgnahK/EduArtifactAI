# **BÁO CÁO NGHIÊN CỨU VÀ TẠO ĐỀ XUẤT DỰ ÁN: EDUARTIFACT AI**

*Hệ thống Tự động Sinh Hoạt động Tương tác & Web Mini-Game từ Slide Bài giảng dựa trên Trí tuệ Nhân tạo*

## **1\. TỔNG QUAN ĐỀ TÀI (EXECUTIVE OVERVIEW)**

### ---

**1.1. Bối cảnh & Lý do Chọn Đề tài**

Trong kỷ nguyên chuyển đổi số giáo dục (đặc biệt theo định hướng Chương trình GDPT 2018 và Chiến lược Chuyển đổi số Đại học), việc chuyển từ *truyền thụ kiến thức thụ động* sang *tương tác và phát triển năng lực người học* là bắt buộc. Tuy nhiên, rào cản lớn nhất của các giảng viên/giáo viên hiện nay là **thời gian và chi phí chuẩn bị bài giảng tương tác**. Giáo viên phải mất hàng giờ đồng hồ trên các nền tảng riêng lẻ như Kahoot, Quizizz, Wordwall để tự thiết kế thủ công từng câu hỏi, tạo trò chơi ghép nối hay sơ đồ tư duy.  
**EduArtifact AI** ra đời như một giải pháp đột phá nhằm giải quyết triệt để vấn đề này. Hệ thống ứng dụng Generative AI và Mô hình Ngôn ngữ Lớn (LLM) để đóng vai trò trợ lý sư phạm tự động: tiếp nhận Slide bài giảng (PowerPoint, PDF), phân tích tri thức cốt lõi và tự động tạo ra các **Thành tố Tương tác (Interactive Artifacts / Web Mini-games)** có thể chiếu trực tiếp lên lớp để sinh viên/học sinh quét mã QR tham gia ngay lập tức.

### **1.2. Mục tiêu Dự án**

> * **Giảm 90% thời gian soạn bài tương tác:** Biến file slide 30–50 trang thành bộ trò chơi tương tác chỉ trong 10–15 giây.  
> * **Thúc đẩy tính gắn kết (Engagement):** Biến các môn lý thuyết/kỹ thuật khô khan (như Lập trình, Mạng máy tính, Triết học...) thành các thử thách thời gian thực sôi động.  
> * **Hỗ trợ đánh giá quá trình (Formative Assessment):** Cung cấp bảng thống kê Real-time cho giáo viên biết ngay lập tức mức độ hiểu bài của cả lớp sau mỗi hoạt động.

### **1.3. Bảng Tóm tắt Giá trị Cốt lõi (Value Proposition)**

| Tiêu chí | Phương pháp Truyền thống (Kahoot/Quizizz thủ công) | Giải pháp EduArtifact AI   |
| :---- | :---- | :---- |
| **Thời gian tạo bài** | 1 – 2 tiếng / bài giảng | **10 – 15 giây (Tự động hóa hoàn toàn)** |
| **Độ chính xác nội dung** | Phụ thuộc vào gõ tay thủ công | Bám sát 100% tài liệu do giáo viên tải lên |
| **Dạng hoạt động** | Trắc nghiệm đơn thuần | Đa dạng: Trắc nghiệm tốc độ, Kéo thả ghép nối, Ô chữ, Điền từ |
| **Khả năng tùy chỉnh** | Chỉnh từng câu riêng biệt | Human-in-the-loop: AI đề xuất, Giáo viên duyệt/sửa trong 5s |

## **2\. MÔ TẢ VAI TRÒ (ROLES) VÀ CÁC CHỨC NĂNG CỐT LÕI**

### ---

**2.1. Phân loại Vai trò Trong Hệ thống**

> * **Giảng viên / Giáo viên (Educator / Creator):** Người tải tài liệu, duyệt/chỉnh sửa nội dung trò chơi do AI tạo, phát hành phòng chơi (Game Room), trình chiếu mã QR và theo dõi báo cáo kết quả.  
> * **Sinh viên / Học sinh (Learner / Participant):** Người tham gia chơi không cần đăng ký tài khoản (Guest Access via QR/Code), tương tác thời gian thực trên thiết bị di động/laptop.  
> * **Quản trị viên (System Administrator):** Quản lý tài khoản, cấu hình API Key AI, giám sát hiệu năng hệ thống và cấu hình mẫu Template Widget.

### **2.2. Ma trận Chức năng theo Vai trò (Role-Feature Matrix)**

| Mô-đun Chức năng | Giảng viên | Học sinh | Admin   |
| :---- | :---: | :---: | ----- |
| Tải lên & Quản lý Bài giảng (PDF, PPTX) | **✔** | ✖ | ✔ |
| Trigger AI Trích xuất & Sinh Widget Game | **✔** | ✖ | ✖ |
| Biên tập & Duyệt nội dung (Human-in-the-loop) | **✔** | ✖ | ✖ |
| Mở Phòng Game & Tạo QR Code / PIN Code | **✔** | ✖ | ✖ |
| Quét QR / Nhập PIN để vào phòng chơi | ✖ | **✔** | ✖ |
| Tương tác chơi game Real-time (WebSockets) | (Màn hình chiếu) | **✔ (Thực hiện trả lời)** | ✖ |
| Xem Báo cáo Analytics & Xuất kết quả Excel | **✔** | (Xem thứ hạng cá nhân) | ✔ |

## **3\. PHÂN RÃ CÁC MÔ-ĐUN VÀ CHI TIẾT CHỨC NĂNG**

### ---

**3.1. Mô-đun 1: AI Extractor & JSON Widget Generator**

Đây là "trái tim" công nghệ của dự án. Áp dụng kiến trúc **JSON-Driven Widget Architecture** để đảm bảo AI tuyệt đối không bị lỗi cú pháp code.

> * **Trích xuất tài liệu:** Tiếp nhận file PDF/PPTX, chuyển đổi văn bản và các đoạn ghi chú thành văn bản sạch.  
> * **Phân tích ma trận tri thức:** Đánh giá nội dung bám sát các mức độ tư duy (Nhận biết, Thông hiểu, Vận dụng).  
> * **Sinh dữ liệu cấu trúc chuẩn (Structured JSON Output):** Ép mô hình Gemini 1.5 Flash API trả về đúng schema định dạng JSON cho 3 dạng game lõi.

#### **Ví dụ Cấu trúc JSON Schema AI sinh cho Trò chơi Kéo thả Ghép nối (Matching Game):**

{  
  "artifact\_type": "MATCHING\_PAIR",  
  "title": "Thử thách Ghép nối Thuật ngữ Mạng Máy Tình",  
  "time\_limit\_seconds": 60,  
  "pairs": \[  
    {  
      "id": 1,  
      "term": "Giao thức TCP",  
      "definition": "Giao thức hướng kết nối, đảm bảo truyền dữ liệu tin cậy và đúng thứ tự."  
    },  
    {  
      "id": 2,  
      "term": "Giao thức UDP",  
      "definition": "Giao thức không kết nối, tốc độ truyền tải nhanh nhưng không đảm bảo mất gói."  
    },  
    {  
      "id": 3,  
      "term": "Địa chỉ IP",  
      "definition": "Định danh duy nhất cho một thiết bị trên mạng máy tính."  
    }  
  \]  
}

### **3.2. Mô-đun 2: Human-in-the-Loop Editor Dashboard**

> * **Xem trước Widget (Live Preview):** Giáo viên vừa nhìn thấy bảng chỉnh sửa chữ, vừa thấy giao diện Game hoạt động trực quan.  
> * **Sửa đổi thần tốc:** Cho phép thay đổi câu từ, đáp án, gia giảm thời gian làm bài chỉ bằng vài cú nhấp chuột.  
> * **Thêm/Xóa câu hỏi:** Nút "AI Regenerate" cho phép sinh lại riêng 1 câu hỏi nếu giáo viên chưa ưng ý.

### **3.3. Mô-đun 3: Dynamic Game Engine & Real-time Playbook**

Xây dựng 3 Template Game lõi trên Frontend bằng React/Tailwind, kết hợp WebSockets cho trải nghiệm Real-time:

| Tên Template Game | Mô tả Trải nghiệm Tương tác | Ứng dụng Phù hợp   |
| :---- | :---- | :---- |
| **1\. Dynamic Speed Quiz** | Trắc nghiệm phản xạ có đồng hồ đếm ngược. Trả lời càng nhanh và đúng liên tục (Streak) điểm càng cao. | Khởi động đầu giờ, kiểm tra mức độ ghi nhớ khái niệm nhanh. |
| **2\. Drag & Drop Matching** | Giao diện kéo thả trực quan. Học sinh nối Thẻ Thuật ngữ với Thẻ Định nghĩa tương ứng. | Môn chuyên ngành PTIT, Từ vựng Tiếng Anh, Định lý Toán/Lý. |
| **3\. Interactive Crossword** | Bảng ô chữ thông minh. AI tự xếp chữ thành ma trận dọc/ngang dựa trên các từ khóa bài học. | Tổng kết chương bài học, củng cố thuật ngữ cốt lõi. |

### **3.4. Mô-đun 4: Real-time Analytics & Diagnostic Dashboard**

> * **Màn hình Vinh danh (Leaderboard):** Bảng xếp hạng cập nhật thời gian thực trên màn hình chiếu lớp học với hiệu ứng chúc mừng sinh động.  
> * **Phân tích Hổng kiến thức (Item Analysis):** Thống kê câu hỏi nào có tỷ lệ trả lời sai cao nhất (ví dụ: \*"65% sinh viên nhầm lẫn giữa TCP và UDP"\*), giúp giảng viên dừng lại giảng lại ngay lập tức.  
> * **Xuất dữ liệu:** Xuất bảng điểm danh và kết quả tương tác ra file Excel/CSV.

## **4\. KIẾN TRÚC CÔNG NGHỆ VÀ LỘ TRÌNH PHÁT TRIỂN 1 THÁNG**

### ---

**4.1. Công nghệ Sử dụng (Tech Stack Selection)**

| Tầng Kiến trúc | Công nghệ Lựa chọn | Lý do Đáp ứng Tiến độ 1 Tháng   |
| :---- | :---- | :---- |
| **Backend Framework** | **Java Spring Boot** | Thế mạnh chuyên môn sẵn có, xử lý RESTful API và quản lý file vững vàng. |
| **Real-time Protocol** | **Spring WebSocket / SignalR** | Đảm bảo kết nối đồng bộ 50–100 người chơi cùng lúc không giật lag. |
| **Frontend UI** | **React.js** \+ Tailwind CSS \+ Framer Motion | Thư viện UI có sẵn phong phú, xử lý animation game và QR code rất nhanh. |
| **AI Engine** | **Google Gemini 3.6 Flash API** | **Python FastAPI** | Tốc độ xử lý cực nhanh (1–2s), hỗ trợ đính kèm trực tiếp file PDF, hỗ trợ ép JSON Schema tốt. |
| **Database** | **PostgreSQL** | Lưu trữ bài giảng, cấu trúc JSON game và lịch sử điểm số. |

### **4.2. Kế hoạch Triển khai Chi tiết trong 4 Tuần (MVP Timeline)**

| Tuần | Hạng mục Công việc Mở rộng | Kết quả Đầu ra (Deliverables)   |
| :---: | :---- | :---- |
| **Tuần 1** | Xây dựng Backend Core, Database Schema, Tích hợp Gemini API với Prompt JSON Schema. | API Upload PDF & API Trả về JSON Game chuẩn định dạng thành công 100%. |
| **Tuần 2** | Dựng Frontend Editor Dashboard (Human-in-the-loop) & Template Game 1 (Speed Quiz). | Giáo viên có thể sửa câu hỏi và chạy thử Quiz trắc nghiệm hoàn chỉnh. |
| **Tuần 3** | Phát triển Template Game 2 (Drag & Drop) & Tích hợp WebSockets Real-time Room/QR Code. | Học sinh có thể dùng điện thoại quét mã QR nhập tên và chơi game live. |
| **Tuần 4** | Hoàn thiện Analytics Dashboard, tối ưu UI/UX, đóng gói Kịch bản Demo Thuyết trình. | Sản phẩm hoàn chỉnh chạy thử nghiệm mượt mà, sẵn sàng demo trực tiếp. |

## **5\. ĐỊNH HƯỚNG MỞ RỘNG TRONG TƯƠNG LAI (FUTURE SCALABILITY)**

> * ---

>   **Tích hợp chuẩn LTI (Learning Tools Interoperability):** Kết nối trực tiếp EduArtifact AI vào các hệ thống quản lý học tập phổ biến như Canvas, Moodle, Google Classroom để tự động đẩy điểm tương tác vào sổ điểm LMS.  
> * **AI Adaptive Game Difficulty (Tự điều chỉnh độ khó):** Dựa trên thời gian trả lời và lịch sử làm bài của lớp, AI tự động tăng độ khó câu hỏi ở các vòng sau nếu sinh viên trả lời quá dễ dàng.  
> * **Mở rộng Thư viện Widget (Rich Artifact Ecosystem):** Phát triển thêm các dạng hoạt động nâng cao như: Mô phỏng kịch bản tình huống (Scenario Decision Game), Đấu trường tranh luận AI (AI Debate Arena).  
> * **Mô hình Thương mại hóa EdTech SaaS:** Cung cấp gói miễn phí cho giáo viên cá nhân (Freemium) và gói B2B Enterprise cho các trường Đại học/Hệ thống Phổ thông tích hợp thương hiệu riêng (White-label).
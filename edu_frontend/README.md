# React + TypeScript + Vite

## EduArtifact AI

- Tạo Quiz, Matching và Crossword bằng Gemini từ PDF, PPTX hoặc Word `.docx` có văn bản. Tối đa 50 MB. Giới hạn 50 trang PDF, 50 slide PPTX hoặc 50 phần Word. Hãy chuyển `.doc`, `.ppt` cũ sang định dạng mới và chạy OCR trên PDF scan trước khi tải.
- Người tạo mở phòng bằng QR/PIN và có thể trình chiếu màn vinh danh sau khi kết thúc. Giao diện dùng Tailwind CSS và hiệu ứng CSS.
- Analytics hiển thị tỷ lệ đúng/sai trên số lượt đã trả lời, số lượt bỏ trống và phân bố lựa chọn khi có đủ dữ liệu.
- LMS/LTI, độ khó tự thích ứng và các loại trò chơi mới thuộc phạm vi phát triển trong tương lai.

### Cấu hình xác thực trên Preview

1. Dùng một URL Preview ổn định và thêm đúng origin vào `ALLOWED_ORIGINS` ở Spring Boot. Tạo Google Web Client cho môi trường này, thêm URL vào Authorized JavaScript origins và đặt `GOOGLE_CLIENT_ID` ở backend.
2. Xác minh tên miền gửi trong Resend. Tắt click tracking cho liên kết khôi phục. Đặt `AUTH_PUBLIC_URL` bằng origin Preview và cấu hình `RESEND_FROM`, `RESEND_API_KEY` ở backend.
3. Áp dụng migration V5 trước khi cập nhật Spring Boot. Kiểm thử với tài khoản Google và hộp thư thật trên Preview. Production dùng bộ cấu hình xác thực riêng.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

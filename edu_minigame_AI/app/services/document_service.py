import pymupdf  # Thay đổi từ import fitz sang pymupdf
from pptx import Presentation # python-pptx dùng để đọc file PPTX
from fastapi import UploadFile
import io
import logging

logger = logging.getLogger(__name__)

# Biến cấu hình giới hạn số trang đọc (như đã thống nhất)
MAX_PAGES = 20

async def extract_text_from_file(file: UploadFile) -> str:
    """
    Hàm chính để trích xuất văn bản từ file upload.
    """
    logger.info(f"Bat dau trich xuat van ban tu file: {file.filename}")
    
    # Đọc toàn bộ dữ liệu file vào bộ nhớ (RAM)
    content = await file.read()
    
    # Lấy phần mở rộng của file (vd: pdf, pptx) và chuyển thành chữ thường
    file_extension = file.filename.split('.')[-1].lower()
    
    extracted_text = ""

    if file_extension == "pdf":
        extracted_text = _extract_from_pdf(content)
    elif file_extension in ["pptx", "ppt"]:
        extracted_text = _extract_from_pptx(content)
    else:
        # Nếu không phải định dạng hỗ trợ, ném ra lỗi để API trả về cho Java
        logger.error(f"Dinh dang file khong duoc ho tro: {file_extension}")
        raise ValueError("Định dạng file không được hỗ trợ. Vui lòng tải lên file PDF hoặc PPTX.")
    
    logger.info(f"Trich xuat thanh cong {len(extracted_text)} ky tu tu file {file.filename}")
    return extracted_text

def _extract_from_pdf(content: bytes) -> str:
    """
    Hàm phụ trợ đọc văn bản từ file PDF.
    """
    text = ""
    # Cập nhật cú pháp gọi thư viện mới
    pdf_document = pymupdf.open(stream=content, filetype="pdf")
    
    num_pages = min(len(pdf_document), MAX_PAGES)
    logger.info(f"Doc PDF: {num_pages} trang (gioi han: {MAX_PAGES})")
    
    for page_num in range(num_pages):
        page = pdf_document.load_page(page_num)
        text += page.get_text() + "\n"
        
    return text

def _extract_from_pptx(content: bytes) -> str:
    """
    Hàm phụ trợ đọc văn bản từ file PowerPoint.
    """
    text = ""
    # Chuyển đổi bytes thành luồng BytesIO để python-pptx có thể đọc được
    prs = Presentation(io.BytesIO(content))
    
    # Lấy danh sách các slide và giới hạn số lượng (Tối đa 20 slide)
    num_slides = min(len(prs.slides), MAX_PAGES)
    logger.info(f"Doc PPTX: {num_slides} slides (gioi han: {MAX_PAGES})")
    
    for i in range(num_slides):
        slide = prs.slides[i]
        # Quét qua tất cả các hình khối (shapes) trên slide
        for shape in slide.shapes:
            # Nếu hình khối có chứa văn bản thì lấy chữ ra
            if hasattr(shape, "text"):
                text += shape.text + "\n"
                
    return text
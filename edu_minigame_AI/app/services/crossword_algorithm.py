"""
Crossword Grid Generator Algorithm.
Thuật toán xếp các từ vào lưới Crossword với intersections tối ưu.
"""
import logging
from typing import List, Tuple, Optional, Dict
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class WordPlacement:
    """Thông tin vị trí đặt một từ trong grid."""
    word: str
    clue: str
    direction: str  # "ACROSS" or "DOWN"
    start_row: int
    start_col: int
    number: int  # Số hiển thị trên grid


class CrosswordGrid:
    """Quản lý grid và placement của các từ."""
    
    def __init__(self, size: int) -> None:
        """
        Khởi tạo grid rỗng.
        
        Args:
            size: Kích thước grid (10, 12, hoặc 15)
        """
        self.size = size
        self.grid: List[List[Optional[str]]] = [[None for _ in range(size)] for _ in range(size)]
        self.placements: List[WordPlacement] = []
        self.used_positions: set = set()
    
    def can_place_word(self, word: str, row: int, col: int, direction: str) -> bool:
        """
        Kiểm tra xem có thể đặt từ tại vị trí này không.
        
        Args:
            word: Từ cần đặt
            row: Hàng bắt đầu
            col: Cột bắt đầu
            direction: "ACROSS" hoặc "DOWN"
        
        Returns:
            True nếu có thể đặt, False nếu không
        """
        if direction == "ACROSS":
            # Kiểm tra không vượt quá biên
            if col + len(word) > self.size:
                return False
            
            # Kiểm tra ô trước và sau từ phải trống (để tách biệt các từ)
            if col > 0 and self.grid[row][col - 1] is not None:
                return False
            if col + len(word) < self.size and self.grid[row][col + len(word)] is not None:
                return False
            
            # Kiểm tra từng ký tự
            for i, letter in enumerate(word):
                current_col = col + i
                current_cell = self.grid[row][current_col]
                
                # Nếu ô đã có chữ, phải khớp
                if current_cell is not None and current_cell != letter:
                    return False
                
                # Nếu ô trống, kiểm tra không có từ song song
                if current_cell is None:
                    # Kiểm tra ô trên và dưới không được có chữ (trừ intersection)
                    if row > 0 and self.grid[row - 1][current_col] is not None:
                        return False
                    if row < self.size - 1 and self.grid[row + 1][current_col] is not None:
                        return False
        
        else:  # DOWN
            # Kiểm tra không vượt quá biên
            if row + len(word) > self.size:
                return False
            
            # Kiểm tra ô trước và sau từ phải trống
            if row > 0 and self.grid[row - 1][col] is not None:
                return False
            if row + len(word) < self.size and self.grid[row + len(word)][col] is not None:
                return False
            
            # Kiểm tra từng ký tự
            for i, letter in enumerate(word):
                current_row = row + i
                current_cell = self.grid[current_row][col]
                
                if current_cell is not None and current_cell != letter:
                    return False
                
                if current_cell is None:
                    if col > 0 and self.grid[current_row][col - 1] is not None:
                        return False
                    if col < self.size - 1 and self.grid[current_row][col + 1] is not None:
                        return False
        
        return True
    
    def place_word(self, word: str, clue: str, row: int, col: int, direction: str, number: int) -> bool:
        """
        Đặt từ vào grid.
        
        Returns:
            True nếu đặt thành công, False nếu không
        """
        if not self.can_place_word(word, row, col, direction):
            return False
        
        # Đặt từng chữ cái vào grid
        if direction == "ACROSS":
            for i, letter in enumerate(word):
                self.grid[row][col + i] = letter
        else:  # DOWN
            for i, letter in enumerate(word):
                self.grid[row + i][col] = letter
        
        # Lưu placement
        placement = WordPlacement(
            word=word,
            clue=clue,
            direction=direction,
            start_row=row,
            start_col=col,
            number=number
        )
        self.placements.append(placement)
        logger.debug("Placed word '%s' at (%d,%d) %s", word, row, col, direction)
        return True
    
    def find_intersections(self, word: str) -> List[Tuple[int, int, str, int]]:
        """
        Tìm các vị trí có thể đặt từ mới bằng cách intersection với từ đã có.
        
        Returns:
            List of (row, col, direction, intersection_count)
        """
        candidates = []
        
        # Duyệt qua từng chữ cái trong từ mới
        for word_idx, letter in enumerate(word):
            # Tìm tất cả vị trí trong grid có chữ cái này
            for row in range(self.size):
                for col in range(self.size):
                    if self.grid[row][col] == letter:
                        # Thử đặt ACROSS (từ nằm ngang cắt từ dọc)
                        new_col = col - word_idx
                        if new_col >= 0 and self.can_place_word(word, row, new_col, "ACROSS"):
                            candidates.append((row, new_col, "ACROSS", 1))
                        
                        # Thử đặt DOWN (từ nằm dọc cắt từ ngang)
                        new_row = row - word_idx
                        if new_row >= 0 and self.can_place_word(word, new_row, col, "DOWN"):
                            candidates.append((new_row, col, "DOWN", 1))
        
        return candidates
    
    def to_cell_list(self) -> List[dict]:
        """Chuyển grid thành danh sách cells để serialize."""
        cells = []
        for row in range(self.size):
            for col in range(self.size):
                if self.grid[row][col] is not None:
                    # Tìm xem cell này có phải là start của từ nào không
                    is_start = any(
                        p.start_row == row and p.start_col == col
                        for p in self.placements
                    )
                    
                    # Tìm clue_id (dùng number của placement)
                    clue_id = None
                    for p in self.placements:
                        if p.direction == "ACROSS" and p.start_row == row and p.start_col <= col < p.start_col + len(p.word):
                            clue_id = p.number
                            break
                        elif p.direction == "DOWN" and p.start_col == col and p.start_row <= row < p.start_row + len(p.word):
                            clue_id = p.number
                            break
                    
                    cells.append({
                        "row": row,
                        "col": col,
                        "letter": self.grid[row][col],
                        "clue_id": clue_id,
                        "is_start": is_start
                    })
        return cells


def generate_crossword_grid(
    words_with_clues: List[Tuple[str, str]],
    grid_size: int
) -> Optional[CrosswordGrid]:
    """
    Generate crossword grid từ danh sách từ và gợi ý.
    
    Args:
        words_with_clues: List of (word, clue) tuples
        grid_size: Kích thước grid (10, 12, 15)
    
    Returns:
        CrosswordGrid object hoặc None nếu không tạo được
    """
    if not words_with_clues or len(words_with_clues) < 2:
        logger.error("Can it nhat 2 tu de tao crossword")
        return None
    
    # Sắp xếp từ theo độ dài giảm dần
    sorted_words = sorted(words_with_clues, key=lambda x: len(x[0]), reverse=True)
    
    # Khởi tạo grid
    grid = CrosswordGrid(grid_size)
    
    # Đặt từ đầu tiên vào giữa grid theo chiều ngang
    first_word, first_clue = sorted_words[0]
    start_row = grid_size // 2
    start_col = (grid_size - len(first_word)) // 2
    
    if not grid.place_word(first_word, first_clue, start_row, start_col, "ACROSS", 1):
        logger.error("Khong the dat tu dau tien")
        return None
    
    # Đặt các từ còn lại
    word_number = 2
    placed_count = 1
    
    for word, clue in sorted_words[1:]:
        # Thử tìm intersection với các từ đã đặt
        intersections = grid.find_intersections(word)
        
        placed = False
        if intersections:
            # Sắp xếp theo số intersection giảm dần
            intersections.sort(key=lambda x: x[3], reverse=True)
            
            for row, col, direction, _ in intersections:
                if grid.place_word(word, clue, row, col, direction, word_number):
                    placed = True
                    word_number += 1
                    placed_count += 1
                    break
        
        # Nếu không tìm được intersection, thử đặt độc lập
        if not placed:
            logger.warning("Khong tim duoc intersection cho tu '%s', thu dat doc lap", word)
            # Thử đặt ở các vị trí ngẫu nhiên
            for attempt_row in range(1, grid_size - len(word) - 1):
                for attempt_col in range(1, grid_size - len(word) - 1):
                    # Thử cả hai hướng
                    if grid.place_word(word, clue, attempt_row, attempt_col, "ACROSS", word_number):
                        placed = True
                        word_number += 1
                        placed_count += 1
                        break
                    if grid.place_word(word, clue, attempt_row, attempt_col, "DOWN", word_number):
                        placed = True
                        word_number += 1
                        placed_count += 1
                        break
                if placed:
                    break
        
        if not placed:
            logger.warning("Bo qua tu '%s' - khong tim duoc vi tri phu hop", word)
    
    logger.info("Crossword generation hoan thanh: %d/%d tu duoc dat", placed_count, len(sorted_words))
    
    # Cần ít nhất 50% từ được đặt thành công
    if placed_count < len(sorted_words) * 0.5:
        logger.error("Qua it tu duoc dat thanh cong")
        return None

    return grid

def generate_crossword_grid_strict(
    words_with_clues: List[Tuple[str, str]],
    grid_size: int
) -> CrosswordGrid:
    """
    Dung luoi va yeu cau moi clue-answer deu phai duoc dat thanh cong.

    Raises:
        ValueError: Neu danh sach khong the tao thanh mot luoi day du.
    """
    from copy import deepcopy
    if not words_with_clues or len(words_with_clues) < 2 or any(len(word) > grid_size for word, _ in words_with_clues):
        raise ValueError("Khong the dat tat ca dap an vao luoi")
    ordered = sorted(words_with_clues, key=lambda item: len(item[0]), reverse=True)
    nodes = 0

    def place_rest(grid: CrosswordGrid, pending: List[Tuple[str, str]]) -> Optional[CrosswordGrid]:
        nonlocal nodes
        if not pending:
            return grid
        if nodes >= 8000:
            return None
        for index, (word, clue) in enumerate(pending):
            candidates = grid.find_intersections(word)
            for row, col, direction, _ in candidates[:24]:
                nodes += 1
                if nodes >= 8000:
                    return None
                candidate = deepcopy(grid)
                if candidate.place_word(word, clue, row, col, direction, len(grid.placements) + 1):
                    result = place_rest(candidate, pending[:index] + pending[index + 1:])
                    if result is not None:
                        return result
        return None

    for index, (word, clue) in enumerate(ordered[:3]):
        grid = CrosswordGrid(grid_size)
        if grid.place_word(word, clue, grid_size // 2, (grid_size - len(word)) // 2, "ACROSS", 1):
            result = place_rest(grid, ordered[:index] + ordered[index + 1:])
            if result is not None:
                return result
    raise ValueError(f"Khong the dat tat ca dap an vao luoi {grid_size}x{grid_size}")

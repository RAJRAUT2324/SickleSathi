
from pathlib import Path
from pypdf import PdfReader

PDF_PATH = Path("knowledge/documents/sickle_cell_guidelines_2023.pdf")

def read_guideline():
    if not PDF_PATH.exists():
        print("Guideline PDF not found!")
        return

    reader = PdfReader(str(PDF_PATH))

    print("PDF loaded successfully!")
    print("Total pages:", len(reader.pages))

    for page_number, page in enumerate(reader.pages[:3], start=1):
        text = page.extract_text() or ""
        print(f"\n--- PAGE {page_number} ---")
        print(text[:1500])

if __name__ == "__main__":
    read_guideline()

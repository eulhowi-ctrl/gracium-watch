import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

/**
 * 시스템에 설치된 tesseract CLI로 이미지에서 텍스트를 뽑는다.
 * 배포 환경(Docker)에 tesseract-ocr + tesseract-ocr-kor 패키지가 설치돼 있어야 함
 * (drawing_search_review 프로젝트에서 이미 같은 방식으로 한글 OCR을 검증해 씀).
 */
export async function ocrImageToText(imagePath: string): Promise<string> {
  const { stdout } = await execFileAsync("tesseract", [imagePath, "stdout", "-l", "kor+eng"], {
    maxBuffer: 10 * 1024 * 1024,
  });
  return stdout;
}

import { extractText } from "unpdf";
import mammoth from "mammoth";
import { AIError } from "./providers/types.js";

/** Extracts plain text from an uploaded resume (PDF, DOCX, TXT or MD). */
export async function extractResumeText(filename: string, data: Buffer): Promise<string> {
  if (!Buffer.isBuffer(data) || data.length === 0) throw new AIError("The file is empty.", 400);
  const ext = filename.toLowerCase().split(".").pop() ?? "";

  let text: string;
  if (ext === "pdf") {
    try {
      const out = await extractText(new Uint8Array(data), { mergePages: true });
      text = out.text;
    } catch {
      throw new AIError("Couldn't read that PDF. If it's password-protected, remove the password and try again.", 400);
    }
  } else if (ext === "docx") {
    try {
      text = (await mammoth.extractRawText({ buffer: data })).value;
    } catch {
      throw new AIError("Couldn't read that Word file. Save it as .docx or PDF and try again.", 400);
    }
  } else if (ext === "txt" || ext === "md") {
    text = data.toString("utf8");
  } else {
    throw new AIError("Upload a PDF, DOCX, TXT or MD file.", 415);
  }

  text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 40) {
    throw new AIError("Found almost no text in that file. If it's a scanned image, export a text-based PDF instead.", 400);
  }
  return text.slice(0, 30_000);
}

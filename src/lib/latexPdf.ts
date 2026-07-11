const LATEX_COMPILE_URL =
  import.meta.env.VITE_LATEX_COMPILE_URL ??
  "https://latex.ytotech.com/builds/sync";

function stripLatexFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:latex|tex)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function extractCompileError(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "Failed to compile LaTeX to PDF.";

  try {
    const parsed = JSON.parse(trimmed) as {
      error?: string;
      message?: string;
      log?: string;
    };
    if (typeof parsed.error === "string" && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (typeof parsed.message === "string" && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed.log === "string" && parsed.log.trim()) {
      return parsed.log.trim().slice(0, 500);
    }
  } catch {
    // plain-text error log from the compiler
  }

  return trimmed.slice(0, 500);
}

/** Compiles LaTeX source to a PDF blob via LaTeX-On-HTTP. */
export async function compileLatexToPdf(source: string): Promise<Blob> {
  const content = stripLatexFence(source);
  if (!content) {
    throw new Error("LaTeX source is empty.");
  }

  const response = await fetch(LATEX_COMPILE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      compiler: "pdflatex",
      resources: [
        {
          main: true,
          content,
        },
      ],
    }),
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || !contentType.includes("application/pdf")) {
    const text = await response.text();
    throw new Error(extractCompileError(text));
  }

  return response.blob();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

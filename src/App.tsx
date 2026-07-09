import { useCallback, useEffect, useState } from "react";
import {
  askQuestion,
  deleteDocument,
  listDocuments,
  uploadDocument,
} from "./api";
import AskPanel from "./components/AskPanel";
import DocumentList from "./components/DocumentList";
import UploadZone from "./components/UploadZone";
import type { ConversationEntry, Document } from "./types";

export default function App() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null,
  );
  const [conversation, setConversation] = useState<ConversationEntry[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoadingDocuments(true);
    setDocumentsError(null);
    try {
      const response = await listDocuments();
      const docs = response.Documents ?? [];
      setDocuments(docs);
      setSelectedDocumentId((current) =>
        current && !docs.some((doc) => doc.id === current) ? null : current,
      );
    } catch (error) {
      setDocumentsError(
        error instanceof Error ? error.message : "Failed to load documents.",
      );
    } finally {
      setIsLoadingDocuments(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    void fetchDocuments();
  }, [fetchDocuments]);

  const handleDelete = async (document: Document) => {
    await deleteDocument({ id: document.id, s3_path: document.s3_path });
    if (selectedDocumentId === document.id) {
      setSelectedDocumentId(null);
    }
    await fetchDocuments();
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      await uploadDocument(file);
      await fetchDocuments();
    } finally {
      setIsUploading(false);
    }
  };

  const handleAsk = async (question: string) => {
    setIsAsking(true);
    setAskError(null);
    try {
      const response = await askQuestion({
        question,
        document_id: selectedDocumentId ?? undefined,
      });
      const selectedDoc = documents.find((doc) => doc.id === selectedDocumentId);
      setConversation((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          question: response.Question,
          answer: response.Answer,
          documentId: selectedDocumentId ?? undefined,
          documentFilename: selectedDoc?.filename,
        },
      ]);
    } catch (error) {
      setAskError(
        error instanceof Error ? error.message : "Failed to get an answer.",
      );
      throw error;
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-border bg-surface-raised">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Document RAG
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Upload PDFs and ask questions across your knowledge base.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid min-h-[calc(100vh-5.5rem)] gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="flex flex-col gap-6 rounded-2xl border border-border bg-surface-raised p-5 shadow-sm lg:max-h-[calc(100vh-8rem)] lg:overflow-hidden">
            <UploadZone onUpload={handleUpload} isUploading={isUploading} />
            <div className="h-px bg-border" />
            <DocumentList
              documents={documents}
              selectedDocumentId={selectedDocumentId}
              onSelect={setSelectedDocumentId}
              onDelete={handleDelete}
              isLoading={isLoadingDocuments}
              error={documentsError}
            />
          </aside>

          <div className="flex min-h-112 flex-col rounded-2xl border border-border bg-surface-raised p-5 shadow-sm lg:max-h-[calc(100vh-8rem)]">
            <AskPanel
              selectedDocumentId={selectedDocumentId}
              documents={documents}
              conversation={conversation}
              onAsk={handleAsk}
              isAsking={isAsking}
              error={askError}
              onClearError={() => setAskError(null)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

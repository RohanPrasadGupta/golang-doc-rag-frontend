import { useCallback, useEffect, useState } from "react";
import {
  askQuestion,
  deleteDocument,
  listDocuments,
  uploadDocumentAndWait,
} from "../api";
import AskPanel from "../components/AskPanel";
import DocumentList from "../components/DocumentList";
import UploadZone from "../components/UploadZone";
import PipelineBanner from "../components/PipelineBanner";
import WorkspaceShell from "../components/WorkspaceShell";
import { useSettingsRevision } from "../hooks/useSettingsRevision";
import type { ConversationEntry, Document } from "../types";

export default function DocumentRagPage() {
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
  const settingsRevision = useSettingsRevision();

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
        error instanceof Error ? error.message : "Could not load files.",
      );
    } finally {
      setIsLoadingDocuments(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    void fetchDocuments();
  }, [fetchDocuments, settingsRevision]);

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
      // POST returns 202; poll GET /documents until the id is searchable.
      const { document } = await uploadDocumentAndWait(file);
      const response = await listDocuments();
      const docs = response.Documents ?? [];
      setDocuments(docs);
      setSelectedDocumentId(document.id);
      setDocumentsError(null);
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
    <WorkspaceShell
      title="Ask documents"
      description="Add PDFs, then ask questions about one file or your whole collection."
      sidebarLabel="Files"
      mainLabel="Answers"
      sidebar={
        <>
          <PipelineBanner area="Ask documents" />
          <UploadZone
            onUpload={handleUpload}
            isUploading={isUploading}
            title="Add a PDF"
            hint="Drop a PDF here, or choose a file"
            buttonLabel="Add document"
            busyLabel="Adding…"
            successLabel="Ready. You can ask questions about this file."
          />
          <div className="h-px bg-border" />
          <DocumentList
            documents={documents}
            selectedDocumentId={selectedDocumentId}
            onSelect={setSelectedDocumentId}
            onDelete={handleDelete}
            isLoading={isLoadingDocuments}
            error={documentsError}
          />
        </>
      }
      main={
        <AskPanel
          selectedDocumentId={selectedDocumentId}
          documents={documents}
          conversation={conversation}
          onAsk={handleAsk}
          isAsking={isAsking}
          error={askError}
          onClearError={() => setAskError(null)}
        />
      }
    />
  );
}

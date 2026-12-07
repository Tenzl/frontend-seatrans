"use client";
import { useEffect, useState } from "react";
import { apiClient } from "@/shared/utils/apiClient";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import {
  inquiryFields,
  inquirySlug,
  type CustomerInquiry,
} from "./account.types";
interface DocumentRow {
  id: number;
  originalFileName: string;
  documentType: string;
}
export function InquiryDocuments({
  inquiry,
  onClose,
}: {
  inquiry: CustomerInquiry;
  onClose: () => void;
}) {
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const slug = inquirySlug(inquiry);
  useEffect(() => {
    const controller = new AbortController();
    void apiClient
      .get(`/inquiries/${encodeURIComponent(slug)}/${inquiry.id}/documents`, {
        signal: controller.signal,
        cache: "no-store",
      })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load documents.");
        const result = await response.json();
        if (!controller.signal.aborted) setDocuments(result.data ?? []);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load documents.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, inquiry.id]);
  const base = `/api/v1/inquiries/${encodeURIComponent(slug)}/${inquiry.id}`;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Inquiry {inquiry.code || `#${inquiry.id}`}</DialogTitle>
        <DialogDescription>
          {inquiry.status} ·{" "}
          {inquiry.serviceType?.displayName ||
            inquiry.serviceType?.name ||
            slug}
        </DialogDescription>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {inquiryFields.map(([key, label]) => {
            const value = inquiry[key];
            if (
              value == null ||
              value === "" ||
              (typeof value !== "string" && typeof value !== "number")
            )
              return null;
            return (
              <div key={key}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">
                  {String(value)}
                </dd>
              </div>
            );
          })}
        </dl>
        {inquiry.notes && (
          <p className="whitespace-pre-wrap text-sm">{inquiry.notes}</p>
        )}
        <h3 className="mt-4 font-semibold">Documents</h3>
        {loading ? (
          <p role="status">Loading documents…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : documents.length ? (
          <ul className="divide-y">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <span className="min-w-0 break-words text-sm">
                  {doc.originalFileName}
                </span>
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`${base}/documents/${doc.id}/content`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No documents available.
          </p>
        )}
        {slug === "shipping-agency" &&
          ["QUOTED", "COMPLETED"].includes(inquiry.status) && (
            <Button asChild variant="outline">
              <a
                href={`${base}/quote.pdf`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View quotation
              </a>
            </Button>
          )}
      </DialogContent>
    </Dialog>
  );
}

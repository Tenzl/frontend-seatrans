"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/modules/auth/context/AuthContext";
import { apiClient } from "@/shared/utils/apiClient";
import { Button } from "@/shared/components/ui/button";
import { InquiryDocuments } from "./InquiryDocuments";

import { type CustomerInquiry } from "./account.types";
export function InquiryHistory() {
  const { user } = useAuth();
  return <InquiryList key={user?.id} />;
}
function InquiryList() {
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    rows: CustomerInquiry[];
    total: number;
    error: string;
  } | null>(null);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<CustomerInquiry | null>(null);
  const requestKey = `${user?.id}:${page}:${retry}`;
  const busy = result?.key !== requestKey;
  const rows = busy ? [] : result.rows;
  const total = busy ? 0 : result.total;
  const error = busy ? "" : result.error;
  useEffect(() => {
    const controller = new AbortController();
    if (!user) return () => controller.abort();
    void apiClient
      .get(`/inquiries/user/${user.id}?page=${page}&size=20`, {
        signal: controller.signal,
        cache: "no-store",
      })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            response.status === 401
              ? "Your session expired. Please sign in again."
              : "Unable to load inquiries.",
          );
        const result = await response.json();
        const data = result.data ?? result;
        if (!Array.isArray(data.content))
          throw new Error("Invalid inquiry response");
        if (!controller.signal.aborted)
          setResult({
            key: requestKey,
            rows: data.content,
            total: data.totalElements ?? 0,
            error: "",
          });
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setResult({
            key: requestKey,
            rows: [],
            total: 0,
            error:
              reason instanceof Error
                ? reason.message
                : "Unable to load inquiries.",
          });
      });
    return () => controller.abort();
  }, [user, page, retry, requestKey]);
  return (
    <section aria-busy={busy}>
      <h2 className="text-xl font-semibold">My inquiries</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        View your requests, their status and available documents.
      </p>
      {busy ? (
        <p role="status" className="py-8">
          Loading inquiries…
        </p>
      ) : error ? (
        <div role="alert" className="py-8">
          <p>{error}</p>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry
          </Button>
        </div>
      ) : !rows.length ? (
        <p className="py-8 text-muted-foreground">You have no inquiries yet.</p>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b">
                <tr>
                  {["Reference", "Service", "Date", "Status", "Details"].map(
                    (label) => (
                      <th
                        key={label}
                        scope="col"
                        className="px-3 py-3 font-medium"
                      >
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b">
                    <td className="px-3 py-4 font-medium">
                      {row.code || `#${row.id}`}
                    </td>
                    <td className="px-3 py-4">
                      {row.serviceType?.displayName ||
                        row.serviceType?.name ||
                        row.serviceSlug ||
                        "Service"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      {new Date(row.submittedAt).toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-3 py-4">{row.status}</td>
                    <td className="px-3 py-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelected(row)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav
            className="mt-5 flex items-center justify-between gap-3"
            aria-label="Inquiry pages"
          >
            <Button
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span className="text-sm">Page {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 20 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </nav>
        </>
      )}
      {selected && (
        <InquiryDocuments
          key={`${user?.id}:${selected.id}`}
          inquiry={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}

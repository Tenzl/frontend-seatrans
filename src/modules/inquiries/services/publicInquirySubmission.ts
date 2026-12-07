import { apiClient } from "@/shared/utils/apiClient";
interface Permission {
  submissionToken: string;
  uploadUrl: string;
  expiresAt: string;
}
async function responseData(response: Response) {
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success === false)
    throw new Error(
      result?.message || "Unable to send your inquiry. Please retry.",
    );
  return result?.data ?? result;
}
export function createInquirySubmitter() {
  let permission: { signature: string; grant: Permission } | null = null;
  return async (
    inquiry: Record<string, unknown>,
    files: File[],
    options: {
      actorId: number | null;
      turnstileToken: string;
      signal?: AbortSignal;
      onVerified?: () => void;
    },
  ) => {
    const configured = process.env.NEXT_PUBLIC_INQUIRY_UPLOAD_ORIGIN;
    if (!configured)
      throw new Error(
        "Inquiry submission is temporarily unavailable. Please contact us directly.",
      );
    if (
      files.length > 10 ||
      files.some((file) => file.size > 5 * 1024 * 1024 || file.size === 0)
    )
      throw new Error("Attach up to 10 files, maximum 5 MB each.");
    const attachments = [];
    for (const file of files) {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await file.arrayBuffer(),
      );
      attachments.push({
        name: file.name,
        size: file.size,
        sha256: Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join(""),
      });
    }
    const signature = JSON.stringify({
      inquiry,
      attachments,
      actorId: options.actorId,
    });
    if (
      !permission ||
      permission.signature !== signature ||
      Date.parse(permission.grant.expiresAt) <= Date.now() + 5_000
    ) {
      let grant: Permission;
      try {
        const response = await apiClient.post(
          "/inquiries/submissions/prepare",
          { inquiry, attachments, turnstileToken: options.turnstileToken },
          { signal: options.signal },
        );
        if (response.status === 401)
          throw new Error(
            "Your session has expired. Please sign in again or reload this page before sending your inquiry.",
          );
        grant = (await responseData(response)) as Permission;
      } finally {
        // A rejected/uncertain prepare may already have consumed the one-use challenge.
        options.onVerified?.();
      }
      const url = new URL(grant.uploadUrl);
      const expected = new URL(configured);
      if (
        url.origin !== expected.origin ||
        url.pathname !== "/api/v1/inquiries/submissions/upload" ||
        url.search ||
        url.hash ||
        url.username ||
        url.password ||
        !/^https?:$/.test(url.protocol) ||
        (process.env.NODE_ENV === "production" && url.protocol !== "https:")
      )
        throw new Error("Invalid inquiry upload destination");
      if (
        typeof grant.submissionToken !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(grant.submissionToken) ||
        !Number.isFinite(Date.parse(grant.expiresAt))
      )
        throw new Error("Invalid inquiry submission response");
      permission = { signature, grant };
    }
    const data = new FormData();
    data.append("inquiry", JSON.stringify(inquiry));
    files.forEach((file) => data.append("files", file));
    const response = await fetch(permission.grant.uploadUrl, {
      method: "POST",
      body: data,
      credentials: "omit",
      headers: {
        "X-Inquiry-Submission-Token": permission.grant.submissionToken,
      },
      signal: options.signal,
    });
    const result = await responseData(response);
    permission = null;
    return result;
  };
}

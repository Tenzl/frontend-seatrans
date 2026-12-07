import { isPublicApiAllowed } from "@/shared/security/public-api-policy";
import { NextRequest, NextResponse } from "next/server";
import { getServerApiOrigin } from "@/shared/config/server-api.config";

export const dynamic = "force-dynamic";

async function proxyRequest(req: NextRequest, pathSegments: string[]) {
  if (!isPublicApiAllowed(req.method.toUpperCase(), pathSegments))
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 },
    );
  const search = new URL(req.url).search;
  const targetPath = pathSegments.join("/");

  const headers = new Headers(req.headers);
  headers.delete("host");
  headers.delete("connection");
  headers.set("x-forwarded-host", req.headers.get("host") || "");
  headers.set(
    "x-forwarded-proto",
    req.headers.get("x-forwarded-proto") || "https",
  );

  const method = req.method.toUpperCase();
  const hasBody = !["GET", "HEAD"].includes(method);
  let body: Uint8Array<ArrayBuffer> | undefined;
  try {
    body = hasBody ? await readBody(req) : undefined;
  } catch {
    return NextResponse.json(
      { success: false, message: "Request too large" },
      { status: 413 },
    );
  }

  try {
    const targetUrl = `${getServerApiOrigin()}/api/${targetPath}${search}`;
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: "manual",
    });

    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.delete("set-cookie");
    for (const cookie of upstream.headers.getSetCookie())
      responseHeaders.append("set-cookie", cookie);
    responseHeaders.set("Cache-Control", "private, no-store");
    // Node's fetch decodes compressed responses, so the upstream byte count no
    // longer matches the body streamed to the browser.
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");
    responseHeaders.delete("transfer-encoding");

    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "API temporarily unavailable" },
      { status: 502 },
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

export async function OPTIONS(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path } = await params;
  return proxyRequest(req, path || []);
}

async function readBody(req: NextRequest): Promise<Uint8Array<ArrayBuffer>> {
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > 256 * 1024) {
        await reader.cancel();
        throw new Error("Request too large");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

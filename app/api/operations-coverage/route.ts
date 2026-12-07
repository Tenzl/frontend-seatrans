import { getOperationsCoverage } from "@/modules/landing/services/coverage.server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    return Response.json({ data: await getOperationsCoverage(true) }, { headers });
  } catch {
    return Response.json(
      { message: "Coverage could not be refreshed." },
      { status: 503, headers },
    );
  }
}

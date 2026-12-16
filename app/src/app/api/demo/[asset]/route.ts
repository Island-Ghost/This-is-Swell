import { handlePaidRequest } from "@/lib/merchant";

export const maxDuration = 120;

export async function GET(request: Request, { params }: RouteContext<"/api/demo/[asset]">) {
  return handlePaidRequest(request, (await params).asset);
}

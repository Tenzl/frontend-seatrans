export interface CustomerInquiry {
  [key: string]: unknown;
  id: number;
  code?: string;
  serviceSlug?: string;
  serviceType?: { name?: string; displayName?: string };
  status: string;
  submittedAt: string;
  fullName?: string;
  notes?: string;
}
export function inquirySlug(row: CustomerInquiry): string {
  const raw = row.serviceSlug ?? row.serviceType?.name ?? "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(
      /^(?:chartering-broking|chartering-ship-broking|chartering-and-ship-broking)$/,
      "chartering",
    );
}

export const inquiryFields = [
  ["fullName", "Full name"],
  ["company", "Company"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["toName", "Shipowner / Principal"],
  ["mv", "Vessel"],
  ["grt", "GRT"],
  ["dwt", "DWT"],
  ["loa", "LOA"],
  ["eta", "ETA"],
  ["purposeOfCalling", "Purpose of calling"],
  ["portOfCall", "Port of call"],
  ["cargoType", "Cargo type"],
  ["cargoName", "Cargo name"],
  ["cargoQuantity", "Cargo quantity"],
  ["loadingPort", "Port of loading"],
  ["dischargingPort", "Port of discharge"],
  ["laycanFrom", "Laycan from"],
  ["laycanTo", "Laycan to"],
  ["deliveryTerm", "Delivery term"],
  ["container20", "20 ft containers"],
  ["container40", "40 ft containers"],
  ["shipmentFrom", "Shipment from"],
  ["shipmentTo", "Shipment to"],
  ["subject", "Subject"],
  ["message", "Message"],
  ["otherInfo", "Other information"],
] as const;

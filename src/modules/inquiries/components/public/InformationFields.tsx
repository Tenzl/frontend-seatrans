"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/modules/auth/context/AuthContext";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

export interface InquiryInformation {
  fullName: string;
  company: string;
  email: string;
  phone: string;
}
const empty: InquiryInformation = {
  fullName: "",
  company: "",
  email: "",
  phone: "",
};
export function useInquiryInformation() {
  const { user } = useAuth();
  const [information, setInformation] = useState<InquiryInformation>(empty);
  const dirty = useRef(new Set<keyof InquiryInformation>());
  const previousId = useRef<number | null>(null);
  useEffect(() => {
    const nextId = user?.id ?? null;
    const changedAccount =
      previousId.current !== null && previousId.current !== nextId;
    if (changedAccount) dirty.current.clear();
    setInformation(
      (current) =>
        Object.fromEntries(
          Object.keys(empty).map((raw) => {
            const key = raw as keyof InquiryInformation;
            return [
              key,
              changedAccount || !dirty.current.has(key)
                ? (user?.[key] ?? "")
                : current[key],
            ];
          }),
        ) as unknown as InquiryInformation,
    );
    previousId.current = nextId;
  }, [user]);
  const changeInformation = (
    field: keyof InquiryInformation,
    value: string,
  ) => {
    dirty.current.add(field);
    setInformation((current) => ({ ...current, [field]: value }));
  };
  return { information, changeInformation };
}
export function validateInformation(value: InquiryInformation): string | null {
  for (const [field, max] of [
    ["fullName", 100],
    ["company", 255],
    ["email", 100],
    ["phone", 20],
  ] as const)
    if (!value[field].trim() || value[field].trim().length > max)
      return `Please enter ${field === "fullName" ? "your full name" : field} (maximum ${max} characters).`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()))
    return "Please enter a valid email address.";
  if (
    !/^[\d+\-\s()]+$/.test(value.phone.trim()) ||
    value.phone.replace(/\D/g, "").length < 7
  )
    return "Please enter a valid phone number.";
  return null;
}
export function InformationFields({
  value,
  onChange,
  prefix,
  disabled,
}: {
  value: InquiryInformation;
  onChange: (field: keyof InquiryInformation, value: string) => void;
  prefix: string;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="mb-8 border-b pb-7">
      <legend className="mb-2 text-lg font-semibold">Information</legend>
      <p className="mb-5 text-sm text-muted-foreground">
        Your contact details for this inquiry. Fields marked * are required.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {(
          [
            ["fullName", "Full name", "text", "name", 100],
            ["company", "Company", "text", "organization", 255],
            ["email", "Email", "email", "email", 100],
            ["phone", "Phone", "tel", "tel", 20],
          ] as const
        ).map(([field, label, type, autoComplete, max]) => (
          <div key={field} className="space-y-2">
            <Label htmlFor={`${prefix}-${field}`}>
              {label} <span aria-hidden="true">*</span>
            </Label>
            <Input
              id={`${prefix}-${field}`}
              name={field}
              type={type}
              autoComplete={autoComplete}
              maxLength={max}
              required
              value={value[field]}
              onChange={(event) => onChange(field, event.target.value)}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/modules/auth/context/AuthContext";
import { authService } from "@/modules/auth/services/authService";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";

export function ProfileForm() {
  const { user } = useAuth();
  return <ProfileEditor key={user?.id} />;
}
function ProfileEditor() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState(() => ({
    fullName: user?.fullName ?? "",
    company: user?.company ?? "",
    phone: user?.phone ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const result = await authService.updateProfile(form);
      if (!result.success)
        throw new Error(result.message || "Unable to save profile");
      await refreshUser();
      setMessage("Your profile has been saved.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to save profile",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-6" aria-busy={busy}>
      <h2 className="text-xl font-semibold">Contact information</h2>
      <p className="text-sm text-muted-foreground">
        This information will be filled in when you send an inquiry.
      </p>
      <fieldset disabled={busy} className="grid gap-5 sm:grid-cols-2">
        {(
          [
            ["fullName", "Full name", 100],
            ["company", "Company", 255],
            ["phone", "Phone", 20],
          ] as const
        ).map(([key, label, max]) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={`profile-${key}`}>{label}</Label>
            <Input
              id={`profile-${key}`}
              name={key}
              maxLength={max}
              required={key === "fullName"}
              type={key === "phone" ? "tel" : "text"}
              autoComplete={
                key === "fullName"
                  ? "name"
                  : key === "company"
                    ? "organization"
                    : "tel"
              }
              value={form[key]}
              onChange={(e) =>
                setForm((current) => ({ ...current, [key]: e.target.value }))
              }
            />
          </div>
        ))}
        <div className="space-y-2">
          <Label htmlFor="profile-email">Email</Label>
          <Input
            id="profile-email"
            type="email"
            value={user?.email ?? ""}
            readOnly
          />
          <p className="text-xs text-muted-foreground">
            Your account email is used for signing in.
          </p>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

import { redirect } from "next/navigation";
// OAuth establishes the HttpOnly session at the backend; URL tokens are never accepted.
export default function AuthCallbackPage() {
  redirect("/account/profile");
}

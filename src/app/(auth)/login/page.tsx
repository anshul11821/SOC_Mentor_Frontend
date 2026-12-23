import { redirect } from "next/navigation";

/** The old address of the sign-in page. Links to it still work. */
export default function LoginPage() {
  redirect("/signin");
}

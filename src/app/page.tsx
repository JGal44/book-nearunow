import { redirect } from "next/navigation";

// Root page redirects to the main NearUNow site.
// All booking pages live at /[slug].
export default function Home() {
  redirect("https://nearunow.ie");
}

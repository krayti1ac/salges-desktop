import { redirect } from "next/navigation";

export default function DesktopRootPage() {
  redirect("/admin/login");
}


// Logged-in shell. The family GlobalHeader + GlobalFooter come from the root
// layout — this wrapper adds the left Sidebar nav (desktop fixed rail / mobile
// drawer) plus the email-verify banner.

import { redirect } from "next/navigation";
import { destroySession } from "@/lib/auth";
import { EmailVerifyBanner } from "@/components/EmailVerifyBanner";
import { Sidebar } from "@/components/Sidebar";
import { isAdmin } from "@/lib/founder";
import { requireTeachUser } from "@/lib/teach/guest";

async function logoutAction() {
  "use server";
  await destroySession();
  redirect("/");
}

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The same as requireUser(), except on a Vercel preview, where the teacher may be tried as a guest. Every page still asks for itself.
  const user = await requireTeachUser();
  const admin = isAdmin(user.email);

  return (
    <div className="flex flex-1 flex-col bg-almi-bg">
      {!user.emailVerified && <EmailVerifyBanner email={user.email} />}
      <Sidebar email={user.email} isAdmin={admin} logout={logoutAction} />
      <main className="flex-1 px-4 py-8 sm:px-6 md:ml-60 md:px-8">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>
    </div>
  );
}

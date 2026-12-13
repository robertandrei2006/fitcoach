import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, HOME_BY_ROLE } from "@/lib/auth";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);

  return (
    <AuthShell>
      <p className="kicker mb-1">Welcome back</p>
      <h1 className="mb-5 text-[32px] leading-tight tracking-[-0.5px]">Log in</h1>
      <LoginForm />
      <p className="mt-5 text-center text-sm text-muted">
        No account? <Link href="/register" className="link">Register</Link>
      </p>
      <div className="mt-6 rounded-[20px] bg-surface-sunk p-4 text-[13px] leading-relaxed text-text-body">
        <p className="font-bold text-text">Test accounts (password <code className="font-semibold">Password123!</code>)</p>
        <p className="break-words">admin@example.com · trainer01@example.com · client01@example.com</p>
      </div>
    </AuthShell>
  );
}

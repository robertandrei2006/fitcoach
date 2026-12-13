import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, HOME_BY_ROLE } from "@/lib/auth";
import { query } from "@/lib/db";
import AuthShell from "@/components/auth/AuthShell";
import RegisterForm from "@/components/auth/RegisterForm";

export const metadata = { title: "Register" };

export default async function RegisterPage() {
  const user = await getUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);
  const cities = await query("SELECT id, name, county FROM cities ORDER BY name");

  return (
    <AuthShell wide>
      <p className="kicker mb-1">Get started</p>
      <h1 className="mb-5 text-[32px] leading-tight tracking-[-0.5px]">Create your account</h1>
      <RegisterForm cities={cities} />
      <p className="mt-5 text-center text-sm text-muted">
        Already registered? <Link href="/login" className="link">Log in</Link>
      </p>
    </AuthShell>
  );
}

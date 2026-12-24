import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn } from "@/components/sign-in";
import { getT } from "@/lib/lang";
import { getPerson, providers } from "@/server/auth";
import { canMail } from "@/server/mail";
export async function generateMetadata(): Promise<Metadata> { return { title: (await getT()).t("signIn") }; }
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams, next = q.next && /^\/(leave|me|admin)$/.test(q.next) ? q.next : "/me"; if (await getPerson()) redirect(next);
  return <SignIn next={next} failed={!!q.error} email={canMail()} providers={providers()} />;
}

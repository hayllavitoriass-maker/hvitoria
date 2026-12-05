import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const sp = await searchParams;
  return <LoginForm next={sp.next} erro={sp.erro} />;
}

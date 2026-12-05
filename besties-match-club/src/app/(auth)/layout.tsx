import { Providers } from "@/components/providers";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <main className="pt-safe relative mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">{children}</main>
    </Providers>
  );
}

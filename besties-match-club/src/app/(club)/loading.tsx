import { LoadingLine } from "@/components/loading-line";
export default function Loading() {
  return (
    <div className="grid min-h-[60dvh] place-items-center" aria-busy="true">
      <LoadingLine />
    </div>
  );
}

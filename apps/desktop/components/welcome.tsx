import { PromptInput } from "@/components/prompt-input";
import { cn } from "cn";

export function Welcome() {
  return (
    <div className="w-full h-full px-4 pt-4">
      <div className="relative max-w-3xl mx-auto w-full h-full flex flex-col items-center">
        <div className="w-full h-full grid grid-cols-1 grow items-center gap-3 md:grid-cols-2 lg:h-[clamp(480px,68vh,610px)] lg:grid-cols-3">
          <div className="flex min-h-0 flex-col gap-3">
            <BentoShowcaseCard
              className="w-60 h-40"
              image={
                "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1600&q=88"
              }
            />
            <BentoShowcaseCard
              className="w-60 h-60"
              image={
                "https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=1600&q=88"
              }
            />
          </div>

          <div className="flex min-h-0 flex-col">
            <BentoShowcaseCard
              className="w-60 h-104"
              image={
                "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1800&q=90"
              }
            />
          </div>

          <div className="flex min-h-0 flex-col gap-3 md:col-span-2 md:grid md:grid-cols-2 lg:col-span-1 lg:flex lg:flex-col">
            <BentoShowcaseCard
              className="w-60 h-60"
              image={
                "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=88"
              }
            />
            <BentoShowcaseCard
              className="w-60 h-40"
              image={
                "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=88"
              }
            />
          </div>
        </div>
        <PromptInput />
      </div>
    </div>
  );
}

interface BentoShowcaseCardProps {
  className?: HTMLDivElement["className"];
  image: string;
}
function BentoShowcaseCard({ className, image }: BentoShowcaseCardProps) {
  return (
    <div
      className={cn(
        "group relative flex w-full h-full bg-surface-canvas flex-col justify-end overflow-hidden rounded-2xl border border-accent text-left transition-all duration-300 ease-in",
        className,
      )}
    >
      <img
        src={image}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover brightness-[0.8] contrast-[1.06] transition-transform duration-700 ease-in-out group-hover:scale-[1.05] group-hover:brightness-[0.94]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-zinc-950/30 via-zinc-950/10 to-zinc-950/90"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset transition-colors duration-300 hover:ring-genisys-500/60 ring-white/10 group-hover:ring-genisys-500/40"
      />
    </div>
  );
}

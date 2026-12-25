import { PromptInput } from "@/components/prompt-input";

export function Welcome() {
  return (
    <div className="w-full h-full px-4 pt-4">
      <div className="relative max-w-3xl mx-auto w-full h-full flex flex-col items-center">
        <div className="w-full h-full flex flex-col flex-1 items-center justify-center">
          <h1 className="font-semibold tracking-tighter text-ink sm:text-5xl">
            {"What are we discovering today?"}
          </h1>
        </div>

        <PromptInput />
      </div>
    </div>
  );
}

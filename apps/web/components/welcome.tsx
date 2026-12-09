import { PromptInput } from "@/components/prompt-input";

export function Welcome() {
  return (
    <div className="w-full h-screen flex flex-col items-center justify-center">
      <div className="relative max-w-3xl w-full">
        <div className="absolute -top-20 w-full">
          <h1 className="text-center">Welcome, Sam</h1>
          <p className="text-lg text-center text-secondary-foreground">
            What experiment we are doing today?
          </p>
        </div>
        <PromptInput />
      </div>
    </div>
  );
}

import { PromptInput } from "./prompt-input";

export function Welcome() {
  return (
    <div className="w-full h-screen flex flex-col items-center justify-center">
      <div className="max-w-3xl w-full">
        <h1 className="text-center">Welcome, Sam</h1>
        <p className="text-lg text-center text-secondary-foreground">
          What experiment we are doing today?
        </p>
        <PromptInput />
      </div>
    </div>
  );
}

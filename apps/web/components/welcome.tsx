import { PromptInput } from "@/components/prompt-input";

export function Welcome() {
  return (
    <div className="w-full h-full ">
      <div className="relative max-w-3xl mx-auto w-full h-full flex flex-col items-center justify-between">
        {/*<div className="absolute -top-20 w-full">
          <h1 className="text-center">Welcome, Sam</h1>
          <p className="text-lg text-center text-secondary-foreground">
            What experiment we are doing today?
          </p>
          </div>*/}

        <div></div>
        <PromptInput />
      </div>
    </div>
  );
}

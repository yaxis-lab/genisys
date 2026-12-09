import { useState } from "react";

export default function App() {
  const [input, setInput] = useState("");

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-neutral-800 px-5 py-3">
        <span className="size-2 rounded-full bg-emerald-400" />
        <h1 className="text-sm font-medium tracking-tight">default_layer</h1>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-2 px-5 text-center">
        <p className="text-sm text-neutral-400">No messages yet.</p>
        <p className="text-xs text-neutral-600">Ask the agent something to get started.</p>
      </main>

      <footer className="border-t border-neutral-800 p-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setInput("");
          }}
          className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-xl border border-neutral-800 bg-neutral-900 p-2 focus-within:border-neutral-600"
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Message the agent"
            rows={1}
            className="max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-neutral-600"
          />
          <button
            type="submit"
            disabled={input.trim().length === 0}
            className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-900 transition-opacity disabled:opacity-30"
          >
            Send
          </button>
        </form>
      </footer>
    </div>
  );
}

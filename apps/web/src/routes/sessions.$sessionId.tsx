import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sessions/$sessionId")({
  component: SessionPage,
});

function SessionPage() {
  return <div className="w-full h-full p-8">Hello "/sessions/$sessionId"!</div>;
}

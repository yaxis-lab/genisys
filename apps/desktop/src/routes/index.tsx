import { Welcome } from "@/components/welcome";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <div className="h-full">
      <Welcome />
    </div>
  );
}

import { TooltipProvider } from "@/components/ui/tooltip";
import { Welcome } from "@/components/welcome";

export default function App() {
  return (
    <TooltipProvider>
      <div className="p-8">
        <Welcome />
      </div>
    </TooltipProvider>
  );
}

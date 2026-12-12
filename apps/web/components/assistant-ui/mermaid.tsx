import { useEffect, useState } from "react";
import { cn } from "cn";

let renderCount = 0;

export function MermaidChart({
  chart,
  className,
}: {
  chart: string;
  className?: string;
}) {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [dark, setDark] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => setDark(event.matches);

    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const { default: mermaid } = await import("mermaid");

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: dark ? "dark" : "default",
          fontFamily: "inherit",
        });

        renderCount += 1;
        const { svg: rendered } = await mermaid.render(
          `mermaid-${Date.now()}-${renderCount}`,
          chart,
        );

        if (active) {
          setSvg(rendered);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [chart, dark]);

  if (failed) {
    return (
      <pre className="bg-muted my-3 overflow-x-auto rounded-md p-3 text-xs">
        <code>{chart}</code>
      </pre>
    );
  }

  if (!svg) {
    return (
      <div className="text-muted-foreground my-3 flex h-24 items-center justify-center rounded-md border border-dashed text-xs">
        Rendering diagram…
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label="Mermaid diagram"
      className={cn(
        "aui-md-mermaid my-4 flex justify-center overflow-x-auto rounded-lg border p-4 [&_svg]:h-auto [&_svg]:max-w-full",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

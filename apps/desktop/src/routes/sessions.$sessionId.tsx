import { useEffect, useMemo, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { PromptInput } from "@/components/prompt-input";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import { Spinner } from "@/components/ui/spinner";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import {
  useInfiniteConversation,
  useSession,
  useSessionStream,
} from "@/hooks/use-session";
import { clearSession } from "@/lib/session-stream";
import type { ApiError } from "@/lib/api";
import type { Content, ConversationMessage } from "@/types";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { toolPreview } from "@/lib/tools/tool-preview";
import { getToolIcon } from "@/lib/tools";

export const Route = createFileRoute("/sessions/$sessionId")({
  component: SessionPage,
});

function SessionPage() {
  const { sessionId } = Route.useParams();
  const navigate = useNavigate();
  const { session, error: sessionError } = useSession({ sessionId });
  const { messages, hasMore, loadMore, isLoading, isValidating, refresh } =
    useInfiniteConversation({
      sessionId,
    });
  const {
    items: liveItems,
    status,
    error,
    startedAt,
  } = useSessionStream(sessionId);
  const wasStreaming = useRef(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const fetchingOlder = useRef(false);

  const pending = isLoading || isValidating;

  useEffect(() => {
    const code = (sessionError as ApiError | null)?.status;

    if ((code === 400 || code === 404) && startedAt === null) {
      void navigate({ to: "/", replace: true });
    }
  }, [sessionError, startedAt, navigate]);

  useEffect(() => {
    if (!pending) fetchingOlder.current = false;
  }, [pending]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !hasMore || pending) return;
    if (viewport.scrollHeight <= viewport.clientHeight + 8) loadMore();
  }, [hasMore, pending, loadMore, messages.length]);

  function onViewportScroll(event: React.UIEvent<HTMLDivElement>) {
    if (!hasMore || pending || fetchingOlder.current) return;
    if (event.currentTarget.scrollTop > 64) return;

    fetchingOlder.current = true;
    loadMore();
  }

  useEffect(() => {
    if (wasStreaming.current && status !== "streaming") {
      void (async () => {
        await refresh();
        clearSession(sessionId);
      })();
    }

    wasStreaming.current = status === "streaming";
  }, [status, refresh, sessionId]);

  const items = useMemo(() => {
    const history = [...messages]
      .filter((message) => startedAt === null || message.createdAt < startedAt)
      .reverse();

    return [...history, ...liveItems];
  }, [messages, liveItems, startedAt]);

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background text-foreground">
      <header className="relative z-10 flex h-12 shrink-0 items-center gap-2 bg-[linear-gradient(to_bottom,var(--surface-canvas)_0%,color-mix(in_oklch,var(--surface-canvas)_45%,transparent)_55%,transparent_100%)] px-3">
        <SidebarTrigger className="text-muted-foreground cursor-pointer" />
        <span className="h-4 w-px shrink-0 bg-foreground/10" />
        <span className="max-w-xs truncate text-[13px] font-semibold tracking-tight text-foreground/90 text-ellipsis">
          {session?.name}
        </span>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller>
            <MessageScrollerViewport
              ref={viewportRef}
              onScroll={onViewportScroll}
            >
              <MessageScrollerContent className="mx-auto w-full max-w-3xl p-6 gap-6">
                {isLoading && items.length > 0 ? (
                  <div className="flex justify-center py-2">
                    <Spinner className="text-muted-foreground size-4" />
                  </div>
                ) : null}

                {items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No reply in this session yet. Send a prompt to start one.
                  </p>
                ) : (
                  items.map((item, index) => (
                    <MessageScrollerItem
                      key={item.id}
                      messageId={item.id}
                      className={cn(item.role === "tool" && "tool-trace")}
                    >
                      <ItemView
                        item={item}
                        streaming={
                          status === "streaming" && index === items.length - 1
                        }
                      />
                    </MessageScrollerItem>
                  ))
                )}

                {status === "error" && error ? (
                  <p className="text-sm text-destructive">{error}</p>
                ) : null}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        <PromptInput />
      </div>
    </div>
  );
}

function ItemView({
  item,
  streaming,
}: {
  item: ConversationMessage;
  streaming: boolean;
}) {
  if (item.role === "tool") {
    return <ToolTrace item={item} />;
  }

  const text = messageText(item.content);

  if (item.role === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end">
            <BubbleContent className="whitespace-pre-wrap! rounded-2xl! text-sm! bg-surface-muted! text-foreground!">
              {text}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  return (
    <Message>
      <MessageContent>
        <Bubble variant="ghost" className="w-full">
          <BubbleContent className="w-full max-w-full px-0 py-0">
            {text ? (
              <MarkdownText text={text} streaming={streaming} />
            ) : streaming ? (
              <span className="text-muted-foreground">Thinking...</span>
            ) : item.content.error ? (
              <p className="text-destructive text-sm">{item.content.error}</p>
            ) : null}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

function ToolTrace({ item }: { item: ConversationMessage }) {
  const args = useMemo(
    () => formatToolArgs(item.toolArgs ?? ""),
    [item.toolArgs],
  );
  const status = item.toolStatus ?? "done";
  const preview = toolPreview(item.toolName ?? "", args, status);
  const result = toolResultText(item.toolName, item.content);
  const Icon = getToolIcon(item.toolIcon);

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine
            status={
              status === "running"
                ? "running"
                : status === "error"
                  ? "error"
                  : undefined
            }
          >
            <TraceIcon>
              <Icon />
            </TraceIcon>
            <TraceTitle>{item.toolName ?? "tool"}</TraceTitle>
            <TraceDescription className="min-w-0 shrink truncate font-mono text-xs">
              {preview}
            </TraceDescription>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2 py-1">
          {result ? <OutputBlock label="Result" value={result} /> : null}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

function OutputBlock({ label, value }: { label: string; value: unknown }) {
  const ref = useRef<HTMLPreElement>(null);

  return (
    <div className="min-w-0">
      <p className="text-muted-foreground/70 mb-1 text-[11px] font-medium tracking-wide uppercase">
        {label}
      </p>
      <pre
        ref={ref}
        className={cn(
          "bg-muted/50 rounded-md px-4 py-3 scroll-py-3 font-mono text-xs wrap-break-word whitespace-pre-wrap",
          "max-h-80 overflow-y-auto",
        )}
      >
        {asText(value)}
      </pre>
    </div>
  );
}

function messageText(content: Content) {
  if (typeof content.data !== "string") {
    return asText(content.data);
  }

  let text = content.data;

  for (let pass = 0; pass < 3; pass += 1) {
    const next = parseWrapper(text);

    if (next === null) {
      break;
    }

    text = next;
  }

  return text;
}

function parseWrapper(text: string) {
  const trimmed = text.trim();

  if (!trimmed.startsWith("{")) {
    return null;
  }

  try {
    const parsed = JSON.parse(trimmed) as { success?: unknown; data?: unknown };

    if (
      parsed === null ||
      typeof parsed !== "object" ||
      !("success" in parsed) ||
      !("data" in parsed)
    ) {
      return null;
    }

    return typeof parsed.data === "string" ? parsed.data : asText(parsed.data);
  } catch {
    return null;
  }
}

function toolResultText(name: string | null, content: Content) {
  if (content.error) {
    return content.error;
  }

  const payload = unwrap(content.data);

  if (typeof payload === "string") {
    return payload;
  }

  if (!payload || typeof payload !== "object") {
    return asText(payload);
  }

  const data = payload as Record<string, unknown>;

  switch (name) {
    case "read_file":
      if (typeof data.content === "string") {
        return data.clipped_line
          ? `${data.content}\n[line clipped]`
          : data.content;
      }
      break;
    case "write_file":
      if (typeof data.path === "string") {
        return data.created
          ? `${data.path} (created)`
          : data.changed === false
            ? `${data.path} (unchanged)`
            : `${data.path} (updated)`;
      }
      break;
    case "patch_file":
      if (typeof data.path === "string") {
        const count =
          typeof data.replacements === "number" ? data.replacements : 1;

        return `${data.path} (${count} replacement${count === 1 ? "" : "s"})`;
      }
      break;
    case "search_files": {
      if (Array.isArray(data.matches)) {
        return data.matches
          .map((match) => {
            const item = match as {
              path?: string;
              line?: number;
              text?: string;
            };

            return `${item.path ?? ""}:${item.line ?? 0}: ${item.text ?? ""}`;
          })
          .join("\n");
      }

      if (Array.isArray(data.files)) {
        return data.files.join("\n");
      }
      break;
    }
  }

  return asText(payload);
}

function unwrap(value: unknown) {
  if (
    value !== null &&
    typeof value === "object" &&
    "success" in value &&
    "data" in value
  ) {
    const wrapper = value as {
      success?: boolean;
      data?: unknown;
      error?: string | null;
    };

    return wrapper.error ?? wrapper.data ?? null;
  }

  return value;
}

function asText(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (value === null || value === undefined) {
    return "";
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function formatToolArgs(args: string) {
  try {
    return JSON.stringify(JSON.parse(args), null, 2);
  } catch {
    return args;
  }
}

import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, SquareIcon, WrenchIcon } from "lucide-react";
import { cn } from "cn";
import { PromptInput } from "@/components/prompt-input";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Message, MessageContent } from "@/components/ui/message";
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
  useSessionStream,
  type ConversationMessage,
  type ToolMessage,
} from "@/hooks/use-session";
import { clearSession, type ChatItem } from "@/lib/session-stream";

export const Route = createFileRoute("/sessions/$sessionId")({
  component: SessionPage,
});

function SessionPage() {
  const { sessionId } = Route.useParams();
  const { messages, hasMore, loadMore, refresh } = useInfiniteConversation({
    sessionId,
  });
  const { items: liveItems, status, error, startedAt, stop } =
    useSessionStream(sessionId);
  const navigate = useNavigate();
  const wasStreaming = useRef(false);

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
      .reverse()
      .map(toChatItem);

    return [...history, ...liveItems];
  }, [messages, liveItems, startedAt]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back to home"
          onClick={() => void navigate({ to: "/" })}
        >
          <ArrowLeftIcon />
        </Button>
        <span className="text-sm text-muted-foreground">
          {sessionId.slice(0, 8)}
        </span>
        {status === "streaming" ? (
          <Button variant="outline" size="sm" className="ml-auto" onClick={stop}>
            <SquareIcon />
            Stop
          </Button>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent className="mx-auto w-full max-w-3xl px-6 py-6">
                {hasMore ? (
                  <div className="flex justify-center">
                    <Button variant="ghost" size="sm" onClick={loadMore}>
                      Load older messages
                    </Button>
                  </div>
                ) : null}

                {items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No reply in this session yet. Send a prompt to start one.
                  </p>
                ) : (
                  items.map((item) => (
                    <MessageScrollerItem key={item.id} messageId={item.id}>
                      <ItemView item={item} />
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

function toChatItem(message: ConversationMessage): ChatItem {
  if (message.role === "tool") {
    const payload = message.content as ToolMessage | null;

    return {
      kind: "tool",
      id: message.id,
      name: payload?.name ?? "tool",
      args: payload?.args ?? "",
      status: payload?.status ?? "done",
      result: payload?.result ?? null,
    };
  }

  if (message.role === "user") {
    return {
      kind: "user",
      id: message.id,
      text: typeof message.content === "string" ? message.content : "",
    };
  }

  return {
    kind: "assistant",
    id: message.id,
    text: typeof message.content === "string" ? message.content : "",
    closed: true,
  };
}

function ItemView({ item }: { item: ChatItem }) {
  if (item.kind === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end">
            <BubbleContent className="whitespace-pre-wrap">
              {item.text}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  if (item.kind === "tool") {
    return <ToolTrace item={item} />;
  }

  return (
    <Message>
      <MessageContent>
        <Bubble variant="ghost" className="w-full">
          <BubbleContent className="w-full max-w-full px-0 py-0">
            {item.text ? (
              <MarkdownText text={item.text} streaming={!item.closed} />
            ) : (
              <span className="text-muted-foreground">Thinking…</span>
            )}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

function ToolTrace({ item }: { item: Extract<ChatItem, { kind: "tool" }> }) {
  const args = useMemo(() => formatToolArgs(item.args), [item.args]);
  const preview = args.replace(/\s+/g, " ").slice(0, 48);

  return (
    <Trace>
      <TraceCollapsible defaultOpen>
        <TraceCollapsibleTrigger>
          <TraceLine
            status={
              item.status === "running"
                ? "running"
                : item.status === "error"
                  ? "error"
                  : undefined
            }
          >
            <TraceIcon>
              <WrenchIcon />
            </TraceIcon>
            <TraceTitle>{item.name}</TraceTitle>
            <TraceDescription className="min-w-0 shrink truncate font-mono text-xs">
              {preview}
            </TraceDescription>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2 py-1">
          <OutputBlock label="Arguments" value={args} />
          {item.result ? (
            <OutputBlock label="Result" value={item.result} clamp />
          ) : null}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

function OutputBlock({
  label,
  value,
  clamp = false,
}: {
  label: string;
  value: string;
  clamp?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLPreElement>(null);
  const lineCount = value.split("\n").length;

  useEffect(() => {
    if (!clamp) {
      setOverflowing(false);
      return;
    }

    const element = ref.current;
    if (!element) return;

    const measure = () => {
      setOverflowing(element.scrollHeight - element.clientHeight > 2);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [value, expanded, clamp]);

  return (
    <div className="min-w-0">
      <p className="text-muted-foreground/70 mb-1 text-[11px] font-medium tracking-wide uppercase">
        {label}
      </p>
      <pre
        ref={ref}
        className={cn(
          "bg-muted/50 rounded-md border p-2 font-mono text-xs break-words whitespace-pre-wrap",
          clamp && !expanded && "max-h-24 overflow-hidden",
        )}
      >
        {value}
      </pre>
      {clamp && (overflowing || expanded) ? (
        <Button
          variant="ghost"
          size="xs"
          className="mt-1"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded
            ? "Show less"
            : lineCount > 1
              ? `Show all ${lineCount} lines`
              : "Show all"}
        </Button>
      ) : null}
    </div>
  );
}

function formatToolArgs(args: string) {
  try {
    return JSON.stringify(JSON.parse(args), null, 2);
  } catch {
    return args;
  }
}

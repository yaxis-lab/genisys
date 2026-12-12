import { useEffect, useMemo, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, SquareIcon, WrenchIcon } from "lucide-react";
import { cn } from "cn";
import { PromptInput } from "@/components/prompt-input";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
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
import { useInfiniteConversation, useSessionStream } from "@/hooks/use-session";
import { clearSession } from "@/lib/session-stream";
import type { ConversationMessage } from "@/types";

export const Route = createFileRoute("/sessions/$sessionId")({
  component: SessionPage,
});

function SessionPage() {
  const { sessionId } = Route.useParams();
  const { messages, hasMore, loadMore, isLoading, isValidating, refresh } =
    useInfiniteConversation({
      sessionId,
    });
  const {
    items: liveItems,
    status,
    error,
    startedAt,
    stop,
  } = useSessionStream(sessionId);
  const navigate = useNavigate();
  const wasStreaming = useRef(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const fetchingOlder = useRef(false);

  const pending = isLoading || isValidating;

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
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={stop}
          >
            <SquareIcon />
            Stop
          </Button>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller>
            <MessageScrollerViewport
              ref={viewportRef}
              onScroll={onViewportScroll}
            >
              <MessageScrollerContent className="mx-auto w-full max-w-3xl p-6">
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
                    <MessageScrollerItem key={item.id} messageId={item.id}>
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

  const text = item.content.data ?? "";

  if (item.role === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end">
            <BubbleContent className="whitespace-pre-wrap">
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
              <span className="text-muted-foreground">Thinking…</span>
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
  const preview = args.replace(/\s+/g, " ").slice(0, 48);
  const status = item.toolStatus ?? "done";
  const result = item.content.data;

  return (
    <Trace className="-my-1" >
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
              <WrenchIcon />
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

function OutputBlock({ label, value }: { label: string; value: string }) {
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
          "max-h-24 overflow-y-auto",
        )}
      >
        {value}
      </pre>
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

import { useEffect, useMemo, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, SquareIcon, WrenchIcon } from "lucide-react";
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
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import {
  useInfiniteConversation,
  useSessionStream,
  type ConversationMessage,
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
  if (message.role === "user") {
    return { kind: "user", id: message.id, text: message.content };
  }

  return {
    kind: "assistant",
    id: message.id,
    text: message.content,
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
  return (
    <Trace>
      <TraceCollapsible>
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
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <pre className="text-xs whitespace-pre-wrap break-all">
            {item.args}
          </pre>
          {item.result ? (
            <pre className="mt-2 text-xs whitespace-pre-wrap break-all">
              {item.result}
            </pre>
          ) : null}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

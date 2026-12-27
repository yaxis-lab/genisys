import * as React from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  ArrowUpIcon,
  ChevronDownIcon,
  FileTextIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { startSessionStream, stopSession } from "@/lib/session-stream";
import { useSessionStream } from "@/hooks/use-session";
import { useGetModels } from "@/hooks/providers";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type AttachmentFile = {
  id: string;
  name: string;
};

const efforts = [
  { id: "low", name: "Low" },
  { id: "medium", name: "Medium" },
  { id: "high", name: "High" },
];

export function PromptInput() {
  const navigate = useNavigate();
  const { sessionId } = useParams({
    strict: false,
  });
  const [text, setText] = React.useState("");
  const [files, setFiles] = React.useState<AttachmentFile[]>([]);
  const { models, isLoading } = useGetModels();
  const [model, setModel] = React.useState(models[0]?.id);
  const [effort, setEffort] = React.useState(efforts[1].id);
  const [thinkingMode, setThinkingMode] = React.useState<boolean>(true);
  const formRef = React.useRef<HTMLFormElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { status } = useSessionStream(sessionId ?? "");
  const running = status === "streaming";
  const currentModel = models.find((item) => item.id === model);
  const currentEffort =
    efforts.find((item) => item.id === effort) ?? efforts[1];
  const canSend = text.trim().length > 0;

  React.useEffect(() => {
    if (!model && models.length > 0) {
      setModel(models[0].id);
    }
  }, [models]);

  const groupedModels = React.useMemo(() => {
    const grouped = models?.reduce<
      Record<
        string,
        {
          name: string;
          modelId: string;
          active: boolean | null;
          id: string;
        }[]
      >
    >((acc, { organization, ...model }) => {
      const key = organization ?? "Miscellaneous";

      (acc[key] ??= []).push(model);

      return acc;
    }, {});

    return grouped;
  }, [models]);

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend || running) {
      return;
    }

    if (!currentModel || !currentEffort) {
      return;
    }

    if (sessionId) {
      void startSessionStream(sessionId, text, {
        modelId: currentModel.modelId,
        modelName: currentModel.name,
        reasoningLevel: currentEffort.name,
        thinkingMode,
      });
    } else {
      const newSessionId = crypto.randomUUID();
      void startSessionStream(newSessionId, text, {
        modelId: currentModel.modelId,
        modelName: currentModel.name,
        reasoningLevel: currentEffort.name,
        thinkingMode,
      });
      void navigate({
        to: "/sessions/$sessionId",
        params: { sessionId: newSessionId },
      });
    }

    setText("");
    setFiles([]);
  }

  function onAttach(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files;
    if (!selected) {
      return;
    }

    setFiles((current) => [
      ...current,
      ...Array.from(selected, (file) => ({
        id: crypto.randomUUID(),
        name: file.name,
      })),
    ]);
    event.target.value = "";
  }

  return (
    <div className="mx-auto w-full max-w-3xl py-6">
      <form ref={formRef} onSubmit={onSubmit}>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={onAttach}
        />
        <InputGroup className="rounded-xl! border! border-black/16! shadow-xl! backdrop-blur-md! transition-shadow! focus-within:ring-2! focus-within:ring-genisys-300! bg-surface-card! has-disabled:[&:not(:has([popover]_:disabled))]:opacity-100!">
          {files.length > 0 && (
            <InputGroupAddon align="block-start" className="flex-wrap">
              {files.map((file) => (
                <Attachment key={file.id} size="sm">
                  <AttachmentMedia>
                    <FileTextIcon />
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>{file.name}</AttachmentTitle>
                  </AttachmentContent>
                  <AttachmentActions>
                    <AttachmentAction
                      aria-label={`Remove ${file.name}`}
                      onClick={() =>
                        setFiles((current) =>
                          current.filter((item) => item.id !== file.id),
                        )
                      }
                    >
                      <XIcon />
                    </AttachmentAction>
                  </AttachmentActions>
                </Attachment>
              ))}
            </InputGroupAddon>
          )}
          <InputGroupTextarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Ask a follow-up, paste experimental data, or invoke a scientific skill..."
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                formRef.current?.requestSubmit();
              }
            }}
            className="p-3 bg-transparent! text-foreground! outline-none!"
          />
          <InputGroupAddon align="block-end">
            <InputGroupButton
              size="icon-sm"
              variant="outline"
              className="rounded-full"
              aria-label="Attach files"
              onClick={() => inputRef.current?.click()}
            >
              <PlusIcon />
            </InputGroupButton>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <InputGroupButton
                    size="sm"
                    variant="outline"
                    disabled={isLoading}
                    aria-label={`Model: ${currentModel?.name ?? ""}`}
                    className="ml-auto"
                  >
                    {currentModel?.name}
                    <ChevronDownIcon />
                  </InputGroupButton>
                }
              />
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuRadioGroup
                  value={model ?? models[0]?.id}
                  onValueChange={setModel}
                >
                  {Object.entries(groupedModels).map(
                    ([organization, models], index) => (
                      <React.Fragment key={organization}>
                        {index > 0 && <DropdownMenuSeparator />}
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>{organization}</DropdownMenuLabel>
                          {models.map((item) => (
                            <DropdownMenuRadioItem
                              key={item.id}
                              value={item.id}
                              closeOnClick
                            >
                              {item.name}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuGroup>
                      </React.Fragment>
                    ),
                  )}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <InputGroupButton
                    size="sm"
                    variant="outline"
                    disabled={isLoading}
                    aria-label={`Effort: ${currentEffort.name}`}
                  >
                    <span className="text-muted-foreground">Effort</span>
                    {currentEffort.name}
                    <ChevronDownIcon />
                  </InputGroupButton>
                }
              />
              <DropdownMenuContent align="start" className="w-36">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Options</DropdownMenuLabel>
                  <div className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-2">
                    <Label
                      htmlFor="thinking-mode"
                      className="text-sm font-normal text-popover-foreground"
                    >
                      Thinking
                    </Label>
                    <Switch
                      id="thinking-mode"
                      size="sm"
                      checked={thinkingMode}
                      onCheckedChange={setThinkingMode}
                    />
                  </div>
                </DropdownMenuGroup>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Effort</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={effort}
                    onValueChange={setEffort}
                  >
                    {efforts.map((item) => (
                      <DropdownMenuRadioItem
                        key={item.id}
                        value={item.id}
                        closeOnClick
                      >
                        {item.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {running ? (
              <InputGroupButton
                type="button"
                size="icon-sm"
                variant="default"
                className="rounded-full bg-genisys-500 text-surface-rail"
                onClick={() => {
                  if (sessionId) void stopSession(sessionId);
                }}
                aria-label="Stop"
              >
                <SquareIcon className="size-3.5 fill-current" />
              </InputGroupButton>
            ) : (
              <InputGroupButton
                type="submit"
                size="icon-sm"
                variant="default"
                className="rounded-full bg-genisys-500 text-surface-rail"
                disabled={!canSend}
                aria-label="Send"
              >
                <ArrowUpIcon />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  );
}

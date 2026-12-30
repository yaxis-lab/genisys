import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Coins,
  CreditCard,
  ExternalLink,
  Layers,
  Receipt,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { portalWebUrl } from "@/lib/api";
import {
  useTokenCost,
  useTokenUsage,
  useTopModels,
  type UsagePeriod,
  type UsagePoint,
} from "@/hooks/use-usage";
import {
  useCurrentPlan,
  useCustomerOrders,
  useMeterBalance,
} from "@/hooks/use-billing";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils/billing";

export const Route = createFileRoute("/settings/usage")({
  component: Usage,
});

const chartConfig = {
  totalTokens: {
    label: "Tokens",
    color: "var(--genisys-500)",
  },
} satisfies ChartConfig;

const compact = (value: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);

const tickLabel = (value: string) => value.split(",")[0];

const monthTick = (month?: string) => {
  if (!month) return "";
  const [year, value] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(value) - 1, 1));
  const name = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(date);

  return `${name} '${year.slice(2)}`;
};

function Usage() {
  return (
    <main className="relative flex h-full min-h-0 flex-col overflow-y-auto bg-background text-foreground select-none p-4">
      <div className="max-w-3xl mx-auto py-24 w-full space-y-10">
        <div className="flex items-start justify-between border-b border-black/8 pb-10">
          <div className="space-y-1">
            <div className="mb-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-ink-muted">
              <Link to="/settings" className="hover:text-ink hover:underline">
                Settings
              </Link>{" "}
              / Usage
            </div>
            <h2 className="font-semibold tracking-tighter text-ink">Usage</h2>
            <p className="text-ink-muted text-sm">
              Your your usage, limits and billing cycles.
            </p>
          </div>

          <div className="">
            <Link to="/settings">
              <Button
                type="button"
                variant={"outline"}
                className="inline-flex cursor-pointer rounded-sm bg-white! py-2 px-4 items-center gap-2 font-mono text-xs uppercase tracking-wide text-ink-muted hover:ink"
              >
                <ArrowLeft />
                <span className="font-mono">Back to Settings</span>
              </Button>
            </Link>
          </div>
        </div>

        <SubscriptionDetails />
        <TokenUsage />
        <ModelUsage />
        <BillingHistory />
      </div>
    </main>
  );
}

function SubscriptionDetails() {
  const usage = useTokenUsage("monthly");
  const cost = useTokenCost("monthly");
  const models = useTopModels();
  const plan = useCurrentPlan();
  const balance = useMeterBalance();
  const [webUrl, setWebUrl] = useState("");

  useEffect(() => {
    let active = true;

    portalWebUrl().then((url) => {
      if (active) setWebUrl(url);
    });

    return () => {
      active = false;
    };
  }, []);

  const current = usage.points.at(-1);
  const month = current?.month
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      })
        .format(
          new Date(
            Date.UTC(
              Number(current.month.slice(0, 4)),
              Number(current.month.slice(5, 7)) - 1,
              1,
            ),
          ),
        )
        .toUpperCase()
    : "";
  const billingUrl = `${webUrl}/org/billing`;
  const spend = cost.points.reduce((sum, point) => sum + point.cost, 0);
  const creditBalance = balance.meter?.balance ?? 0;

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Billing & Subscription
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-md bg-surface-popover">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-genisys-500/20 bg-genisys-500/10 text-genisys-500">
              <CreditCard className="size-6" />
            </span>

            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-semibold tracking-tighter text-ink">
                  {plan.name}
                </h3>
                <Badge className="rounded-md border border-genisys-500/30 bg-genisys-500/8 font-mono text-[10px] uppercase tracking-wider text-genisys-500">
                  {plan.badge}
                </Badge>
              </div>
              <p className="text-sm text-ink-muted">{plan.detail}</p>
            </div>
          </div>

          <a
            href={billingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex gap-2 cursor-pointer items-center rounded-md border border-black/8 bg-white px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-black/2"
          >
            <span>Manage plan</span>
            <ExternalLink className="size-3.5" />
          </a>
        </div>

        <div className="grid divide-y divide-black/8 border-t border-black/8 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Receipt className="size-4 text-genisys-500" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Credit balance
              </span>
            </div>

            <div className="text-xl font-semibold tracking-tighter text-ink">
              {balance.isLoading
                ? "—"
                : balance.error
                  ? "Unavailable"
                  : creditBalance}
            </div>

            <a
              href={billingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex cursor-pointer items-center font-mono text-[11px] uppercase tracking-wider text-genisys-500 hover:underline"
            >
              + Add credits
            </a>
          </div>

          <div className="space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Coins className="size-4 text-genisys-500" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Usage cost{month ? ` (${month})` : ""}
              </span>
            </div>

            <div className="text-xl font-semibold tracking-tighter text-ink">
              {cost.isLoading ? "—" : formatCurrency(spend)}
            </div>

            <p className="font-mono text-xs text-ink-muted">
              Across {models.models.length}{" "}
              {models.models.length === 1 ? "model" : "models"}
            </p>
          </div>

          <div className="space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-genisys-500" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Total tokens{month ? ` (${month})` : ""}
              </span>
            </div>

            <div className="text-xl font-semibold tracking-tighter text-ink">
              {compact(current?.totalTokens ?? 0)}
            </div>

            <p className="font-mono text-xs text-ink-muted">
              {compact(current?.promptTokens ?? 0)} in -{" "}
              {compact(current?.completionTokens ?? 0)} out
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function TokenUsage() {
  const [period, setPeriod] = useState<UsagePeriod>("daily");

  return (
    <Tabs
      value={period}
      onValueChange={(value) => setPeriod(value as UsagePeriod)}
      className="w-full"
    >
      <div className="w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Token Usage
          </span>

          <TabsList className="h-9 gap-1 rounded-md bg-surface-popover">
            <TabsTrigger
              value="daily"
              className="rounded-md shadow-none! px-4 font-mono text-xs uppercase tracking-wider text-ink-muted data-active:bg-genisys-500! data-active:text-white!"
            >
              Daily
            </TabsTrigger>
            <TabsTrigger
              value="monthly"
              className="rounded-md shadow-none! px-4 font-mono text-xs uppercase tracking-wider text-ink-muted data-active:bg-genisys-500! data-active:text-white!"
            >
              Monthly
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="w-full rounded-md bg-surface-popover p-4">
          <TabsContent value="daily">
            <TokenUsagePanel period="daily" />
          </TabsContent>
          <TabsContent value="monthly">
            <TokenUsagePanel period="monthly" />
          </TabsContent>
        </div>
      </div>
    </Tabs>
  );
}

function TokenUsagePanel({ period }: { period: UsagePeriod }) {
  const usage = useTokenUsage(period);
  const cost = useTokenCost(period);

  const totals = usage.points.reduce(
    (accumulator, point) => ({
      tokens: accumulator.tokens + point.totalTokens,
      prompt: accumulator.prompt + (point.promptTokens ?? 0),
      completion: accumulator.completion + (point.completionTokens ?? 0),
    }),
    { tokens: 0, prompt: 0, completion: 0 },
  );

  const spend = cost.points.reduce((sum, point) => sum + point.cost, 0);

  if (usage.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56 rounded-sm" />
        <Skeleton className="h-64 w-full rounded-md" />
      </div>
    );
  }

  if (usage.error) {
    return (
      <p className="py-10 text-center text-sm text-ink-muted">
        Could not load your usage.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap font-mono items-baseline gap-x-2 gap-y-1">
          <span className="text-3xl font-semibold tracking-tighter text-ink">
            {compact(totals.tokens)}
          </span>
        </div>

        <span className="font-mono text-sm text-genisys-500">{spend}</span>
      </div>

      <div className="rounded-md bg-white p-3 sm:p-6">
        <TokenUsageChart
          points={usage.points.map((point) => ({
            ...point,
            label: period === "monthly" ? monthTick(point.month) : point.label,
          }))}
        />
      </div>
    </div>
  );
}

function TokenUsageChart({ points }: { points: UsagePoint[] }) {
  return (
    <ChartContainer config={chartConfig} className="h-64 w-full sm:h-80">
      <BarChart
        accessibilityLayer
        data={points}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid
          vertical={false}
          strokeDasharray="4 4"
          stroke="var(--color-surface-muted)"
        />
        <XAxis
          dataKey="label"
          interval={1}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          tickFormatter={tickLabel}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
        />
        <YAxis
          width={44}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => compact(Number(value))}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar
          dataKey="totalTokens"
          fill="var(--color-genisys-500)"
          radius={4}
          maxBarSize={56}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}

function ModelUsage() {
  const models = useTopModels();
  const total = models.models.reduce((sum, row) => sum + row.totalTokens, 0);

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Most Used Models
        </span>
      </div>

      <div className="w-full rounded-md bg-surface-popover divide-y divide-black/8">
        {models.isLoading && (
          <div className="p-4">
            <Skeleton className="h-14 w-full rounded-sm" />
          </div>
        )}

        {!models.isLoading && models.models.length === 0 && (
          <p className="p-4 text-xs text-ink-muted">
            Your model usage will appear here after your first reply.
          </p>
        )}

        {models.models.map((model) => {
          const share =
            total > 0 ? Math.round((model.totalTokens / total) * 100) : 0;

          return (
            <div key={model.modelId} className="w-full space-y-3 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h4 className="truncate text-lg font-semibold tracking-tighter text-ink">
                    {model.modelName ?? model.modelId}
                  </h4>
                  {model.organization && (
                    <span className="shrink-0 rounded-md border border-black/8 bg-white px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      {model.organization}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-start gap-6 sm:gap-10">
                  <div className="text-right">
                    <div className="text-xl font-semibold tracking-tighter text-ink">
                      {compact(model.totalTokens)}
                    </div>
                    <div className="font-mono text-[10px] tracking-wider text-ink-muted">
                      tokens
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xl font-semibold tracking-tighter text-genisys-500">
                      {model.cost}
                    </div>
                    <div className="font-mono text-[10px] tracking-wider text-ink-muted">
                      cost
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="h-2 w-full max-w-72 flex-1 overflow-hidden rounded-full bg-black/8">
                  <div
                    className="h-full rounded-full bg-genisys-500"
                    style={{ width: `${share}%` }}
                  />
                </div>

                <span className="font-mono text-xs text-ink-muted">
                  {share}% - {compact(model.promptTokens)} in /{" "}
                  {compact(model.completionTokens)} out
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function orderStatusLabel(status: string) {
  switch (status) {
    case "paid":
      return "Paid";
    case "refunded":
      return "Refunded";
    case "partially_refunded":
      return "Partially refunded";
    case "pending":
      return "Pending";
    case "failed":
      return "Failed";
    default:
      return status;
  }
}

function orderStatusClasses(status: string) {
  if (status === "paid") {
    return "rounded-full bg-emerald-500/16 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-700";
  }

  if (status === "refunded" || status === "failed") {
    return "rounded-full bg-rose-500/16 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-rose-700";
  }

  return "rounded-full bg-black/8 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted";
}

function BillingHistory() {
  const orders = useCustomerOrders();

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Billing History
        </span>
      </div>

      <div className="w-full divide-y divide-black/8 overflow-hidden rounded-xl border border-black/8 bg-surface-popover">
        {orders.isLoading && (
          <div className="space-y-4 p-5">
            <Skeleton className="h-5 w-40 rounded-sm" />
            <Skeleton className="h-5 w-56 rounded-sm" />
            <Skeleton className="h-5 w-32 rounded-sm" />
          </div>
        )}

        {!orders.isLoading && orders.error && (
          <p className="p-5 text-sm text-ink-muted">
            Could not load your billing history.
          </p>
        )}

        {!orders.isLoading && !orders.error && orders.orders.length === 0 && (
          <p className="p-5 text-xs text-ink-muted">No billing history yet.</p>
        )}

        {!orders.isLoading &&
          !orders.error &&
          orders.orders.map((order) => {
            const period = new Intl.DateTimeFormat("en-US", {
              month: "short",
              year: "numeric",
            }).format(new Date(order.created_at));
            const status = order.status;
            const label = orderStatusLabel(status);

            return (
              <div
                key={order.invoice_number ?? order.id}
                className="flex flex-wrap items-center justify-between gap-3 p-5"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-md font-semibold tracking-tight text-ink">
                    {period}
                  </span>
                  <span className="text-sm text-ink-muted">Payment</span>
                  <span className={orderStatusClasses(status)}>{label}</span>
                </div>

                <span className="font-semibold tracking-tighter text-ink">
                  {formatCurrency(order.total_amount, order.currency)}
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}

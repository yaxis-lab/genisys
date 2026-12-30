import useSWR from "swr";
import { api, type ApiError } from "@/lib/api";
import { formatCurrency } from "@/utils/billing";
import { formatDate, formatInterval } from "@/utils/datetime";

export interface CustomerMeter {
  meter_id: string;
  consumed_units: number;
  credited_units: number;
  balance: number;
}

export interface CustomerSubscription {
  id: string;
  product_id: string;
  status: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  amount: number;
  currency: string;
  recurring_interval: string | null;
  interval_count?: number;
}

export interface CustomerState {
  active_subscriptions?: CustomerSubscription[] | null;
  active_meters?: CustomerMeter[] | null;
  [key: string]: unknown;
}

export interface CreditMeter {
  productId: string;
  slug: string;
  meterId: string;
}

export interface Pricing {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  priceMinorUnits: number | null;
  currency: string;
  billingInterval: string | null;
  intervalCount: number;
  polarProductId: string | null;
}

export interface PricingResponse {
  success: boolean;
  data: {
    pricings: Pricing[] | null;
    meter: CreditMeter | null;
  } | null;
  message: string;
  error: string | null;
}

export interface CustomerOrder {
  id: string;
  invoice_number: string | null;
  created_at: string;
  total_amount: number;
  currency: string;
  status: string;
}

export interface OrdersResponse {
  items: CustomerOrder[];
}

export interface MeterBalanceResponse {
  success: boolean;
  data: CustomerMeter;
  message: string;
  error: string | null;
}

const customerStateKey = "/api/v1/billing/customer-state";
const ordersKey = "/api/v1/billing/orders";
const pricingsKey = "/api/v1/billing/pricing";
const meterBalanceKey = "/api/v1/billing/meter-balance";

const fetchCustomerState = (key: string) => api<CustomerState>(key);
const fetchOrders = (key: string) => api<OrdersResponse>(key);
const fetchPricings = (key: string) => api<PricingResponse>(key);
const fetchMeterBalance = (key: string) => api<MeterBalanceResponse>(key);

export function useCustomerState() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    CustomerState,
    ApiError
  >(customerStateKey, fetchCustomerState);

  return {
    state: data ?? null,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useCustomerOrders() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    OrdersResponse,
    ApiError
  >(ordersKey, fetchOrders);

  return {
    orders: data?.items ?? [],
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function usePricings() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    PricingResponse,
    ApiError
  >(pricingsKey, fetchPricings);

  return {
    pricings: data?.data?.pricings ?? [],
    meter: data?.data?.meter ?? null,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useMeterBalance() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    MeterBalanceResponse,
    ApiError
  >(meterBalanceKey, fetchMeterBalance);

  return {
    meter: data?.data ?? null,
    isLoading,
    isValidating,
    error: error ?? null,
    refresh: mutate,
  };
}

export function useCurrentPlan() {
  const state = useCustomerState();
  const pricing = usePricings();

  const subscription = state.state?.active_subscriptions?.[0] ?? null;
  const plan = subscription
    ? (pricing.pricings.find(
        (candidate) => candidate.polarProductId === subscription.product_id,
      ) ?? null)
    : null;

  const isLoading = state.isLoading || pricing.isLoading;
  const error = state.error ?? pricing.error;

  const name = isLoading
    ? "Loading..."
    : error
      ? "Could not load plan"
      : subscription
        ? (plan?.name ?? "Current plan")
        : "Free";

  const detail = isLoading
    ? "Loading..."
    : error
      ? "Check your connection."
      : subscription
        ? `${formatCurrency(subscription.amount, subscription.currency)} / ${formatInterval(
            subscription.recurring_interval,
            plan?.intervalCount ?? 1,
          )} - ${
            subscription.status === "trialing"
              ? `Trial ends ${formatDate(subscription.current_period_end)}`
              : subscription.cancel_at_period_end
                ? `Cancels ${formatDate(subscription.current_period_end)}`
                : `Renews ${formatDate(subscription.current_period_end)}`
          }`
        : "No active plan - Upgrade below";

  const badge = isLoading
    ? "Loading"
    : error
      ? "Unavailable"
      : !subscription
        ? "No plan"
        : subscription.status === "trialing"
          ? "Trial"
          : subscription.cancel_at_period_end
            ? "Cancels soon"
            : "Active";

  return {
    subscription,
    plan,
    name,
    detail,
    badge,
    isLoading,
    error,
    refresh: () => {
      state.refresh();
      pricing.refresh();
    },
  };
}

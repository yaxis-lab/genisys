import { env } from "@/env";

export function fetchCustomerState(token: string) {
  return fetch(`${env.PORTAL_API_URL}/api/auth/customer/state`, {
    method: "GET",
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
}

export function fetchPricing() {
  return fetch(`${env.PORTAL_API_URL}/api/v1/billing/pricing`, {
    method: "GET",
    headers: {
      accept: "application/json",
    },
  });
}

export function fetchCustomerOrders(token: string) {
  return fetch(`${env.PORTAL_API_URL}/api/auth/customer/orders/list`, {
    method: "GET",
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
}

import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import {
  fetchCustomerOrders,
  fetchCustomerState,
  fetchPricing,
} from "@/portal/billing";
import type { CustomerState, PricingResponse } from "@/types";

export async function getCustomerState(c: Context) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read billing.",
      },
      401,
    );
  }

  try {
    const response = await fetchCustomerState(token);
    const data = (await response.json()) as CustomerState;

    return c.json(data, response.status as ContentfulStatusCode);
  } catch {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

export async function getPricings(c: Context) {
  try {
    const response = await fetchPricing();
    const data = await response.json();

    return c.json(data, response.status as ContentfulStatusCode);
  } catch {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

export async function getCustomerOrders(c: Context) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read billing history.",
      },
      401,
    );
  }

  try {
    const response = await fetchCustomerOrders(token);
    const data = await response.json();

    return c.json(data, response.status as ContentfulStatusCode);
  } catch {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

export async function getMeterBalance(c: Context) {
  const token = c.req.header("x-portal-token");

  if (!token) {
    return c.json(
      {
        success: false,
        data: null,
        error: "unauthorized",
        message: "Sign in to read billing.",
      },
      401,
    );
  }

  try {
    let meterId = c.req.query("meterId")?.trim() ?? "";

    if (!meterId) {
      const pricingResponse = await fetchPricing();

      if (!pricingResponse.ok) {
        return c.json(
          {
            success: false,
            data: null,
            error: "remote_pricing_failed",
            message: "Could not load the credit meter.",
          },
          502,
        );
      }

      const pricing = (await pricingResponse.json()) as PricingResponse;
      meterId = pricing.data?.meter?.meterId ?? "";

      if (!meterId) {
        return c.json(
          {
            success: false,
            data: null,
            error: "not_found",
            message: "Credit meter not found.",
          },
          404,
        );
      }
    }

    const stateResponse = await fetchCustomerState(token);

    if (!stateResponse.ok) {
      return c.json(
        await stateResponse.json().catch(() => null),
        stateResponse.status as ContentfulStatusCode,
      );
    }

    const state = (await stateResponse.json()) as CustomerState;
    const meter = state.active_meters?.find(
      (item) => item.meter_id === meterId,
    );

    if (!meter) {
      return c.json(
        {
          success: false,
          data: null,
          error: "not_found",
          message: "Credit meter not found.",
        },
        404,
      );
    }

    return c.json(
      {
        success: true,
        data: meter,
        message: "success",
        error: null,
      },
      200,
    );
  } catch {
    return c.json(
      {
        success: false,
        data: null,
        error: "internal_server_error",
        message: "Internal server error",
      },
      500,
    );
  }
}

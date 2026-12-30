import { Hono } from "hono";
import {
  getCustomerOrders,
  getCustomerState,
  getMeterBalance,
  getPricings,
} from "@/api/v1/controllers/billing/billing-controller";

export const billingRouter = new Hono();

billingRouter.get("/customer-state", (c) => getCustomerState(c));
billingRouter.get("/meter-balance", (c) => getMeterBalance(c));
billingRouter.get("/pricing", (c) => getPricings(c));
billingRouter.get("/orders", (c) => getCustomerOrders(c));

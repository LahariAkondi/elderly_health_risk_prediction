import { USE_MOCK_API } from "./config.js";
import { request } from "./http.js";
import { mockServer } from "../mocks/mockServer.js";

export const dashboardApi = USE_MOCK_API
  ? { summary: mockServer.getDashboardSummary }
  : { summary: () => request("/dashboard/summary") }; // GET /dashboard/summary

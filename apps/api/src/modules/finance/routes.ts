import type { FastifyInstance } from "fastify";
import { financeConfigRoutes } from "./adapters/http/config.js";
import { financeExpenseRoutes } from "./adapters/http/expenses.js";
import { financeBillRoutes } from "./adapters/http/bills.js";
import { financeAdvanceRoutes, financeReimbursementRoutes } from "./adapters/http/advances.js";
import { financePettyCashRoutes } from "./adapters/http/petty-cash.js";
import { financeBudgetRoutes } from "./adapters/http/budgets.js";
import { financeDashboardRoutes } from "./adapters/http/dashboard.js";
import { financeReportRoutes } from "./adapters/http/reports.js";
import { financeReceiptRoutes } from "./adapters/storage/finance-files.js";

/** Registers the finance module's HTTP routes. Mounted by modules/index.ts. */
export async function financeModule(app: FastifyInstance) {
  await app.register(financeConfigRoutes);
  await app.register(financeExpenseRoutes);
  await app.register(financeBillRoutes);
  await app.register(financeAdvanceRoutes);
  await app.register(financeReimbursementRoutes);
  await app.register(financePettyCashRoutes);
  await app.register(financeBudgetRoutes);
  await app.register(financeDashboardRoutes);
  await app.register(financeReportRoutes);
  await app.register(financeReceiptRoutes);
}

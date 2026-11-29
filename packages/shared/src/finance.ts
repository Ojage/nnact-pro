export type { AdvanceSettlementDTO, AdvanceStatus, BillFrequency, BillPaymentDTO, BillStatus, BudgetAnalysisRowDTO, BudgetDTO, BudgetLineDTO, CashAdvanceDTO, CostCenterDTO, ExpenseCategoryDTO, ExpenseDTO, ExpenseReportRowDTO, ExpenseStatus, FinanceDashboardDTO, FinancePaymentMethod, FinanceReportRowDTO, JobCostingDTO, JobLineCostClass, PayablesAgingRowDTO, PettyCashFundDTO, PettyCashKind, PettyCashTransactionDTO, RecurringBillDTO, ReimbursementDTO, ReimbursementStatus, SupplierBillDTO, SupplierBillLineDTO } from "./finance.types.js";

// NNACT Pro Finance module — DTO types shared by api, web, and mobile.
// All money fields are integer cents (see `Money` in index.ts).

export const EXPENSE_STATUS = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "PAID",
  "VOIDED",
] as const;

export const FINANCE_PAYMENT_METHODS = [
  "CASH",
  "MTN_MOBILE_MONEY",
  "ORANGE_MONEY",
  "BANK_TRANSFER",
  "CARD",
  "CHEQUE",
  "OTHER",
] as const;

export const BILL_STATUS = [
  "DRAFT",
  "RECEIVED",
  "APPROVED",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "DISPUTED",
  "VOIDED",
] as const;

export const BILL_FREQUENCY = ["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"] as const;

export const ADVANCE_STATUS = [
  "REQUESTED",
  "APPROVED",
  "DISBURSED",
  "PARTIALLY_SETTLED",
  "SETTLED",
  "OVERDUE",
  "CANCELLED",
] as const;

export const REIMBURSEMENT_STATUS = ["SUBMITTED", "APPROVED", "PAID", "REJECTED"] as const;

export const PETTY_CASH_KIND = ["DEPOSIT", "EXPENSE", "TOP_UP", "CLOSEOUT"] as const;

export const JOB_LINE_COST_CLASS = ["revenue", "cost", "neither"] as const;

export const EXPENSE_DEFAULT_CATEGORIES = [
  "Materials & Consumables",
  "Spare Parts",
  "Refrigerants & Gases",
  "Tools & Equipment",
  "Tool Repair & Maintenance",
  "Transport",
  "Fuel",
  "Delivery & Logistics",
  "Parking & Road Charges",
  "Field Accommodation",
  "Food & Refreshments",
  "Staff Welfare",
  "Training & Development",
  "Uniforms & Safety Equipment",
  "Vehicle Maintenance & Repairs",
  "Vehicle Parts",
  "Vehicle Insurance & Documentation",
  "Rent & Premises",
  "Electricity",
  "Water",
  "Internet",
  "Phone, Airtime & Data",
  "Generator Operating Costs",
  "Cleaning & Sanitation",
  "Office & Workshop Maintenance",
  "Office Supplies",
  "Printing & Stationery",
  "Software & Subscriptions",
  "Bank Charges",
  "Mobile Money Fees",
  "Professional & Consultancy Fees",
  "Licences, Permits & Regulatory Fees",
  "Taxes & Government Fees",
  "Marketing & Advertising",
  "Printed Marketing Materials",
  "Content & Media",
  "Customer Relations",
  "Subcontractors",
  "Temporary Labour",
  "Staff Reimbursements",
  "Equipment Purchases",
  "Furniture & Fixtures",
  "IT Equipment",
  "Emergency Purchases",
  "Miscellaneous",
] as const;

export const DEFAULT_COST_CENTERS = [
  { name: "Field Operations", code: "FIELD-OPS", description: "General technical operations not assignable to a specific service line" },
  { name: "HVAC & Air Conditioning", code: "HVAC", description: "Split AC, central AC, industrial AC, ventilation, servicing, installations" },
  { name: "Refrigeration & Cold Rooms", code: "REFRIGERATION", description: "Refrigerators, freezers, commercial refrigeration, cold rooms" },
  { name: "Home Appliances", code: "APPLIANCES", description: "Washing machines, dryers, microwaves, cookers, water heaters" },
  { name: "Electrical & Power Systems", code: "ELECTRICAL", description: "Electrical work, wiring, panels, motors, power troubleshooting" },
  { name: "Solar & Inverters", code: "SOLAR", description: "Solar installation, inverter systems, batteries, backup power" },
  { name: "Generators", code: "GENERATORS", description: "Generator servicing, repair, related technical work" },
  { name: "Automotive Cooling", code: "AUTO-AC", description: "Vehicle AC, automotive cooling diagnostics, compressors, condensers" },
  { name: "Commercial & Industrial Services", code: "COMMERCIAL", description: "Multi-discipline commercial/industrial operations" },
  { name: "Administration", code: "ADMIN", description: "Office, management administration, general overhead" },
  { name: "Sales & Marketing", code: "MARKETING", description: "Advertising, content, banners, promotions, customer acquisition" },
  { name: "Training & People Development", code: "PEOPLE", description: "Staff training, technician development, internships" },
  { name: "Workshop & Facilities", code: "FACILITIES", description: "NNACT premises, workshop maintenance, utilities" },
  { name: "Management & Corporate", code: "CORPORATE", description: "Legitimate corporate-level costs not attributable to Admin or service lines" },
] as const;


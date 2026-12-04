import type { ExpenseCategory } from "@prisma/client";

export const categoryLabel: Record<ExpenseCategory, string> = {
  RENT: "إيجار",
  ELECTRICITY: "كهرباء",
  WATER: "ماء",
  SUPPLIES: "مستلزمات",
  MAINTENANCE: "صيانة",
  INTERNET: "إنترنت",
  OTHER: "أخرى",
};

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Today in Nairobi as UTC midnight, which is how Prisma reads and compares DATE
 * columns. It does not depend on the timezone the server is set to.
 */
export function todayUtc() {
  return new Date(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date()),
  );
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(typeof date === "string" ? new Date(date) : date);
}

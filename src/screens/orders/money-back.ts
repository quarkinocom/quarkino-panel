import { isAppError, type AppError } from "@/lib/api/app-error";

/**
 * The gateway was asked for the money and did not say. The backend holds the
 * attempt for somebody to decide, so nothing here may offer to send it again.
 */
export const gatewaySilent = (error: unknown): error is AppError =>
  isAppError(error) && error.key === "order_payment.refund_unanswered";

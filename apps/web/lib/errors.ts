export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly hint?: string;

  constructor(message: string, options: {
    code?: string;
    status?: number;
    hint?: string;
    cause?: unknown;
  } = {}) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.code = options.code ?? "APP_ERROR";
    this.status = options.status ?? 500;
    this.hint = options.hint;
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) {
    return new AppError(error.message, { cause: error });
  }
  return new AppError("Unexpected error", { cause: error });
}

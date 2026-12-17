export class ServiceUnconfiguredError extends Error {
  public readonly code = "SERVICE_UNCONFIGURED";
  constructor(serviceName: string, missingVars: string[]) {
    super(
      `${serviceName} is not configured. Set ${missingVars.join(", ")} in environment configuration.`
    );
    this.name = "ServiceUnconfiguredError";
  }
}

export class EdgeFunctionError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.name = "EdgeFunctionError";
    this.code = code;
    this.status = status;
  }
}

export function getReadableErrorMessage(err: unknown): string {
  if (err instanceof ServiceUnconfiguredError) {
    return err.message;
  }
  if (err instanceof EdgeFunctionError) {
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "An unexpected error occurred. Please try again.";
}

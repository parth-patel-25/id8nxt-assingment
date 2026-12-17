import type { UsageResponse } from "../types/usage";

function isErrorPayload(value: unknown): value is { error: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as { error: unknown }).error === "string"
  );
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export async function fetchUsage(
  service: string,
  signal?: AbortSignal,
): Promise<UsageResponse> {
  const query = service ? `?service=${encodeURIComponent(service)}` : "";

  let response: Response;
  try {
    response = await fetch(`/api/usage${query}`, {
      signal,
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new Error("Unable to reach the usage API. Make sure the backend server is running.");
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;
    try {
      const payload: unknown = await response.json();
      if (isErrorPayload(payload)) message = payload.error;
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new Error(message);
  }

  return (await response.json()) as UsageResponse;
}

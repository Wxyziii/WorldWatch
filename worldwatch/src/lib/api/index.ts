export interface ApiPlaceholderResponse {
  message: string;
  timestamp: number;
}

export async function fetchPlaceholder(endpoint: string): Promise<ApiPlaceholderResponse> {
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${endpoint}: ${response.status}`);
  }
  return (await response.json()) as ApiPlaceholderResponse;
}


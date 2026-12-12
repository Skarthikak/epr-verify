import { z } from "zod";

const MPCB_BASE_URL = "https://manage.ecmpcb.in/services";
const MPCB_MIN_REQUEST_INTERVAL_MS = 60_000;
const MPCB_CACHE_TTL_MS = 60_000;

const mpcbSummarySchema = z
  .object({
    number_of_services: z.number().int().nonnegative(),
    total_applications_received: z.number().int().nonnegative(),
    total_applications_disposed: z.number().int().nonnegative(),
    total_applications_disposed_within_received: z
      .number()
      .int()
      .nonnegative(),
    total_applications_in_process: z.number().int().nonnegative(),
    total_applications_in_hold: z.number().int().nonnegative(),
    compliance_percentage: z.number().finite(),
  });

const mpcbServiceSchema = z
  .object({
    service_name: z.string().trim().min(1),
    total_applications_received: z.number().int().nonnegative(),
    total_applications_disposed: z.number().int().nonnegative(),
    total_applications_process: z.number().int().nonnegative(),
    total_applications_hold: z.number().int().nonnegative(),
    compliance: z.number().finite(),
  });

const mpcbSummaryResponseSchema = z
  .object({
    status: z.literal(1),
    message: z.string(),
    data: mpcbSummarySchema,
  });

const mpcbServicesResponseSchema = z
  .object({
    status: z.literal(1),
    message: z.string(),
    data: z.array(mpcbServiceSchema),
  });

export interface MpcbServiceSummary {
  service: string;
  applicationsReceived: number;
  applicationsDisposed: number;
  applicationsInProcess: number;
  applicationsOnHold: number;
  compliancePercent: number;
}

export interface MpcbComplianceDashboard {
  totalServices: number;
  applicationsReceived: number;
  applicationsDisposed: number;
  applicationsDisposedWithinReceived: number;
  applicationsInProcess: number;
  applicationsOnHold: number;
  compliancePercent: number;
  byService: MpcbServiceSummary[];
  retrievedAt: string;
}

interface DashboardCache {
  expiresAt: number;
  data: MpcbComplianceDashboard;
}

type MpcbFetch = (
  input: string,
  init: RequestInit & { next?: { revalidate: number } },
) => Promise<Response>;
type Sleep = (milliseconds: number) => Promise<void>;

export function createMpcbRequestScheduler(
  fetcher: MpcbFetch = (input, init) => fetch(input, init),
  minimumIntervalMs = MPCB_MIN_REQUEST_INTERVAL_MS,
  now: () => number = Date.now,
  sleep: Sleep = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
): (url: string) => Promise<unknown> {
  let lastRequestStartedAt: number | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  return (url) => {
    const request = queue.then(async () => {
      if (lastRequestStartedAt !== undefined) {
        const waitMs =
          lastRequestStartedAt + minimumIntervalMs - now();
        if (waitMs > 0) await sleep(waitMs);
      }

      lastRequestStartedAt = now();
      let response: Response;
      try {
        response = await fetcher(url, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(30_000),
          next: { revalidate: MPCB_CACHE_TTL_MS / 1_000 },
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Network error";
        throw new Error(`MPCB request to ${url} failed: ${detail}`);
      }
      if (!response.ok) {
        throw new Error(
          `MPCB public dashboard returned HTTP ${response.status}.`,
        );
      }

      try {
        return (await response.json()) as unknown;
      } catch {
        throw new Error("MPCB public dashboard returned invalid JSON.");
      }
    });

    queue = request.then(
      () => undefined,
      () => undefined,
    );
    return request;
  };
}

const requestDashboardJson = createMpcbRequestScheduler();
let cache: DashboardCache | undefined;
let inFlight: Promise<MpcbComplianceDashboard> | undefined;

function parseResponse<T>(
  schema: z.ZodType<T>,
  value: unknown,
  endpoint: string,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `MPCB ${endpoint} response did not match the expected schema: ${parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")}`,
    );
  }
  return parsed.data;
}

async function fetchComplianceDashboard(): Promise<MpcbComplianceDashboard> {
  const summaryResponse = parseResponse(
    mpcbSummaryResponseSchema,
    await requestDashboardJson(`${MPCB_BASE_URL}/get_services_stat`),
    "summary",
  );
  const servicesResponse = parseResponse(
    mpcbServicesResponseSchema,
    await requestDashboardJson(`${MPCB_BASE_URL}/get_services_bifurcation`),
    "service breakdown",
  );

  return {
    totalServices: summaryResponse.data.number_of_services,
    applicationsReceived: summaryResponse.data.total_applications_received,
    applicationsDisposed: summaryResponse.data.total_applications_disposed,
    applicationsDisposedWithinReceived:
      summaryResponse.data.total_applications_disposed_within_received,
    applicationsInProcess: summaryResponse.data.total_applications_in_process,
    applicationsOnHold: summaryResponse.data.total_applications_in_hold,
    compliancePercent: summaryResponse.data.compliance_percentage,
    byService: servicesResponse.data.map((service) => ({
      service: service.service_name,
      applicationsReceived: service.total_applications_received,
      applicationsDisposed: service.total_applications_disposed,
      applicationsInProcess: service.total_applications_process,
      applicationsOnHold: service.total_applications_hold,
      compliancePercent: service.compliance,
    })),
    retrievedAt: new Date().toISOString(),
  };
}

export async function getMpcbComplianceDashboard(): Promise<MpcbComplianceDashboard> {
  if (cache && cache.expiresAt > Date.now()) return cache.data;
  if (inFlight) return inFlight;

  inFlight = fetchComplianceDashboard()
    .then((data) => {
      cache = { data, expiresAt: Date.now() + MPCB_CACHE_TTL_MS };
      return data;
    })
    .finally(() => {
      inFlight = undefined;
    });

  return inFlight;
}

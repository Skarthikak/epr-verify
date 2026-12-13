export const INDIA_STATES_28 = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export function normalizeIndianState(value: string): string | null {
  const normalized = value.trim().toLowerCase().replace(/&/g, "and");
  return (
    INDIA_STATES_28.find(
      (state) =>
        state.toLowerCase().replace(/&/g, "and") === normalized,
    ) ?? null
  );
}

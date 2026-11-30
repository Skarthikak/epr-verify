export interface DemoCertRecord {
  certId: string;
  piboName: string;
  pwpName: string;
  city: string;
  state: string;
  category: string;
  registrationRef: string;
  gstStatus: "ACTIVE" | "SUSPENDED";
  ctoStatus: "ACTIVE" | "EXPIRED";
  ctoExpiry: string;
  registeredCapacityMT: number;
  issuedLast12MonthsMT: number;
  claimedBatchMT: number;
  monthlyPowerKwh: number;
  invoiceAuditNote?: string;
  recycledContentPct: number;
  dataSource: string;
  lastVerified: string;
}

export const DEMO_RECORDS: Record<string, DemoCertRecord> = {
  "CPCB-PUB-TN-50000": {
    certId: "CPCB-PUB-TN-50000",
    piboName: "Southern Packaged Foods Ltd (Demo PIBO)",
    pwpName: "UltraTech Cement Ltd (Reddipalayam Cement Works)",
    city: "Ariyalur 621704",
    state: "Tamil Nadu",
    category: "CAT I / CAT II (Co-processing in Cement Kilns)",
    registrationRef: "CPCB Public Registry (PDF_III_merged.pdf)",
    gstStatus: "ACTIVE",
    ctoStatus: "ACTIVE",
    ctoExpiry: "2028-03-31",
    registeredCapacityMT: 50000,
    issuedLast12MonthsMT: 28400,
    claimedBatchMT: 1200,
    monthlyPowerKwh: 720000,
    recycledContentPct: 30,
    dataSource: "CPCB Official PWP Directory (50,000 TPA Co-processor)",
    lastVerified: "2026-11-30T19:24:00Z",
  },
  "CPCB-PUB-TN-1313": {
    certId: "CPCB-PUB-TN-1313",
    piboName: "Madras Consumer Products Pvt Ltd (Demo PIBO)",
    pwpName: "M/s. J.H.A Industries (Melapalayam, Tirunelveli)",
    city: "Tirunelveli 627005",
    state: "Tamil Nadu",
    category: "CAT I / CAT II",
    registrationRef: "CPCB PWP List S.No. 1313 (direction_pwp_registration.pdf)",
    gstStatus: "ACTIVE",
    ctoStatus: "ACTIVE",
    ctoExpiry: "2027-12-31",
    registeredCapacityMT: 2400,
    issuedLast12MonthsMT: 1120,
    claimedBatchMT: 180,
    monthlyPowerKwh: 115000,
    recycledContentPct: 40,
    dataSource: "CPCB Official PWP Registration Directory (Tirunelveli, TN)",
    lastVerified: "2026-11-30T19:24:00Z",
  },
  "CPCB-PUB-TN-556": {
    certId: "CPCB-PUB-TN-556",
    piboName: "Regional Retail Corp (Demo PIBO)",
    pwpName: "K.K. Plastic Waste Management Limited",
    city: "Bengaluru / TN Circle",
    state: "Tamil Nadu",
    category: "CAT I / CAT II",
    registrationRef: "CPCB Public PWP Registry (Registered Capacity: 1,200 TPA)",
    gstStatus: "ACTIVE",
    ctoStatus: "ACTIVE",
    ctoExpiry: "2027-09-30",
    registeredCapacityMT: 1200,
    issuedLast12MonthsMT: 1500, // Exceeds CPCB-listed 1,200 TPA capacity
    claimedBatchMT: 1500,
    monthlyPowerKwh: 900000,
    recycledContentPct: 35,
    dataSource: "CPCB Public Registry (1,200 TPA Ceiling vs. 1,500 TPA Claim)",
    lastVerified: "2026-11-30T19:24:00Z",
  },
  "CPCB-PUB-MH-665": {
    certId: "CPCB-PUB-MH-665",
    piboName: "Western FMCG & Retail Ltd (Demo PIBO)",
    pwpName: "M/s. Shakti Plastic Industries (Palghar, Maharashtra)",
    city: "Palghar",
    state: "Maharashtra",
    category: "CAT I / CAT II / CAT III",
    registrationRef: "PR-31-MAH-07-AAMFS7839M-23 (MPCB/CPCB Public Notice)",
    gstStatus: "ACTIVE",
    ctoStatus: "EXPIRED",
    ctoExpiry: "2026-08-31", // CTO valid upto 31.08.2026 per public MPCB order
    registeredCapacityMT: 24000,
    issuedLast12MonthsMT: 18200,
    claimedBatchMT: 850,
    monthlyPowerKwh: 510000,
    invoiceAuditNote: "Public MPCB/CPCB Direction (18.06.2024): 698 portal sale entries vs. 2 uploaded invoices",
    recycledContentPct: 45,
    dataSource: "CPCB/MPCB Public Direction Archive (Palghar Unit)",
    lastVerified: "2026-11-30T19:24:00Z",
  },
  "TEST-SYNTHETIC-POWER-01": {
    certId: "TEST-SYNTHETIC-POWER-01",
    piboName: "Demo Audit Test Brand",
    pwpName: "Synthetic Benchmark Unit A (Non-Defamatory Test Case)",
    city: "Chennai",
    state: "Tamil Nadu",
    category: "CAT II",
    registrationRef: "SYNTHETIC-TEST-001",
    gstStatus: "ACTIVE",
    ctoStatus: "ACTIVE",
    ctoExpiry: "2028-01-15",
    registeredCapacityMT: 8000,
    issuedLast12MonthsMT: 3100,
    claimedBatchMT: 500,
    monthlyPowerKwh: 14000, // 28 kWh/MT -> Impossible physical recycling output
    recycledContentPct: 0,
    dataSource: "Synthetic Forensic Benchmark (Electricity-to-Tonnage Anomaly)",
    lastVerified: "2026-11-30T19:24:00Z",
  },
};

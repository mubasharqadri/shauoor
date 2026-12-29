import { db } from "./index";
import {
  companies,
  countries,
  provinces,
  districts,
  cities,
  areas,
  costCenters,
  roles,
  users,
  accounts,
  donors,
  donees,
  vouchers,
  voucherLines,
  voucherAnalyticalLines,
  donationReceipts,
  donationReceiptLines,
  donationDistributions,
  disbursementBatches,
  disbursementLines,
  campaigns,
  leads,
  employees,
  attendanceLogs,
  leaveRequests,
  remoteWorkRequests,
  taxSlabs,
  salaryRuns,
  salarySlips,
  employeeAdvances,
  employeeLoans,
  vendors,
  volunteers,
  missions,
  missionAssignments,
  missionResults,
  posts,
  mediaAssets,
  sitePages,
  nadraRecords,
  donorImpactLinks,
  auditLogs,
} from "./schema";
import { hashPassword } from "@/lib/crypto";
import { splitByMonth } from "@/lib/posting";
import { count } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool, createDirectClient, DatabaseNotConfiguredError } from "./index";

// Arbitrary constant key shared by every app instance for bootstrap serialization
const BOOTSTRAP_LOCK_KEY = 482917301;

let seedPromise: Promise<void> | null = null;
let warnedMissingDatabase = false;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = bootstrapDatabase().catch((err) => {
      seedPromise = null;
      // A missing DATABASE_URL is an environment problem, not a crash: report it
      // once, concisely, and let the calling route answer with a JSON error.
      if (err instanceof DatabaseNotConfiguredError) {
        if (!warnedMissingDatabase) {
          warnedMissingDatabase = true;
          console.warn(
            "[db] Bootstrap skipped: DATABASE_URL is not configured. Copy .env.example to .env and set it."
          );
        }
        return;
      }
      console.error("Database bootstrap error:", err);
    });
  }
  await seedPromise;
}

async function companiesTableExists(): Promise<boolean> {
  const { rows } = await pool.query<{ t: string | null }>(
    "SELECT to_regclass('public.companies')::text AS t"
  );
  return Boolean(rows[0]?.t);
}

async function companiesHasRows(): Promise<boolean> {
  const [{ value }] = await db.select({ value: count() }).from(companies);
  return Number(value) > 0;
}

/**
 * Zero-config bootstrap that is safe for serverless (Vercel) cold starts:
 *  1. Fresh empty database  → executes database/shauoor_ngo_complete.sql
 *     (all 45 tables, indexes, FKs + complete demo data).
 *  2. Tables exist but empty (e.g. after `drizzle-kit push`) → runs the
 *     programmatic Drizzle demo seed below.
 *  3. Data already present → no-op.
 * A PostgreSQL session advisory lock guarantees only one instance bootstraps.
 */
async function bootstrapDatabase() {
  if ((await companiesTableExists()) && (await companiesHasRows())) return;

  const lockClient = createDirectClient();
  await lockClient.connect();
  try {
    await lockClient.query("SELECT pg_advisory_lock($1)", [BOOTSTRAP_LOCK_KEY]);

    if (!(await companiesTableExists())) {
      const dumpPath = path.join(process.cwd(), "database", "shauoor_ngo_complete.sql");
      const sqlDump = await readFile(dumpPath, "utf8");
      const importClient = createDirectClient();
      await importClient.connect();
      try {
        await importClient.query(sqlDump);
        console.log("Database bootstrapped from database/shauoor_ngo_complete.sql");
      } finally {
        await importClient.end();
      }
    }

    if (!(await companiesHasRows())) {
      await runDemoSeed();
    }
  } finally {
    try {
      await lockClient.query("SELECT pg_advisory_unlock($1)", [BOOTSTRAP_LOCK_KEY]);
    } finally {
      await lockClient.end();
    }
  }
}

async function runDemoSeed() {

  // 1. Company
  await db.insert(companies).values({
    name: "Shauoor Welfare Society",
    tagline: "Serving Humanity With Dignity, Compassion & Radical Transparency",
    email: "info@shauoor.org",
    phone: "+92-42-35861234",
    address: "42-B Block K, Gulberg III, Lahore",
    city: "Lahore",
    country: "Pakistan",
    regNo: "SW-LHR-2019-8841",
    ntn: "4189223-7",
    logoUrl: "/images/hero-welfare.png",
  });

  // 2. Locations
  const [pk] = await db
    .insert(countries)
    .values({ name: "Pakistan", isoCode: "PK", phoneCode: "+92" })
    .returning();

  const [punjab] = await db
    .insert(provinces)
    .values({ countryId: pk.id, name: "Punjab" })
    .returning();
  const [sindh] = await db
    .insert(provinces)
    .values({ countryId: pk.id, name: "Sindh" })
    .returning();
  const [kpk] = await db
    .insert(provinces)
    .values({ countryId: pk.id, name: "Khyber Pakhtunkhwa" })
    .returning();

  const [distLhr] = await db
    .insert(districts)
    .values({ provinceId: punjab.id, name: "Lahore" })
    .returning();
  const [distRwp] = await db
    .insert(districts)
    .values({ provinceId: punjab.id, name: "Rawalpindi" })
    .returning();
  const [distKhi] = await db
    .insert(districts)
    .values({ provinceId: sindh.id, name: "Karachi South" })
    .returning();
  const [distPesh] = await db
    .insert(districts)
    .values({ provinceId: kpk.id, name: "Peshawar" })
    .returning();

  const [cityLhr] = await db
    .insert(cities)
    .values({ districtId: distLhr.id, name: "Lahore" })
    .returning();
  const [cityRwp] = await db
    .insert(cities)
    .values({ districtId: distRwp.id, name: "Rawalpindi" })
    .returning();
  const [cityKhi] = await db
    .insert(cities)
    .values({ districtId: distKhi.id, name: "Karachi" })
    .returning();
  const [cityPesh] = await db
    .insert(cities)
    .values({ districtId: distPesh.id, name: "Peshawar" })
    .returning();

  const insertedAreas = await db
    .insert(areas)
    .values([
      { cityId: cityLhr.id, name: "Gulberg III" },
      { cityId: cityLhr.id, name: "Model Town" },
      { cityId: cityLhr.id, name: "Johar Town" },
      { cityId: cityLhr.id, name: "DHA Phase 5" },
      { cityId: cityRwp.id, name: "Satellite Town" },
      { cityId: cityKhi.id, name: "Clifton Block 4" },
      { cityId: cityPesh.id, name: "Hayatabad Phase 2" },
    ])
    .returning();

  // 3. Cost Centers
  const insertedCC = await db
    .insert(costCenters)
    .values([
      { code: "CC-MG", name: "Maan Ghar (Mother's Home)", description: "Residential care & dignity shelter for elderly mothers", active: true },
      { code: "CC-ORPH", name: "Orphan Education", description: "Schooling, books, uniforms & monthly stipends for orphans", active: true },
      { code: "CC-MED", name: "Medical Relief", description: "Surgeries, dialysis, medicines & emergency hospital bills", active: true },
      { code: "CC-WAT", name: "Clean Water Wells", description: "Solar water filtration plants & village hand pumps", active: true },
      { code: "CC-RAT", name: "Ramadan & Langar Ration", description: "Daily cooked meals and monthly family ration bags", active: true },
      { code: "CC-QUR", name: "Qurbani & Eid Welfare", description: "Seasonal Qurbani meat distribution & Eid gift drives", active: true },
      { code: "CC-GEN", name: "General Welfare & Ops", description: "Core humanitarian logistics & admin operations", active: true },
    ])
    .returning();

  const ccMap = Object.fromEntries(insertedCC.map((c) => [c.code, c]));

  // 4. Roles & Users
  const [roleAdmin, roleAccounts, roleHR, roleField] = await db
    .insert(roles)
    .values([
      {
        name: "Super Admin",
        description: "Full unrestricted ERP & administration access",
        permissions: ["*"],
        isSystem: true,
      },
      {
        name: "Finance & Accounts",
        description: "Receipts, Disbursements, Vouchers & Financial Statements",
        permissions: [
          "dashboard.*",
          "accounts.*",
          "vouchers.*",
          "accounting_reports.*",
          "analytical.*",
          "partners.*",
          "receipts.*",
          "disbursements.*",
          "donors.view",
          "donors.print",
          "donees.view",
          "case_coordinators.view",
          "vendors.*",
        ],
        isSystem: true,
      },
      {
        name: "HR Manager",
        description: "Employees, Attendance, Leaves, Payroll, Advances & Loans",
        permissions: [
          "dashboard.*",
          "employees.*",
          "attendance.*",
          "leaves.*",
          "salaries.*",
          "advances.*",
          "loans.*",
          "hrm_reports.*",
        ],
        isSystem: true,
      },
      {
        name: "Field & CRM Officer",
        description: "Missions, Donees, CRM Campaigns/Leads & Content",
        permissions: [
          "dashboard.*",
          "missions.*",
          "campaigns.*",
          "leads.*",
          "crm_reports.*",
          "donees.*",
          "case_coordinators.*",
          "posts.*",
          "media.*",
        ],
        isSystem: true,
      },
    ])
    .returning();

  const [adminUser] = await db
    .insert(users)
    .values([
      {
        fullName: "Tariq Mehmood",
        email: "admin@shauoor.org",
        passwordHash: hashPassword("admin123"),
        roleId: roleAdmin.id,
        active: true,
      },
      {
        fullName: "Ayesha Siddiqa",
        email: "accounts@shauoor.org",
        passwordHash: hashPassword("acc123"),
        roleId: roleAccounts.id,
        active: true,
      },
      {
        fullName: "Bilal Qureshi",
        email: "hr@shauoor.org",
        passwordHash: hashPassword("hr123"),
        roleId: roleHR.id,
        active: true,
      },
      {
        fullName: "Zainab Farooq",
        email: "field@shauoor.org",
        passwordHash: hashPassword("field123"),
        roleId: roleField.id,
        active: true,
      },
    ])
    .returning();

  // 5. Chart of Accounts
  const insertedAccounts = await db
    .insert(accounts)
    .values([
      { code: "1000", name: "Cash in Hand", type: "Asset", openingBalance: "350000", active: true, isControl: false, partnerClass: "", description: "Main society cash drawer" },
      { code: "1010", name: "Meezan Bank Main Welfare", type: "Asset", openingBalance: "2450000", active: true, isControl: false, partnerClass: "", description: "Primary bank account" },
      { code: "1020", name: "HBL Zakat Restricted Fund", type: "Asset", openingBalance: "1800000", active: true, isControl: false, partnerClass: "", description: "Dedicated Zakat account" },
      { code: "1100", name: "Donor Receivable Control", type: "Asset", openingBalance: "0", active: true, isControl: true, partnerClass: "donor", description: "Control account for donor pledge subledger" },
      { code: "1200", name: "Staff Advances Receivable", type: "Asset", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Monthly employee salary advances" },
      { code: "1210", name: "Staff Loans Receivable", type: "Asset", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Long-term employee loans" },
      { code: "1500", name: "Maan Ghar Property & Equipment", type: "Asset", openingBalance: "6500000", active: true, isControl: false, partnerClass: "", description: "Shelter building & solar equipment" },
      { code: "2000", name: "Donee Welfare Payable Control", type: "Liability", openingBalance: "0", active: true, isControl: true, partnerClass: "donee", description: "Control account for beneficiary subledger" },
      { code: "2200", name: "Vendor Payable Control", type: "Liability", openingBalance: "165000", active: true, isControl: true, partnerClass: "vendor", description: "Control account for vendor subledger" },
      { code: "2300", name: "Payroll Tax & Deductions Payable", type: "Liability", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Withholding income tax payable" },
      { code: "3000", name: "General Welfare Capital Fund", type: "Equity", openingBalance: "10935000", active: true, isControl: false, partnerClass: "", description: "Opening unrestricted net assets" },
      { code: "4000", name: "General Donation Income", type: "Income", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Voluntary Sadaqah & general donations" },
      { code: "4010", name: "Zakat Donation Income", type: "Income", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Zakat receipts for eligible donees" },
      { code: "4020", name: "Campaign Sponsorship Income", type: "Income", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Corporate & event campaign inflows" },
      { code: "4030", name: "NGO Operations Income", type: "Income", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Donations & admin share for running the society" },
      { code: "5000", name: "Welfare Relief & Ration Expense", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Monthly family support & ration bags" },
      { code: "5010", name: "Medical & Hospital Assistance", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Surgeries, medicines & dialysis" },
      { code: "5020", name: "Orphan Education Stipends", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "School fees, books & uniforms" },
      { code: "5030", name: "Maan Ghar Care & Shelter Expense", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Shelter meals, utilities & nursing" },
      { code: "5040", name: "Clean Water Well Construction", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Borehole drilling & solar pumps" },
      { code: "5100", name: "Staff Salaries & Allowances", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Monthly payroll expense" },
      { code: "5200", name: "Field Logistics & Admin Expense", type: "Expense", openingBalance: "0", active: true, isControl: false, partnerClass: "", description: "Fuel, printing, communications" },
    ])
    .returning();

  const accByCode = Object.fromEntries(insertedAccounts.map((a) => [a.code, a]));

  // 6. Donors (including demo portal donor)
  const insertedDonors = await db
    .insert(donors)
    .values([
      {
        name: "Haji Muhammad Siddique",
        donorType: "Individual",
        cnic: "35202-4419821-3",
        guardianName: "Abdul Rehman",
        gender: "Male",
        dob: "1968-04-12",
        occupation: "Industrialist",
        religion: "Islam",
        bloodGroup: "O+",
        membershipNo: "DNR-0001",
        membershipDate: "2023-01-15",
        registeredNo: "REG-2023-01",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[0].id,
        contactPerson: "Haji Siddique",
        phone: "042-35751122",
        mobile: "0300-8441234",
        email: "donor@demo.org",
        address: "House 14, Street 3, Gulberg III, Lahore",
        permanentAddress: "House 14, Street 3, Gulberg III, Lahore",
        supportType: "Monthly",
        supportThrough: "Bank",
        introducer: "Tariq Mehmood",
        anonymous: false,
        portalEmail: "donor@demo.org",
        passwordHash: hashPassword("donor123"),
        portalActive: true,
      },
      {
        name: "Al-Noor Textiles (Pvt) Ltd",
        donorType: "Corporate",
        ntn: "3301982-4",
        stn: "ST-09281",
        membershipNo: "DNR-0002",
        membershipDate: "2023-06-10",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[1].id,
        contactPerson: "Kamran Sheikh (CSR Director)",
        phone: "042-35174400",
        mobile: "0321-4009911",
        email: "csr@alnoortextiles.pk",
        address: "Plot 88, Quaid-e-Azam Industrial Estate, Lahore",
        supportType: "Quarterly",
        supportThrough: "Cheque",
        introducer: "Board Member",
        anonymous: false,
        portalEmail: "csr@alnoortextiles.pk",
        passwordHash: hashPassword("donor123"),
        portalActive: true,
      },
      {
        name: "Dr. Samina Pervez",
        donorType: "Zakat",
        cnic: "35201-7812345-6",
        guardianName: "Pervez Akhtar",
        gender: "Female",
        dob: "1977-09-20",
        occupation: "Doctor / Medical",
        religion: "Islam",
        bloodGroup: "A+",
        membershipNo: "DNR-0003",
        membershipDate: "2024-02-01",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[3].id,
        contactPerson: "Dr. Samina Pervez",
        mobile: "0333-4210099",
        email: "samina.pervez@clinic.pk",
        address: "112-C, DHA Phase 5, Lahore",
        supportType: "Monthly",
        supportThrough: "Online",
        anonymous: false,
      },
      {
        name: "Engr. Usman Ghani",
        donorType: "Individual",
        cnic: "37405-1192837-1",
        guardianName: "Ghulam Nabi",
        gender: "Male",
        occupation: "Engineer",
        religion: "Islam",
        membershipNo: "DNR-0004",
        membershipDate: "2024-03-14",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distRwp.id,
        cityId: cityRwp.id,
        areaId: insertedAreas[4].id,
        mobile: "0301-5554321",
        email: "usman.ghani@eng.pk",
        address: "Block B, Satellite Town, Rawalpindi",
        supportType: "Monthly",
        supportThrough: "Bank",
        anonymous: false,
      },
      {
        name: "Crescent Pharma Foundation",
        donorType: "Corporate",
        ntn: "7781203-1",
        membershipNo: "DNR-0005",
        membershipDate: "2024-05-05",
        countryId: pk.id,
        provinceId: sindh.id,
        districtId: distKhi.id,
        cityId: cityKhi.id,
        areaId: insertedAreas[5].id,
        contactPerson: "Farhan Raza",
        mobile: "0300-2198833",
        email: "foundation@crescentpharma.pk",
        address: "Clifton Block 4, Karachi",
        supportType: "Annual",
        supportThrough: "Bank",
        anonymous: false,
      },
      {
        name: "Begum Khalida Begum",
        donorType: "Zakat",
        gender: "Female",
        occupation: "Retired",
        membershipNo: "DNR-0006",
        membershipDate: "2024-07-19",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[2].id,
        mobile: "0345-4120088",
        email: "khalida.b@mail.pk",
        address: "78-J2, Johar Town, Lahore",
        supportType: "One-time",
        supportThrough: "Cash",
        anonymous: true,
      },
    ])
    .returning();

  // 7. Donees
  const insertedDonees = await db
    .insert(donees)
    .values([
      {
        name: "Amina Bibi",
        doneeType: "Family",
        category: "Widow",
        problemType: "Widow Support",
        status: "Active",
        pictureUrl: "/images/campaign-maanghar.png",
        cnic: "35202-8812340-2",
        guardianName: "Late Muhammad Rafiq",
        gender: "Female",
        dob: "1982-06-15",
        religion: "Islam",
        nationality: "Pakistani",
        qualification: "Primary",
        occupation: "Tailor",
        phone: "0302-4411220",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[2].id,
        address: "Mohalla Islamia Park, Lahore",
        membershipNo: "BEN-0001",
        registeredNo: "CASE-2024-101",
        homeStatus: "Rented",
        familyMembers: 4,
        menMembers: 0,
        womenMembers: 1,
        boyMembers: 1,
        girlMembers: 2,
        familyIncome: "8500",
        personalIncome: "8500",
        workAbility: "Partial",
        caseHistory: "Husband passed away in road accident; stitching clothes to support 3 school-going children.",
        introducer: "Imam Masjid Noor",
        caseCoordinator: "Zainab Farooq",
        accountTitle: "Amina Bibi",
        accountNo: "0112-98441201",
        bankName: "Meezan Bank",
      },
      {
        name: "Zainab & Fatima (Orphan Sisters)",
        doneeType: "Orphan",
        category: "Orphan",
        problemType: "Orphan Care",
        status: "Active",
        pictureUrl: "/images/campaign-education.png",
        cnic: "35202-9910234-8",
        guardianName: "Khalid Mahmood (Uncle)",
        gender: "Female",
        dob: "2014-03-10",
        religion: "Islam",
        nationality: "Pakistani",
        qualification: "Primary",
        occupation: "Student",
        phone: "0312-9981122",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[1].id,
        address: "Q Block Extension, Model Town, Lahore",
        membershipNo: "BEN-0002",
        registeredNo: "CASE-2024-102",
        homeStatus: "Shared",
        familyMembers: 3,
        womenMembers: 1,
        girlMembers: 2,
        familyIncome: "12000",
        personalIncome: "0",
        workAbility: "Unable to Work",
        caseHistory: "Both parents deceased; studying in Grade 5 & Grade 7 under Orphan Education program.",
        caseCoordinator: "Zainab Farooq",
      },
      {
        name: "Ghulam Rasool",
        doneeType: "Individual",
        category: "Medical",
        problemType: "Medical",
        status: "Active",
        pictureUrl: "/images/hero-welfare.png",
        cnic: "35201-5521098-5",
        guardianName: "Barkat Ali",
        gender: "Male",
        dob: "1964-11-02",
        religion: "Islam",
        nationality: "Pakistani",
        qualification: "Matric / O-Levels",
        occupation: "Daily Wage Worker",
        phone: "0345-6671230",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[0].id,
        address: "Babu Sabu Colony, Lahore",
        membershipNo: "BEN-0003",
        registeredNo: "CASE-2024-103",
        homeStatus: "Rented",
        familyMembers: 5,
        menMembers: 1,
        womenMembers: 2,
        boyMembers: 1,
        girlMembers: 1,
        familyIncome: "6000",
        personalIncome: "0",
        workAbility: "Unable to Work",
        caseHistory: "Chronic kidney dialysis patient requiring weekly hospital sessions and medicines.",
        caseCoordinator: "Dr. Hassan Raza",
      },
      {
        name: "Mai Jannat Bibi",
        doneeType: "Individual",
        category: "Elderly",
        problemType: "Poverty",
        status: "Active",
        pictureUrl: "/images/campaign-maanghar.png",
        cnic: "35202-1122098-4",
        guardianName: "Late Allah Ditta",
        gender: "Female",
        dob: "1951-01-01",
        religion: "Islam",
        nationality: "Pakistani",
        qualification: "Illiterate",
        occupation: "Retired",
        phone: "0300-9910022",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaId: insertedAreas[0].id,
        address: "Maan Ghar Wing B, Gulberg III, Lahore",
        membershipNo: "BEN-0004",
        registeredNo: "CASE-2024-104",
        homeStatus: "Shelter / Maan Ghar",
        familyMembers: 1,
        womenMembers: 1,
        familyIncome: "0",
        personalIncome: "0",
        workAbility: "Elderly / Minor",
        caseHistory: "Resident at Maan Ghar shelter home receiving full medical, food, and dignified care.",
        caseCoordinator: "Zainab Farooq",
      },
      {
        name: "Bilal Ahmed (Engineering Student)",
        doneeType: "Individual",
        category: "Student",
        problemType: "Education",
        status: "Active",
        pictureUrl: "/images/campaign-education.png",
        cnic: "37405-8871234-7",
        guardianName: "Muhammad Ashraf",
        gender: "Male",
        dob: "2004-08-19",
        religion: "Islam",
        nationality: "Pakistani",
        qualification: "Intermediate / A-Levels",
        occupation: "Student",
        phone: "0332-1198844",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distRwp.id,
        cityId: cityRwp.id,
        areaId: insertedAreas[4].id,
        address: "Dhoke Kala Khan, Rawalpindi",
        membershipNo: "BEN-0005",
        registeredNo: "CASE-2024-105",
        homeStatus: "Rented",
        familyMembers: 6,
        menMembers: 2,
        womenMembers: 2,
        boyMembers: 1,
        girlMembers: 1,
        familyIncome: "24000",
        personalIncome: "0",
        workAbility: "Full",
        caseHistory: "Merit scholarship student in BS Computer Science requiring semester fee support.",
        caseCoordinator: "Bilal Qureshi",
      },
      {
        name: "Tharparkar Village Cluster 4",
        doneeType: "Institution",
        category: "Daily Wager",
        problemType: "Poverty",
        status: "Active",
        pictureUrl: "/images/campaign-water.png",
        guardianName: "Village Council",
        gender: "Other",
        nationality: "Pakistani",
        phone: "0301-8891234",
        countryId: pk.id,
        provinceId: sindh.id,
        districtId: distKhi.id,
        cityId: cityKhi.id,
        areaId: insertedAreas[5].id,
        address: "Cluster 4 Rural Belt, Sindh",
        membershipNo: "BEN-0006",
        registeredNo: "CASE-2024-106",
        homeStatus: "Own",
        familyMembers: 45,
        familyIncome: "15000",
        caseHistory: "Community solar clean water well serving 45 rural households.",
        caseCoordinator: "Zainab Farooq",
      },
    ])
    .returning();

  // 8. Six Months of Receipts + Vouchers + Distributions (so charts & financial statements are alive!)
  const now = new Date();
  const monthsData: Array<{
    date: string;
    from: string;
    to: string;
    donorIdx: number;
    doneeIdx: number;
    ccCode: string;
    amount: number;
    vType: "BRV" | "CRV";
    bankCode: string;
    incCode: string;
  }> = [];

  const sampleSpecs = [
    { donorIdx: 0, doneeIdx: 0, ccCode: "CC-RAT", amount: 180000, vType: "BRV" as const, bankCode: "1010", incCode: "4000" },
    { donorIdx: 1, doneeIdx: 5, ccCode: "CC-WAT", amount: 350000, vType: "BRV" as const, bankCode: "1010", incCode: "4020" },
    { donorIdx: 2, doneeIdx: 2, ccCode: "CC-MED", amount: 220000, vType: "BRV" as const, bankCode: "1020", incCode: "4010" },
    { donorIdx: 3, doneeIdx: 1, ccCode: "CC-ORPH", amount: 150000, vType: "BRV" as const, bankCode: "1010", incCode: "4000" },
    { donorIdx: 4, doneeIdx: 3, ccCode: "CC-MG", amount: 420000, vType: "BRV" as const, bankCode: "1010", incCode: "4020" },
    { donorIdx: 0, doneeIdx: 4, ccCode: "CC-ORPH", amount: 240000, vType: "CRV" as const, bankCode: "1000", incCode: "4000" },
  ];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 12);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-12`;
    const endD = new Date(yyyy, d.getMonth() + 2, 28);
    const toStr = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-28`;
    const spec = sampleSpecs[5 - i];
    monthsData.push({
      date: dateStr,
      from: dateStr,
      to: toStr,
      ...spec,
    });
  }

  const createdReceipts: Array<{ id: number; receiptNo: string; receiptDate: string; donorId: number; donorName: string; doneeId: number; doneeName: string; doneeCategory: string; ccId: number; ccName: string; amount: number }> = [];

  for (let i = 0; i < monthsData.length; i++) {
    const item = monthsData[i];
    const donor = insertedDonors[item.donorIdx];
    const donee = insertedDonees[item.doneeIdx];
    const cc = ccMap[item.ccCode];
    const vNo = `${item.vType}-${item.date.slice(0, 4)}-${String(i + 1).padStart(4, "0")}`;
    const rNo = `RCP-${item.date.slice(0, 4)}-${String(i + 1).padStart(4, "0")}`;

    const [v] = await db
      .insert(vouchers)
      .values({
        voucherNo: vNo,
        voucherType: item.vType,
        voucherDate: item.date,
        narration: `Donation receipt ${rNo} from ${donor.name}`,
        totalDebit: item.amount.toFixed(2),
        totalCredit: item.amount.toFixed(2),
        status: "posted",
        sourceModule: "receipts",
        createdBy: "Tariq Mehmood",
      })
      .returning();

    const [vl1, vl2] = await db
      .insert(voucherLines)
      .values([
        {
          voucherId: v.id,
          lineNo: 1,
          accountId: accByCode[item.bankCode].id,
          debit: item.amount.toFixed(2),
          credit: "0.00",
          narration: `Funds deposited (${cc.name})`,
          costCenterId: cc.id,
        },
        {
          voucherId: v.id,
          lineNo: 2,
          accountId: accByCode[item.incCode].id,
          debit: "0.00",
          credit: item.amount.toFixed(2),
          narration: `Donation from ${donor.name}`,
          partnerType: "donor",
          partnerId: donor.id,
          partnerName: donor.name,
          costCenterId: cc.id,
        },
      ])
      .returning();

    await db.insert(voucherAnalyticalLines).values([
      { voucherLineId: vl1.id, costCenterId: cc.id, percentage: "100.00", amount: item.amount.toFixed(2) },
      { voucherLineId: vl2.id, costCenterId: cc.id, percentage: "100.00", amount: item.amount.toFixed(2) },
    ]);

    const [rcp] = await db
      .insert(donationReceipts)
      .values({
        receiptNo: rNo,
        receiptDate: item.date,
        donationDate: item.date,
        donorId: donor.id,
        restrictFund: true,
        costCenterId: cc.id,
        instrumentNo: `INST-${4400 + i}`,
        instrumentDate: item.date,
        voucherType: item.vType,
        voucherId: v.id,
        voucherNo: vNo,
        totalAmount: item.amount.toFixed(2),
        purpose: "Program",
        adminSharePercent: "0.00",
        adminShareAmount: "0.00",
        programAmount: item.amount.toFixed(2),
        remarks: `Restricted to ${cc.name}`,
        status: "active",
        createdBy: "Tariq Mehmood",
      })
      .returning();

    const [rLine] = await db
      .insert(donationReceiptLines)
      .values({
        receiptId: rcp.id,
        serialNo: 1,
        doneeId: donee.id,
        category: cc.name,
        costCenterId: cc.id,
        amount: item.amount.toFixed(2),
        fromDate: item.from,
        toDate: item.to,
        remarks: `Support for ${donee.name}`,
      })
      .returning();

    const splits = splitByMonth(item.amount, item.from, item.to);
    for (const s of splits) {
      await db.insert(donationDistributions).values({
        receiptId: rcp.id,
        receiptLineId: rLine.id,
        donorId: donor.id,
        doneeId: donee.id,
        costCenterId: cc.id,
        monthKey: s.monthKey,
        monthLabel: s.monthLabel,
        amount: s.amount.toFixed(2),
        disbursedAmount: (s.amount * 0.65).toFixed(2),
      });
    }

    createdReceipts.push({
      id: rcp.id,
      receiptNo: rNo,
      receiptDate: item.date,
      donorId: donor.id,
      donorName: donor.name,
      doneeId: donee.id,
      doneeName: donee.name,
      doneeCategory: donee.category,
      ccId: cc.id,
      ccName: cc.name,
      amount: item.amount,
    });
  }

  // 9. Disbursement Batches + Expense Vouchers
  const expVouchersSpec = [
    {
      batchNo: "DISB-2026-0001",
      title: "Monthly Widow & Ration Stipend Batch",
      date: monthsData[3].date,
      status: "paid",
      cc: ccMap["CC-RAT"],
      expCode: "5000",
      bankCode: "1010",
      vNo: "BPV-2026-0001",
      lines: [
        { rIdx: 0, paid: 95000 },
        { rIdx: 3, paid: 85000 },
      ],
    },
    {
      batchNo: "DISB-2026-0002",
      title: "Maan Ghar & Medical Relief Disbursement",
      date: monthsData[4].date,
      status: "paid",
      cc: ccMap["CC-MED"],
      expCode: "5010",
      bankCode: "1020",
      vNo: "BPV-2026-0002",
      lines: [
        { rIdx: 2, paid: 165000 },
        { rIdx: 4, paid: 240000 },
      ],
    },
    {
      batchNo: "DISB-2026-0003",
      title: "Orphan Scholarship & Water Well Batch",
      date: monthsData[5].date,
      status: "approved",
      cc: ccMap["CC-ORPH"],
      expCode: "5020",
      bankCode: "1010",
      vNo: "",
      lines: [
        { rIdx: 1, paid: 190000 },
        { rIdx: 5, paid: 120000 },
      ],
    },
  ];

  for (const b of expVouchersSpec) {
    const totalPaid = b.lines.reduce((s, l) => s + l.paid, 0);
    let vId: number | null = null;
    if (b.status === "paid") {
      const [ev] = await db
        .insert(vouchers)
        .values({
          voucherNo: b.vNo,
          voucherType: "BPV",
          voucherDate: b.date,
          narration: `Disbursement batch ${b.batchNo}: ${b.title}`,
          totalDebit: totalPaid.toFixed(2),
          totalCredit: totalPaid.toFixed(2),
          status: "posted",
          sourceModule: "disbursements",
          createdBy: "Ayesha Siddiqa",
        })
        .returning();
      vId = ev.id;

      const [evl1, evl2] = await db
        .insert(voucherLines)
        .values([
          {
            voucherId: ev.id,
            lineNo: 1,
            accountId: accByCode[b.expCode].id,
            debit: totalPaid.toFixed(2),
            credit: "0.00",
            narration: b.title,
            partnerType: "donee",
            partnerId: createdReceipts[b.lines[0].rIdx].doneeId,
            partnerName: createdReceipts[b.lines[0].rIdx].doneeName,
            costCenterId: b.cc.id,
          },
          {
            voucherId: ev.id,
            lineNo: 2,
            accountId: accByCode[b.bankCode].id,
            debit: "0.00",
            credit: totalPaid.toFixed(2),
            narration: `Paid via bank for ${b.batchNo}`,
            costCenterId: b.cc.id,
          },
        ])
        .returning();

      await db.insert(voucherAnalyticalLines).values([
        { voucherLineId: evl1.id, costCenterId: b.cc.id, percentage: "100.00", amount: totalPaid.toFixed(2) },
        { voucherLineId: evl2.id, costCenterId: b.cc.id, percentage: "100.00", amount: totalPaid.toFixed(2) },
      ]);
    }

    const [batch] = await db
      .insert(disbursementBatches)
      .values({
        batchNo: b.batchNo,
        title: b.title,
        batchDate: b.date,
        costCenterId: b.cc.id,
        voucherType: "BPV",
        voucherId: vId,
        voucherNo: b.vNo,
        totalAmount: totalPaid.toFixed(2),
        notes: "Verified case disbursement by field team",
        status: b.status,
        generatedBy: "Zainab Farooq",
        approvedBy: b.status !== "draft" ? "Tariq Mehmood" : "",
        approvedAt: b.status !== "draft" ? new Date() : null,
        proceededBy: b.status === "paid" ? "Ayesha Siddiqa" : "",
        proceededAt: b.status === "paid" ? new Date() : null,
      })
      .returning();

    for (const l of b.lines) {
      const r = createdReceipts[l.rIdx];
      await db.insert(disbursementLines).values({
        batchId: batch.id,
        receiptId: r.id,
        receiptNo: r.receiptNo,
        receiptSerial: 1,
        receiptDate: r.receiptDate,
        donorId: r.donorId,
        donorName: r.donorName,
        doneeId: r.doneeId,
        doneeName: r.doneeName,
        doneeCategory: r.doneeCategory,
        costCenterId: r.ccId,
        programName: r.ccName,
        instrumentNo: `CHQ-${7100 + l.rIdx}`,
        instrumentDate: b.date,
        paidAmount: l.paid.toFixed(2),
        remarks: `Stipend & relief disbursed`,
      });
    }
  }

  // 10. All 8 Documented Campaigns
  const insertedCampaigns = await db
    .insert(campaigns)
    .values([
      {
        slug: "maan-ghar",
        name: "Maan Ghar (Mother's Home)",
        type: "Event",
        status: "Active",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        targetAmount: "5000000",
        raisedAmount: "3420000",
        description: "A dignified residential sanctuary providing shelter, warm meals, geriatric healthcare, and loving companionship for abandoned elderly mothers.",
        coverImage: "/images/campaign-maanghar.png",
        featured: true,
      },
      {
        slug: "qurbani",
        name: "Qurbani",
        type: "Social",
        status: "Active",
        startDate: "2026-03-01",
        endDate: "2026-06-30",
        targetAmount: "3000000",
        raisedAmount: "1850000",
        description: "Collective hygienic Qurbani shares distributed across remote slums, orphanages, and widow households.",
        coverImage: "/images/hero-welfare.png",
        featured: true,
      },
      {
        slug: "eid",
        name: "Eid",
        type: "WhatsApp",
        status: "Active",
        startDate: "2026-02-15",
        endDate: "2026-05-30",
        targetAmount: "1200000",
        raisedAmount: "940000",
        description: "New Eid clothes, shoes, and festive gift packs for 1,500 orphan children and underprivileged families.",
        coverImage: "/images/campaign-education.png",
        featured: false,
      },
      {
        slug: "langar",
        name: "Langar",
        type: "Event",
        status: "Active",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        targetAmount: "2400000",
        raisedAmount: "1760000",
        description: "Daily fresh cooked meals served outside public hospitals and labor chowks across Lahore and Karachi.",
        coverImage: "/images/hero-welfare.png",
        featured: true,
      },
      {
        slug: "ramadan-ration",
        name: "Ramadan Ration",
        type: "Email",
        status: "Active",
        startDate: "2026-02-01",
        endDate: "2026-04-15",
        targetAmount: "4500000",
        raisedAmount: "3890000",
        description: "Full 1-month dry grocery hampers (flour, rice, lentils, cooking oil, dates, tea) delivered directly to verified widows and daily wagers.",
        coverImage: "/images/hero-welfare.png",
        featured: true,
      },
      {
        slug: "orphan-education",
        name: "Orphan Education",
        type: "Event",
        status: "Active",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        targetAmount: "3600000",
        raisedAmount: "2650000",
        description: "Complete school tuition, uniforms, textbooks, and monthly family stipends ensuring orphan children stay in school.",
        coverImage: "/images/campaign-education.png",
        featured: true,
      },
      {
        slug: "medical-relief",
        name: "Medical Relief",
        type: "SMS",
        status: "Active",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        targetAmount: "4000000",
        raisedAmount: "2910000",
        description: "Life-saving dialysis sessions, cataract surgeries, cardiac support, and free medicines for critical patients.",
        coverImage: "/images/campaign-maanghar.png",
        featured: true,
      },
      {
        slug: "clean-water-wells",
        name: "Clean Water Wells",
        type: "Social",
        status: "Active",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        targetAmount: "2800000",
        raisedAmount: "2150000",
        description: "Deep solar submersible wells and hand pumps delivering safe drinking water to drought-affected villages in Sindh and South Punjab.",
        coverImage: "/images/campaign-water.png",
        featured: true,
      },
    ])
    .returning();

  // 11. CRM Leads
  await db.insert(leads).values([
    { name: "Sardar Tariq Hayat", phone: "0300-4119988", email: "tariq.hayat@biz.pk", source: "Referral", stage: "Qualified", campaignId: insertedCampaigns[0].id, assignedTo: adminUser.id, notes: "Interested in sponsoring two rooms at Maan Ghar" },
    { name: "Mehnaz Akhtar", phone: "0321-8877665", email: "mehnaz@mail.pk", source: "Website", stage: "New", campaignId: insertedCampaigns[5].id, assignedTo: adminUser.id, notes: "Wants monthly sponsorship for 3 orphan children" },
    { name: "Horizon Logistics Ltd", phone: "042-35901122", email: "csr@horizon.pk", source: "Event", stage: "Converted", campaignId: insertedCampaigns[4].id, assignedTo: adminUser.id, notes: "Committed 200 Ramadan Ration bags" },
    { name: "Dr. Farooq Azam", phone: "0333-9900112", email: "farooq.azam@med.pk", source: "Walk-in", stage: "Contacted", campaignId: insertedCampaigns[6].id, assignedTo: adminUser.id, notes: "Offered volunteer surgical days + Zakat pledge" },
    { name: "Nadia Javed", phone: "0345-2211990", email: "nadia.j@mail.pk", source: "Social Media", stage: "Qualified", campaignId: insertedCampaigns[7].id, assignedTo: adminUser.id, notes: "Funding 1 solar water well in Tharparkar" },
  ]);

  // 12. NADRA Records (for simulated lookup button)
  await db.insert(nadraRecords).values([
    { cnic: "35202-1234567-1", fullName: "Hamza Tariq", fatherName: "Tariq Sultan", dob: "1992-05-14", gender: "Male", address: "House 21, Block G, Gulberg II, Lahore" },
    { cnic: "35201-7654321-2", fullName: "Sanaullah Khan", fatherName: "Barkatullah Khan", dob: "1988-11-22", gender: "Male", address: "Street 9, Johar Town, Lahore" },
    { cnic: "37405-5544332-4", fullName: "Maryam Nawazish", fatherName: "Nawazish Ali", dob: "1995-03-08", gender: "Female", address: "Sector F-10/3, Islamabad" },
  ]);

  // 13. Employees
  const insertedEmps = await db
    .insert(employees)
    .values([
      {
        code: "EMP-001",
        fullName: "Tariq Mehmood",
        surname: "Chaudhry",
        designation: "Executive Director",
        previousDesignation: "Program Director",
        department: "Management",
        transferredFrom: "Head Office",
        dateOfJoining: "2020-01-10",
        probationMonths: 3,
        timeIn: "09:00",
        timeOut: "17:30",
        salary: "185000",
        commissionHonor: "0",
        status: "Confirmed",
        cnic: "35202-1234567-1",
        nadraVerified: true,
        fatherHusbandGuardian: "Sultan Mehmood",
        dob: "1978-05-14",
        gender: "Male",
        phone: "0300-4411001",
        email: "tariq@shauoor.org",
        currentAddress: "Gulberg III, Lahore",
        permanentAddress: "Model Town, Lahore",
        qualifications: [{ title: "MBA Social Enterprise", year: "2004", gpa: "3.7/4.0", position: "Gold Medalist" }],
        experience: [{ company: "Al-Khidmat Welfare", period: "2012-2019", responsibilities: "Regional Operations", achievements: "Scaled 40+ shelters", facilities: "Official Car" }],
        family: [{ name: "Hira Tariq", relation: "Spouse", occupation: "Lecturer" }],
        salaryHistory: [{ date: "2025-01-01", type: "Increment", amount: "20000", note: "Annual board appraisal" }],
      },
      {
        code: "EMP-002",
        fullName: "Ayesha Siddiqa",
        surname: "Malik",
        designation: "Finance Manager",
        department: "Accounts & Finance",
        dateOfJoining: "2021-04-01",
        probationMonths: 3,
        timeIn: "09:00",
        timeOut: "17:00",
        salary: "140000",
        status: "Confirmed",
        cnic: "35201-7654321-2",
        nadraVerified: true,
        fatherHusbandGuardian: "Malik Riaz",
        dob: "1989-08-10",
        gender: "Female",
        phone: "0321-5522002",
        email: "ayesha@shauoor.org",
        currentAddress: "DHA Phase 4, Lahore",
        qualifications: [{ title: "ACCA / MCom", year: "2014", gpa: "First Class", position: "Merit" }],
        experience: [{ company: "KPMG Taseer Hadi", period: "2015-2021", responsibilities: "NGO Audit & IFRS", achievements: "Led 12 donor audits", facilities: "Medical Allowance" }],
        salaryHistory: [{ date: "2025-04-01", type: "Appraisal", amount: "15000", note: "Zero audit exceptions" }],
      },
      {
        code: "EMP-003",
        fullName: "Bilal Qureshi",
        surname: "Qureshi",
        designation: "HR & Admin Officer",
        department: "Human Resources",
        dateOfJoining: "2022-07-15",
        probationMonths: 3,
        timeIn: "09:00",
        timeOut: "17:00",
        salary: "95000",
        status: "Active",
        cnic: "37405-5544332-4",
        nadraVerified: true,
        fatherHusbandGuardian: "Farooq Qureshi",
        dob: "1991-02-25",
        gender: "Male",
        phone: "0333-8877003",
        email: "bilal@shauoor.org",
        currentAddress: "Johar Town, Lahore",
        qualifications: [{ title: "MS Human Resource Management", year: "2016", gpa: "3.5", position: "Honours" }],
      },
      {
        code: "EMP-004",
        fullName: "Zainab Farooq",
        surname: "Farooq",
        designation: "Field Operations Lead",
        department: "Field Operations",
        dateOfJoining: "2023-03-01",
        probationMonths: 3,
        timeIn: "08:30",
        timeOut: "16:30",
        salary: "85000",
        status: "Confirmed",
        cnic: "35202-3399112-8",
        nadraVerified: true,
        fatherHusbandGuardian: "Farooq Ahmed",
        dob: "1994-12-03",
        gender: "Female",
        phone: "0301-7766004",
        email: "zainab@shauoor.org",
        currentAddress: "Model Town, Lahore",
      },
      {
        code: "EMP-005",
        fullName: "Sajid Mahmood",
        surname: "Rana",
        designation: "Maan Ghar Warden",
        department: "Maan Ghar",
        dateOfJoining: "2026-03-01",
        probationMonths: 3,
        timeIn: "08:00",
        timeOut: "16:00",
        salary: "55000",
        status: "Probation",
        cnic: "35202-9988111-3",
        nadraVerified: false,
        fatherHusbandGuardian: "Rana Ashraf",
        dob: "1996-06-18",
        gender: "Male",
        phone: "0345-9900115",
        email: "sajid@shauoor.org",
        currentAddress: "Township, Lahore",
      },
    ])
    .returning();

  // 14. Attendance, Leaves, Remote Requests
  const todayStr = new Date().toISOString().slice(0, 10);
  await db.insert(attendanceLogs).values([
    { employeeId: insertedEmps[0].id, date: todayStr, status: "Present", officeTimeIn: "09:00", officeTimeOut: "17:30", checkIn: "08:55", checkOut: "17:35", lateMinutes: 0, mode: "office" },
    { employeeId: insertedEmps[1].id, date: todayStr, status: "Present", officeTimeIn: "09:00", officeTimeOut: "17:00", checkIn: "09:02", checkOut: "17:05", lateMinutes: 2, mode: "office" },
    { employeeId: insertedEmps[2].id, date: todayStr, status: "Late", officeTimeIn: "09:00", officeTimeOut: "17:00", checkIn: "09:24", checkOut: "17:15", lateMinutes: 24, mode: "office", remarks: "Traffic on Canal Road" },
    { employeeId: insertedEmps[3].id, date: todayStr, status: "Present", officeTimeIn: "08:30", officeTimeOut: "16:30", checkIn: "08:30", checkOut: "16:30", lateMinutes: 0, mode: "remote", remarks: "Field verification in Kasur" },
    { employeeId: insertedEmps[4].id, date: todayStr, status: "Present", officeTimeIn: "08:00", officeTimeOut: "16:00", checkIn: "07:58", checkOut: "16:00", lateMinutes: 0, mode: "office" },
  ]);

  await db.insert(leaveRequests).values([
    { employeeId: insertedEmps[1].id, leaveType: "Umrah", fromDate: "2026-03-10", toDate: "2026-03-19", days: 10, status: "Approved", reason: "Family Umrah pilgrimage", approvedBy: "Tariq Mehmood" },
    { employeeId: insertedEmps[3].id, leaveType: "Casual", fromDate: "2026-04-22", toDate: "2026-04-23", days: 2, status: "Pending", reason: "Family wedding in Multan" },
  ]);

  await db.insert(remoteWorkRequests).values([
    { employeeId: insertedEmps[3].id, fromDate: todayStr, toDate: todayStr, location: "Kasur Rural Outreach", reason: "Donee family surveys for Orphan Education", status: "Approved", approvedBy: "Bilal Qureshi", approvedAt: new Date() },
  ]);

  // 15. Pakistan Finance Act 2024-25 Tax Slabs (Salaried Individuals)
  await db.insert(taxSlabs).values([
    { fiscalYear: "2024-25", minIncome: "0", maxIncome: "600000", fixedTax: "0", ratePercent: "0", active: true },
    { fiscalYear: "2024-25", minIncome: "600001", maxIncome: "1200000", fixedTax: "0", ratePercent: "5", active: true },
    { fiscalYear: "2024-25", minIncome: "1200001", maxIncome: "2200000", fixedTax: "30000", ratePercent: "15", active: true },
    { fiscalYear: "2024-25", minIncome: "2200001", maxIncome: "3200000", fixedTax: "180000", ratePercent: "25", active: true },
    { fiscalYear: "2024-25", minIncome: "3200001", maxIncome: "4100000", fixedTax: "430000", ratePercent: "30", active: true },
    { fiscalYear: "2024-25", minIncome: "4100001", maxIncome: "999999999", fixedTax: "700000", ratePercent: "35", active: true },
  ]);

  // 16. Advances & Loans (with real posted double-entry voucher!)
  const [advVoucher] = await db
    .insert(vouchers)
    .values({
      voucherNo: "CPV-2026-0001",
      voucherType: "CPV",
      voucherDate: monthsData[5].date,
      narration: "Salary advance approved for Bilal Qureshi",
      totalDebit: "35000.00",
      totalCredit: "35000.00",
      status: "posted",
      sourceModule: "advances",
      createdBy: "Bilal Qureshi",
    })
    .returning();

  await db.insert(voucherLines).values([
    { voucherId: advVoucher.id, lineNo: 1, accountId: accByCode["1200"].id, debit: "35000.00", credit: "0.00", narration: "Staff advance to Bilal Qureshi", costCenterId: ccMap["CC-GEN"].id },
    { voucherId: advVoucher.id, lineNo: 2, accountId: accByCode["1000"].id, debit: "0.00", credit: "35000.00", narration: "Cash paid for staff advance", costCenterId: ccMap["CC-GEN"].id },
  ]);

  await db.insert(employeeAdvances).values({
    employeeId: insertedEmps[2].id,
    advanceType: "Advance for the month",
    monthKey: monthsData[5].date.slice(0, 7),
    amount: "35000",
    reason: "Medical checkup for parents",
    status: "Approved",
    approvedBy: "Tariq Mehmood",
    approvedAt: new Date(),
    voucherId: advVoucher.id,
    voucherNo: advVoucher.voucherNo,
  });

  const [loanVoucher] = await db
    .insert(vouchers)
    .values({
      voucherNo: "BPV-2026-0003",
      voucherType: "BPV",
      voucherDate: monthsData[4].date,
      narration: "Staff loan disbursed to Ayesha Siddiqa",
      totalDebit: "180000.00",
      totalCredit: "180000.00",
      status: "posted",
      sourceModule: "loans",
      createdBy: "Tariq Mehmood",
    })
    .returning();

  await db.insert(voucherLines).values([
    { voucherId: loanVoucher.id, lineNo: 1, accountId: accByCode["1210"].id, debit: "180000.00", credit: "0.00", narration: "Employee loan to Ayesha Siddiqa", costCenterId: ccMap["CC-GEN"].id },
    { voucherId: loanVoucher.id, lineNo: 2, accountId: accByCode["1010"].id, debit: "0.00", credit: "180000.00", narration: "Bank disbursement for employee loan", costCenterId: ccMap["CC-GEN"].id },
  ]);

  await db.insert(employeeLoans).values({
    employeeId: insertedEmps[1].id,
    amount: "180000",
    installments: 12,
    startDate: monthsData[4].date,
    monthlyDeduction: "15000",
    paidAmount: "15000",
    remainingAmount: "165000",
    status: "Active",
    approvedBy: "Tariq Mehmood",
    approvedAt: new Date(),
    voucherId: loanVoucher.id,
    voucherNo: loanVoucher.voucherNo,
  });

  // 17. Seed one Salary Run
  const [salVoucher] = await db
    .insert(vouchers)
    .values({
      voucherNo: "BPV-2026-0004",
      voucherType: "BPV",
      voucherDate: monthsData[4].date,
      narration: `Monthly payroll for ${monthsData[4].date.slice(0, 7)}`,
      totalDebit: "560000.00",
      totalCredit: "560000.00",
      status: "posted",
      sourceModule: "salaries",
      createdBy: "Ayesha Siddiqa",
    })
    .returning();

  await db.insert(voucherLines).values([
    { voucherId: salVoucher.id, lineNo: 1, accountId: accByCode["5100"].id, debit: "560000.00", credit: "0.00", narration: "Staff salaries gross", costCenterId: ccMap["CC-GEN"].id },
    { voucherId: salVoucher.id, lineNo: 2, accountId: accByCode["2300"].id, debit: "0.00", credit: "24500.00", narration: "Income tax withheld", costCenterId: ccMap["CC-GEN"].id },
    { voucherId: salVoucher.id, lineNo: 3, accountId: accByCode["1210"].id, debit: "0.00", credit: "15000.00", narration: "Loan installment recovery", costCenterId: ccMap["CC-GEN"].id },
    { voucherId: salVoucher.id, lineNo: 4, accountId: accByCode["1010"].id, debit: "0.00", credit: "520500.00", narration: "Net salary bank transfer", costCenterId: ccMap["CC-GEN"].id },
  ]);

  const [sRun] = await db
    .insert(salaryRuns)
    .values({
      monthKey: monthsData[4].date.slice(0, 7),
      monthLabel: "Last Month Payroll",
      totalGross: "560000",
      totalTax: "24500",
      totalDeductions: "15000",
      totalNet: "520500",
      employeeCount: 5,
      status: "Posted",
      voucherId: salVoucher.id,
      createdBy: "Ayesha Siddiqa",
    })
    .returning();

  for (const emp of insertedEmps) {
    const basic = Number(emp.salary);
    const tax = emp.id === insertedEmps[0].id ? 15000 : emp.id === insertedEmps[1].id ? 7000 : 2500;
    const loanDed = emp.id === insertedEmps[1].id ? 15000 : 0;
    await db.insert(salarySlips).values({
      runId: sRun.id,
      employeeId: emp.id,
      basicSalary: basic.toFixed(2),
      allowances: "0",
      otherDeductions: "0",
      otherDeductionDesc: "",
      taxAmount: tax.toFixed(2),
      loanDeduction: loanDed.toFixed(2),
      advanceDeduction: "0",
      grossSalary: basic.toFixed(2),
      netSalary: (basic - tax - loanDed).toFixed(2),
      status: "Paid",
    });
  }

  // 18. Vendors
  await db.insert(vendors).values([
    { name: "Madina Flour & Ration Mills", vendorType: "Supplier", ntn: "4412009-1", phone: "042-37721100", email: "sales@madinamills.pk", address: "Badami Bagh, Lahore", cityId: cityLhr.id, openingBalance: "45000", active: true },
    { name: "Pak Solar Drilling Co.", vendorType: "Contractor", ntn: "5589102-3", phone: "0300-2211445", email: "info@paksolar.pk", address: "Korangi Industrial Area, Karachi", cityId: cityKhi.id, openingBalance: "120000", active: true },
    { name: "Shifa Diagnostic Pharmacy", vendorType: "Service", ntn: "8819201-5", phone: "042-35869900", email: "billing@shifapharm.pk", address: "Jail Road, Lahore", cityId: cityLhr.id, openingBalance: "0", active: true },
  ]);

  // 19. Volunteers (including demo portal volunteer)
  const insertedVols = await db
    .insert(volunteers)
    .values([
      {
        fullName: "Hassan Raza",
        email: "volunteer@demo.org",
        passwordHash: hashPassword("vol123"),
        phone: "0300-9911223",
        city: "Lahore",
        volunteerType: "Social Worker",
        skills: "First Aid, Community Surveys, Ration Logistics",
        active: true,
      },
      {
        fullName: "Amna Khalid",
        email: "amna.vol@mail.pk",
        passwordHash: hashPassword("vol123"),
        phone: "0322-4433112",
        city: "Lahore",
        volunteerType: "Student",
        skills: "Teaching Orphans, Social Media Documentation",
        active: true,
      },
      {
        fullName: "Dr. Kashif Mahmood",
        email: "kashif.md@mail.pk",
        passwordHash: hashPassword("vol123"),
        phone: "0333-1122990",
        city: "Karachi",
        volunteerType: "Professional",
        skills: "Medical Camp Physician, Trauma Care",
        active: true,
      },
    ])
    .returning();

  // 20. Missions + Assignments + Results
  const insertedMissions = await db
    .insert(missions)
    .values([
      {
        title: "Kasur Emergency Ration & Blankets Drive",
        missionType: "Food Drive",
        urgency: "Critical",
        status: "Active",
        missionDate: todayStr,
        dueDate: "2026-05-15",
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaText: "Kasur Border Settlements",
        maxHelpers: 12,
        shareOnWebsite: true,
        description: "Distribute 300 family ration bags and winter blankets to displaced families near Kasur riverbank.",
        notes: "Report at Gulberg HQ by 07:30 AM with CNIC and volunteer vest.",
        createdBy: "Zainab Farooq",
      },
      {
        title: "Tharparkar Solar Clean Water Installation",
        missionType: "Relief",
        urgency: "High",
        status: "Active",
        missionDate: todayStr,
        dueDate: "2026-05-25",
        countryId: pk.id,
        provinceId: sindh.id,
        districtId: distKhi.id,
        cityId: cityKhi.id,
        areaText: "Cluster 4 Village Well Site",
        maxHelpers: 8,
        shareOnWebsite: true,
        description: "Community hygiene awareness and commissioning of solar water filtration hand pump.",
        notes: "Technical team and water testing kit packed.",
        createdBy: "Zainab Farooq",
      },
      {
        title: "Maan Ghar Senior Health & Eye Camp",
        missionType: "Elderly Care",
        urgency: "Medium",
        status: "Completed",
        missionDate: monthsData[4].date,
        dueDate: monthsData[4].date,
        countryId: pk.id,
        provinceId: punjab.id,
        districtId: distLhr.id,
        cityId: cityLhr.id,
        areaText: "Gulberg III Maan Ghar Campus",
        maxHelpers: 6,
        shareOnWebsite: true,
        description: "Full ophthalmology screening, reading glasses, and blood sugar diagnostics for 45 mothers.",
        notes: "Completed with 14 cataract surgery referrals sponsored.",
        createdBy: "Tariq Mehmood",
      },
    ])
    .returning();

  await db.insert(missionAssignments).values([
    { missionId: insertedMissions[0].id, volunteerId: insertedVols[0].id, note: "Team Lead for vehicle 1", status: "Assigned" },
    { missionId: insertedMissions[0].id, volunteerId: insertedVols[1].id, note: "Beneficiary registration desk", status: "Assigned" },
    { missionId: insertedMissions[2].id, volunteerId: insertedVols[0].id, note: "Coordinated pharmacy desk", status: "Completed" },
  ]);

  await db.insert(missionResults).values([
    {
      missionId: insertedMissions[2].id,
      volunteerId: insertedVols[0].id,
      outcome: "success",
      feedback: "All 45 mothers screened smoothly; 38 received prescription glasses and 14 scheduled for free cataract surgery.",
      location: "Gulberg III, Lahore",
      shareOnWebsite: true,
      mediaUrls: ["/images/campaign-maanghar.png"],
    },
  ]);

  // 21. Posts & Stories
  await db.insert(posts).values([
    {
      title: "Inside Maan Ghar: Restoring Dignity to Forgotten Mothers",
      slug: "inside-maan-ghar-restoring-dignity",
      category: "Story",
      excerpt: "How a quiet house in Gulberg became a sunlit sanctuary of warm meals, care, and family for 45 elderly mothers.",
      body: "Every morning at Maan Ghar begins with fresh tea in the sunlit courtyard and gentle check-ins from our resident nursing team. Many mothers arrived feeling invisible to the world; today they mentor orphan girls who visit on weekends, forming an intergenerational bond of hope.",
      coverImage: "/images/campaign-maanghar.png",
      author: "Zainab Farooq",
      published: true,
      publishedAt: monthsData[4].date,
    },
    {
      title: "300 Families Receive Clean Drinking Water in Cluster 4",
      slug: "clean-drinking-water-cluster-4",
      category: "Update",
      excerpt: "Our newest solar-powered water filtration station eliminates a 4-kilometer daily walk for village mothers and daughters.",
      body: "Water-borne illnesses drop dramatically when clean water is steps away. Thanks to corporate & individual donors, Cluster 4 now draws 4,000 liters of crystal-clear filtered water daily using zero grid electricity.",
      coverImage: "/images/campaign-water.png",
      author: "Field Engineering Desk",
      published: true,
      publishedAt: monthsData[5].date,
    },
    {
      title: "Why Radical Financial Transparency Matters in Philanthropy",
      slug: "radical-financial-transparency-in-philanthropy",
      category: "Column",
      excerpt: "Every single rupee entrusted to Shauoor Welfare Society flows through a double-entry general ledger audited down to the beneficiary receipt.",
      body: "Trust is built when donors can trace their contribution from receipt voucher to disbursement batch and field impact media. Our live Transparency Ledger publishes real-time Income & Expenditure and Balance Sheet figures directly from accounting entries.",
      coverImage: "/images/hero-welfare.png",
      author: "Ayesha Siddiqa, ACCA",
      published: true,
      publishedAt: monthsData[3].date,
    },
  ]);

  // 22. Media Assets + Donor Impact Links
  const insertedMedia = await db
    .insert(mediaAssets)
    .values([
      {
        title: "Amina Bibi Monthly Ration & Sewing Machine Delivery",
        fileName: "amina-bibi-impact.png",
        url: "/images/hero-welfare.png",
        mediaType: "image",
        linkType: "Donee",
        linkId: insertedDonees[0].id,
        linkLabel: "Amina Bibi (Widow Support)",
        caption: "Monthly grocery ration bag and tailoring supplies handed over in Lahore.",
        uploadedBy: "Zainab Farooq",
      },
      {
        title: "Zainab & Fatima New School Uniforms & Textbooks",
        fileName: "orphan-school-impact.png",
        url: "/images/campaign-education.png",
        mediaType: "image",
        linkType: "Donee",
        linkId: insertedDonees[1].id,
        linkLabel: "Zainab & Fatima (Orphan Education)",
        caption: "Both sisters thriving in Grade 5 & Grade 7 with 100% tuition coverage.",
        uploadedBy: "Zainab Farooq",
      },
      {
        title: "Maan Ghar Courtyard Morning Care",
        fileName: "maanghar-courtyard.png",
        url: "/images/campaign-maanghar.png",
        mediaType: "image",
        linkType: "Campaign",
        linkId: insertedCampaigns[0].id,
        linkLabel: "Maan Ghar (Mother's Home)",
        caption: "Morning wellness circle at Maan Ghar shelter home.",
        uploadedBy: "Tariq Mehmood",
      },
      {
        title: "Cluster 4 Solar Water Well Commissioning",
        fileName: "water-well-sindh.png",
        url: "/images/campaign-water.png",
        mediaType: "image",
        linkType: "Donee",
        linkId: insertedDonees[5].id,
        linkLabel: "Tharparkar Village Cluster 4",
        caption: "Clean solar water pump running at full capacity for 45 households.",
        uploadedBy: "Field Team",
      },
    ])
    .returning();

  await db.insert(donorImpactLinks).values([
    { donorId: insertedDonors[0].id, doneeId: insertedDonees[0].id, receiptId: createdReceipts[0].id, mediaAssetId: insertedMedia[0].id, note: "Supported via monthly widow ration sponsorship" },
    { donorId: insertedDonors[0].id, doneeId: insertedDonees[4].id, receiptId: createdReceipts[5].id, mediaAssetId: insertedMedia[1].id, note: "Supported via student tuition scholarship" },
    { donorId: insertedDonors[1].id, doneeId: insertedDonees[5].id, receiptId: createdReceipts[1].id, mediaAssetId: insertedMedia[3].id, note: "Corporate solar water well grant" },
  ]);

  // 23. Site Pages (About)
  await db.insert(sitePages).values({
    slug: "about",
    title: "About Shauoor Welfare Society",
    subtitle: "Empowering Widows, Orphans, Elderly Mothers & Communities Across Pakistan Since 2019",
    body: {
      mission: "To uplift vulnerable families out of systemic poverty through transparent welfare stipends, orphan education, dignified elder care at Maan Ghar, emergency medical relief, and clean water infrastructure.",
      vision: "A compassionate Pakistan where no elderly mother sleeps hungry, no orphan leaves school due to poverty, and every charitable rupee is accounted for with institutional precision.",
      history: "Founded in 2019 in Lahore by civic volunteers and finance professionals, Shauoor Welfare Society began with 20 weekly food parcels outside public hospitals. Today it operates Maan Ghar residential shelter, 8 nationwide welfare programs, and a full double-entry audited NGO ERP giving donors complete visibility into every rupee.",
      values: [
        "100% Double-Entry Financial Transparency",
        "Dignity First — Never Compromise Beneficiary Privacy",
        "Zero Overhead on Restricted Zakat Funds",
        "Community-Driven Rapid Field Response",
      ],
    },
  });

  // 24. Initial Audit Log
  await db.insert(auditLogs).values({
    userId: adminUser.id,
    userName: "Tariq Mehmood",
    module: "system",
    action: "seed",
    recordId: "init",
    summary: "Initialized Shauoor Welfare Society ERP database with demo data",
    changes: { status: { old: null, new: "Seeded" } },
  });
}

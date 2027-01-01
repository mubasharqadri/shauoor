import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// 1. Companies
export const companies = pgTable(
  "companies",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    tagline: text("tagline").default(""),
    email: text("email").default(""),
    phone: text("phone").default(""),
    address: text("address").default(""),
    city: text("city").default(""),
    country: text("country").default("Pakistan"),
    regNo: text("reg_no").default(""),
    ntn: text("ntn").default(""),
    logoUrl: text("logo_url").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_companies_name").on(t.name)]
);

// 2. Countries
export const countries = pgTable(
  "countries",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    isoCode: text("iso_code").default(""),
    phoneCode: text("phone_code").default(""),
  },
  (t) => [index("idx_countries_name").on(t.name)]
);

// 3. Provinces
export const provinces = pgTable(
  "provinces",
  {
    id: serial("id").primaryKey(),
    countryId: integer("country_id")
      .references(() => countries.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
  },
  (t) => [
    index("idx_provinces_country").on(t.countryId),
    index("idx_provinces_name").on(t.name),
  ]
);

// 4. Districts
export const districts = pgTable(
  "districts",
  {
    id: serial("id").primaryKey(),
    provinceId: integer("province_id")
      .references(() => provinces.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
  },
  (t) => [
    index("idx_districts_province").on(t.provinceId),
    index("idx_districts_name").on(t.name),
  ]
);

// 5. Cities
export const cities = pgTable(
  "cities",
  {
    id: serial("id").primaryKey(),
    districtId: integer("district_id")
      .references(() => districts.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
  },
  (t) => [
    index("idx_cities_district").on(t.districtId),
    index("idx_cities_name").on(t.name),
  ]
);

// 6. Areas
export const areas = pgTable(
  "areas",
  {
    id: serial("id").primaryKey(),
    cityId: integer("city_id")
      .references(() => cities.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
  },
  (t) => [
    index("idx_areas_city").on(t.cityId),
    index("idx_areas_name").on(t.name),
  ]
);

// 7. Cost Centers (Funds / Programs)
export const costCenters = pgTable(
  "cost_centers",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description").default(""),
    active: boolean("active").default(true).notNull(),
  },
  (t) => [
    uniqueIndex("idx_cost_centers_code").on(t.code),
    index("idx_cost_centers_active").on(t.active),
  ]
);

// 8. Roles
export const roles = pgTable(
  "roles",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").default(""),
    permissions: jsonb("permissions").$type<string[]>().default([]).notNull(),
    isSystem: boolean("is_system").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_roles_name").on(t.name)]
);

// 9. Users
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    roleId: integer("role_id").references(() => roles.id, { onDelete: "set null" }),
    active: boolean("active").default(true).notNull(),
    lastLogin: timestamp("last_login"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_users_email").on(t.email),
    index("idx_users_role").on(t.roleId),
  ]
);

// 10. Audit Logs
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id"),
    userName: text("user_name").default("System"),
    module: text("module").notNull(),
    action: text("action").notNull(),
    recordId: text("record_id").default(""),
    summary: text("summary").default(""),
    changes: jsonb("changes").$type<Record<string, { old: unknown; new: unknown }>>().default({}),
    ipAddress: text("ip_address").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_audit_module").on(t.module),
    index("idx_audit_action").on(t.action),
    index("idx_audit_user").on(t.userId),
    index("idx_audit_created").on(t.createdAt),
  ]
);

// 11. Donors
export const donors = pgTable(
  "donors",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    donorType: text("donor_type").default("Individual").notNull(),
    pictureUrl: text("picture_url").default(""),
    cnic: text("cnic").default(""),
    guardianName: text("guardian_name").default(""),
    gender: text("gender").default("Male"),
    dob: text("dob").default(""),
    occupation: text("occupation").default(""),
    nationality: text("nationality").default("Pakistani"),
    religion: text("religion").default("Islam"),
    bloodGroup: text("blood_group").default(""),
    membershipNo: text("membership_no").default(""),
    membershipDate: text("membership_date").default(""),
    registeredNo: text("registered_no").default(""),
    ntn: text("ntn").default(""),
    stn: text("stn").default(""),
    countryId: integer("country_id").references(() => countries.id, { onDelete: "set null" }),
    provinceId: integer("province_id").references(() => provinces.id, { onDelete: "set null" }),
    districtId: integer("district_id").references(() => districts.id, { onDelete: "set null" }),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    areaId: integer("area_id").references(() => areas.id, { onDelete: "set null" }),
    contactPerson: text("contact_person").default(""),
    phone: text("phone").default(""),
    mobile: text("mobile").default(""),
    email: text("email").default(""),
    address: text("address").default(""),
    permanentAddress: text("permanent_address").default(""),
    supportType: text("support_type").default("Monthly"),
    supportThrough: text("support_through").default("Bank"),
    introducer: text("introducer").default(""),
    anonymous: boolean("anonymous").default(false).notNull(),
    destituteName: text("destitute_name").default(""),
    destituteAddress: text("destitute_address").default(""),
    destituteContact: text("destitute_contact").default(""),
    portalEmail: text("portal_email").default(""),
    passwordHash: text("password_hash").default(""),
    portalActive: boolean("portal_active").default(false).notNull(),
    remarks: text("remarks").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_donors_name").on(t.name),
    index("idx_donors_membership").on(t.membershipNo),
    index("idx_donors_city").on(t.cityId),
    index("idx_donors_area").on(t.areaId),
    index("idx_donors_portal_email").on(t.portalEmail),
  ]
);

// 12. Donees
export const donees = pgTable(
  "donees",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    doneeType: text("donee_type").default("Family").notNull(),
    category: text("category").default("Widow").notNull(),
    problemType: text("problem_type").default("Poverty").notNull(),
    status: text("status").default("Active").notNull(),
    pictureUrl: text("picture_url").default(""),
    cnic: text("cnic").default(""),
    guardianName: text("guardian_name").default(""),
    gender: text("gender").default("Female"),
    dob: text("dob").default(""),
    religion: text("religion").default("Islam"),
    nationality: text("nationality").default("Pakistani"),
    qualification: text("qualification").default("Primary"),
    occupation: text("occupation").default("Homemaker"),
    contactPerson: text("contact_person").default(""),
    phone: text("phone").default(""),
    mobile: text("mobile").default(""),
    email: text("email").default(""),
    countryId: integer("country_id").references(() => countries.id, { onDelete: "set null" }),
    provinceId: integer("province_id").references(() => provinces.id, { onDelete: "set null" }),
    districtId: integer("district_id").references(() => districts.id, { onDelete: "set null" }),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    areaId: integer("area_id").references(() => areas.id, { onDelete: "set null" }),
    address: text("address").default(""),
    stn: text("stn").default(""),
    ntn: text("ntn").default(""),
    membershipNo: text("membership_no").default(""),
    membershipDate: text("membership_date").default(""),
    registeredNo: text("registered_no").default(""),
    homeStatus: text("home_status").default("Rented"),
    familyMembers: integer("family_members").default(1),
    menMembers: integer("men_members").default(0),
    womenMembers: integer("women_members").default(1),
    boyMembers: integer("boy_members").default(0),
    girlMembers: integer("girl_members").default(0),
    familyIncome: numeric("family_income", { precision: 12, scale: 2 }).default("0"),
    personalIncome: numeric("personal_income", { precision: 12, scale: 2 }).default("0"),
    workAbility: text("work_ability").default("Partial"),
    caseHistory: text("case_history").default(""),
    introducer: text("introducer").default(""),
    introducerPhone: text("introducer_phone").default(""),
    caseCoordinator: text("case_coordinator").default(""),
    caseCoordinatorId: integer("case_coordinator_id"),
    accountTitle: text("account_title").default(""),
    accountNo: text("account_no").default(""),
    bankName: text("bank_name").default(""),
    remarks: text("remarks").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_donees_name").on(t.name),
    index("idx_donees_status").on(t.status),
    index("idx_donees_category").on(t.category),
    index("idx_donees_city").on(t.cityId),
  ]
);

// 28b. Case Coordinators (field officers who own beneficiary cases)
export const caseCoordinators = pgTable(
  "case_coordinators",
  {
    id: serial("id").primaryKey(),
    code: text("code").default(""),
    name: text("name").notNull(),
    designation: text("designation").default(""),
    phone: text("phone").default(""),
    mobile: text("mobile").default(""),
    email: text("email").default(""),
    cnic: text("cnic").default(""),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    address: text("address").default(""),
    active: boolean("active").default(true).notNull(),
    remarks: text("remarks").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_case_coordinators_name").on(t.name),
    index("idx_case_coordinators_active").on(t.active),
  ]
);

// 29. Chart of Accounts (placed early for FK references)
export const accounts = pgTable(
  "accounts",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull(), // Asset | Liability | Income | Expense | Equity
    openingBalance: numeric("opening_balance", { precision: 14, scale: 2 }).default("0").notNull(),
    active: boolean("active").default(true).notNull(),
    isControl: boolean("is_control").default(false).notNull(),
    partnerClass: text("partner_class").default(""), // donor | donee | vendor | ""
    description: text("description").default(""),
  },
  (t) => [
    uniqueIndex("idx_accounts_code").on(t.code),
    index("idx_accounts_type").on(t.type),
    index("idx_accounts_partner_class").on(t.partnerClass),
  ]
);

// 30. Vouchers
export const vouchers = pgTable(
  "vouchers",
  {
    id: serial("id").primaryKey(),
    voucherNo: text("voucher_no").notNull(),
    voucherType: text("voucher_type").notNull(), // CRV | CPV | BRV | BPV | JV | CV
    voucherDate: text("voucher_date").notNull(),
    narration: text("narration").default(""),
    totalDebit: numeric("total_debit", { precision: 14, scale: 2 }).default("0").notNull(),
    totalCredit: numeric("total_credit", { precision: 14, scale: 2 }).default("0").notNull(),
    status: text("status").default("posted").notNull(), // posted | cancelled
    sourceModule: text("source_module").default("accounting"),
    sourceId: integer("source_id"),
    createdBy: text("created_by").default("System"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_vouchers_no").on(t.voucherNo),
    index("idx_vouchers_date").on(t.voucherDate),
    index("idx_vouchers_type").on(t.voucherType),
    index("idx_vouchers_status").on(t.status),
  ]
);

// 31. Voucher Lines
export const voucherLines = pgTable(
  "voucher_lines",
  {
    id: serial("id").primaryKey(),
    voucherId: integer("voucher_id")
      .references(() => vouchers.id, { onDelete: "cascade" })
      .notNull(),
    lineNo: integer("line_no").default(1).notNull(),
    accountId: integer("account_id")
      .references(() => accounts.id, { onDelete: "restrict" })
      .notNull(),
    debit: numeric("debit", { precision: 14, scale: 2 }).default("0").notNull(),
    credit: numeric("credit", { precision: 14, scale: 2 }).default("0").notNull(),
    narration: text("narration").default(""),
    partnerType: text("partner_type").default(""), // donor | donee | vendor | ""
    partnerId: integer("partner_id"),
    partnerName: text("partner_name").default(""),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
  },
  (t) => [
    index("idx_vlines_voucher").on(t.voucherId),
    index("idx_vlines_account").on(t.accountId),
    index("idx_vlines_partner").on(t.partnerType, t.partnerId),
    index("idx_vlines_cost_center").on(t.costCenterId),
  ]
);

// 32. Voucher Analytical Lines
export const voucherAnalyticalLines = pgTable(
  "voucher_analytical_lines",
  {
    id: serial("id").primaryKey(),
    voucherLineId: integer("voucher_line_id")
      .references(() => voucherLines.id, { onDelete: "cascade" })
      .notNull(),
    costCenterId: integer("cost_center_id")
      .references(() => costCenters.id, { onDelete: "cascade" })
      .notNull(),
    percentage: numeric("percentage", { precision: 5, scale: 2 }).default("100").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
  },
  (t) => [
    index("idx_vanal_vline").on(t.voucherLineId),
    index("idx_vanal_cc").on(t.costCenterId),
  ]
);

// 13. Donation Receipts
export const donationReceipts = pgTable(
  "donation_receipts",
  {
    id: serial("id").primaryKey(),
    receiptNo: text("receipt_no").notNull(),
    receiptDate: text("receipt_date").notNull(),
    donationDate: text("donation_date").notNull(),
    donorId: integer("donor_id")
      .references(() => donors.id, { onDelete: "restrict" })
      .notNull(),
    restrictFund: boolean("restrict_fund").default(false).notNull(),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
    instrumentNo: text("instrument_no").default(""),
    instrumentDate: text("instrument_date").default(""),
    voucherType: text("voucher_type").default("BRV").notNull(),
    voucherId: integer("voucher_id").references(() => vouchers.id, { onDelete: "set null" }),
    voucherNo: text("voucher_no").default(""),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    /** Program (beneficiary support) or NGO Operations (core running cost). */
    purpose: text("purpose").default("Program").notNull(),
    /** Share of the donation kept for the NGO's own running costs (0–100). */
    adminSharePercent: numeric("admin_share_percent", { precision: 5, scale: 2 })
      .default("0")
      .notNull(),
    /** `totalAmount × adminSharePercent ÷ 100`, rounded to 2 decimals. */
    adminShareAmount: numeric("admin_share_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    /** `totalAmount − adminShareAmount` — the money that reaches beneficiaries. */
    programAmount: numeric("program_amount", { precision: 14, scale: 2 })
      .default("0")
      .notNull(),
    remarks: text("remarks").default(""),
    status: text("status").default("active").notNull(), // active | cancelled
    createdBy: text("created_by").default("System"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_receipts_no").on(t.receiptNo),
    index("idx_receipts_donor").on(t.donorId),
    index("idx_receipts_date").on(t.receiptDate),
    index("idx_receipts_status").on(t.status),
  ]
);

// 14. Donation Receipt Lines
export const donationReceiptLines = pgTable(
  "donation_receipt_lines",
  {
    id: serial("id").primaryKey(),
    receiptId: integer("receipt_id")
      .references(() => donationReceipts.id, { onDelete: "cascade" })
      .notNull(),
    serialNo: integer("serial_no").default(1).notNull(),
    doneeId: integer("donee_id").references(() => donees.id, { onDelete: "set null" }),
    category: text("category").default("General Relief"),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
    fromDate: text("from_date").notNull(),
    toDate: text("to_date").notNull(),
    remarks: text("remarks").default(""),
  },
  (t) => [
    index("idx_rlines_receipt").on(t.receiptId),
    index("idx_rlines_donee").on(t.doneeId),
    index("idx_rlines_cc").on(t.costCenterId),
  ]
);

// 15. Donation Distributions (month-wise split)
export const donationDistributions = pgTable(
  "donation_distributions",
  {
    id: serial("id").primaryKey(),
    receiptId: integer("receipt_id")
      .references(() => donationReceipts.id, { onDelete: "cascade" })
      .notNull(),
    receiptLineId: integer("receipt_line_id")
      .references(() => donationReceiptLines.id, { onDelete: "cascade" })
      .notNull(),
    donorId: integer("donor_id")
      .references(() => donors.id, { onDelete: "cascade" })
      .notNull(),
    doneeId: integer("donee_id").references(() => donees.id, { onDelete: "set null" }),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
    monthKey: text("month_key").notNull(), // YYYY-MM
    monthLabel: text("month_label").notNull(), // e.g. Jan 2025
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
    disbursedAmount: numeric("disbursed_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  },
  (t) => [
    index("idx_dist_receipt").on(t.receiptId),
    index("idx_dist_donor").on(t.donorId),
    index("idx_dist_donee").on(t.doneeId),
    index("idx_dist_month").on(t.monthKey),
  ]
);

// 16. Disbursement Batches
export const disbursementBatches = pgTable(
  "disbursement_batches",
  {
    id: serial("id").primaryKey(),
    batchNo: text("batch_no").notNull(),
    title: text("title").notNull(),
    batchDate: text("batch_date").notNull(),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
    voucherType: text("voucher_type").default("CPV").notNull(),
    voucherId: integer("voucher_id").references(() => vouchers.id, { onDelete: "set null" }),
    voucherNo: text("voucher_no").default(""),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    notes: text("notes").default(""),
    status: text("status").default("draft").notNull(), // draft | approved | paid | cancelled
    generatedBy: text("generated_by").default("System"),
    generatedAt: timestamp("generated_at").defaultNow(),
    approvedBy: text("approved_by").default(""),
    approvedAt: timestamp("approved_at"),
    proceededBy: text("proceeded_by").default(""),
    proceededAt: timestamp("proceeded_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_disb_batch_no").on(t.batchNo),
    index("idx_disb_status").on(t.status),
    index("idx_disb_date").on(t.batchDate),
  ]
);

// 17. Disbursement Lines
export const disbursementLines = pgTable(
  "disbursement_lines",
  {
    id: serial("id").primaryKey(),
    batchId: integer("batch_id")
      .references(() => disbursementBatches.id, { onDelete: "cascade" })
      .notNull(),
    receiptId: integer("receipt_id").references(() => donationReceipts.id, { onDelete: "set null" }),
    receiptLineId: integer("receipt_line_id").references(() => donationReceiptLines.id, { onDelete: "set null" }),
    receiptNo: text("receipt_no").default(""),
    receiptSerial: integer("receipt_serial").default(1),
    receiptDate: text("receipt_date").default(""),
    donorId: integer("donor_id").references(() => donors.id, { onDelete: "set null" }),
    donorName: text("donor_name").default(""),
    doneeId: integer("donee_id").references(() => donees.id, { onDelete: "set null" }),
    doneeName: text("donee_name").default(""),
    doneeCategory: text("donee_category").default(""),
    costCenterId: integer("cost_center_id").references(() => costCenters.id, { onDelete: "set null" }),
    programName: text("program_name").default(""),
    instrumentNo: text("instrument_no").default(""),
    instrumentDate: text("instrument_date").default(""),
    /** Month this payment settles (`YYYY-MM`, from the receipt's schedule). */
    monthKey: text("month_key").default(""),
    paidAmount: numeric("paid_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    remarks: text("remarks").default(""),
  },
  (t) => [
    index("idx_dlines_batch").on(t.batchId),
    index("idx_dlines_donee").on(t.doneeId),
    index("idx_dlines_donor").on(t.donorId),
    index("idx_dlines_month").on(t.monthKey),
  ]
);

// 18. Campaigns
export const campaigns = pgTable(
  "campaigns",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: text("type").default("Event").notNull(), // SMS | Email | WhatsApp | Event | Social
    status: text("status").default("Active").notNull(), // Planned | Active | Completed
    startDate: text("start_date").default(""),
    endDate: text("end_date").default(""),
    targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    raisedAmount: numeric("raised_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    description: text("description").default(""),
    coverImage: text("cover_image").default(""),
    featured: boolean("featured").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_campaigns_slug").on(t.slug),
    index("idx_campaigns_status").on(t.status),
  ]
);

// 19. Leads
export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").default(""),
    email: text("email").default(""),
    source: text("source").default("Website").notNull(),
    stage: text("stage").default("New").notNull(), // New | Contacted | Qualified | Converted | Lost
    campaignId: integer("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
    assignedTo: integer("assigned_to").references(() => users.id, { onDelete: "set null" }),
    notes: text("notes").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_leads_stage").on(t.stage),
    index("idx_leads_campaign").on(t.campaignId),
    index("idx_leads_assigned").on(t.assignedTo),
  ]
);

// 20. Employees
export const employees = pgTable(
  "employees",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    fullName: text("full_name").notNull(),
    surname: text("surname").default(""),
    designation: text("designation").notNull(),
    previousDesignation: text("previous_designation").default(""),
    department: text("department").notNull(),
    transferredFrom: text("transferred_from").default(""),
    dateOfJoining: text("date_of_joining").notNull(),
    probationMonths: integer("probation_months").default(3).notNull(),
    timeIn: text("time_in").default("09:00").notNull(),
    timeOut: text("time_out").default("17:00").notNull(),
    salary: numeric("salary", { precision: 12, scale: 2 }).default("0").notNull(),
    commissionHonor: numeric("commission_honor", { precision: 12, scale: 2 }).default("0").notNull(),
    status: text("status").default("Active").notNull(), // Probation | Confirmed | Active | Resigned | Terminated
    resignDate: text("resign_date").default(""),
    resignReason: text("resign_reason").default(""),
    rejoinDate: text("rejoin_date").default(""),
    rejoinReason: text("rejoin_reason").default(""),
    cnic: text("cnic").default(""),
    nadraVerified: boolean("nadra_verified").default(false).notNull(),
    fatherHusbandGuardian: text("father_husband_guardian").default(""),
    dob: text("dob").default(""),
    gender: text("gender").default("Male"),
    phone: text("phone").default(""),
    email: text("email").default(""),
    currentAddress: text("current_address").default(""),
    permanentAddress: text("permanent_address").default(""),
    photoUrl: text("photo_url").default(""),
    paymentMode: text("payment_mode").default("cash").notNull(), // cash | bank
    bankName: text("bank_name").default(""),
    bankBranch: text("bank_branch").default(""),
    bankAccountTitle: text("bank_account_title").default(""),
    bankAccountNo: text("bank_account_no").default(""),
    resignHistory: jsonb("resign_history").$type<Array<Record<string, string>>>().default([]),
    qualifications: jsonb("qualifications").$type<Array<Record<string, string>>>().default([]),
    experience: jsonb("experience").$type<Array<Record<string, string>>>().default([]),
    family: jsonb("family").$type<Array<Record<string, string>>>().default([]),
    salaryHistory: jsonb("salary_history").$type<Array<Record<string, string>>>().default([]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_employees_code").on(t.code),
    index("idx_employees_dept").on(t.department),
    index("idx_employees_status").on(t.status),
  ]
);

// 21. Attendance Logs
export const attendanceLogs = pgTable(
  "attendance_logs",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    date: text("date").notNull(),
    status: text("status").default("Present").notNull(), // Present | Absent | Leave | Late | Half-Day
    officeTimeIn: text("office_time_in").default("09:00"),
    officeTimeOut: text("office_time_out").default("17:00"),
    checkIn: text("check_in").default(""),
    checkOut: text("check_out").default(""),
    lateMinutes: integer("late_minutes").default(0).notNull(),
    mode: text("mode").default("office").notNull(), // office | remote
    remarks: text("remarks").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_attendance_emp").on(t.employeeId),
    index("idx_attendance_date").on(t.date),
  ]
);

// 22. Remote Work Requests
export const remoteWorkRequests = pgTable(
  "remote_work_requests",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    fromDate: text("from_date").notNull(),
    toDate: text("to_date").notNull(),
    location: text("location").default(""),
    reason: text("reason").default(""),
    status: text("status").default("Pending").notNull(), // Pending | Approved | Rejected
    approvedBy: text("approved_by").default(""),
    approvedAt: timestamp("approved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_remote_emp").on(t.employeeId),
    index("idx_remote_status").on(t.status),
  ]
);

// 23. Leave Requests
export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    leaveType: text("leave_type").default("Casual").notNull(),
    fromDate: text("from_date").notNull(),
    toDate: text("to_date").notNull(),
    days: integer("days").default(1).notNull(),
    status: text("status").default("Pending").notNull(), // Pending | Approved | Rejected
    reason: text("reason").default(""),
    approvedBy: text("approved_by").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_leaves_emp").on(t.employeeId),
    index("idx_leaves_status").on(t.status),
  ]
);

// 24. Tax Slabs (Finance Act 2024-25 Pakistan)
export const taxSlabs = pgTable(
  "tax_slabs",
  {
    id: serial("id").primaryKey(),
    fiscalYear: text("fiscal_year").default("2024-25").notNull(),
    minIncome: numeric("min_income", { precision: 14, scale: 2 }).default("0").notNull(),
    maxIncome: numeric("max_income", { precision: 14, scale: 2 }).default("0").notNull(),
    fixedTax: numeric("fixed_tax", { precision: 14, scale: 2 }).default("0").notNull(),
    ratePercent: numeric("rate_percent", { precision: 5, scale: 2 }).default("0").notNull(),
    active: boolean("active").default(true).notNull(),
  },
  (t) => [index("idx_tax_slabs_fy").on(t.fiscalYear)]
);

// 25. Salary Runs
export const salaryRuns = pgTable(
  "salary_runs",
  {
    id: serial("id").primaryKey(),
    monthKey: text("month_key").notNull(), // YYYY-MM
    monthLabel: text("month_label").notNull(),
    totalGross: numeric("total_gross", { precision: 14, scale: 2 }).default("0").notNull(),
    totalTax: numeric("total_tax", { precision: 14, scale: 2 }).default("0").notNull(),
    totalDeductions: numeric("total_deductions", { precision: 14, scale: 2 }).default("0").notNull(),
    totalNet: numeric("total_net", { precision: 14, scale: 2 }).default("0").notNull(),
    employeeCount: integer("employee_count").default(0).notNull(),
    status: text("status").default("Posted").notNull(),
    voucherId: integer("voucher_id").references(() => vouchers.id, { onDelete: "set null" }),
    createdBy: text("created_by").default("System"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_salary_runs_month").on(t.monthKey)]
);

// 26. Salary Slips
export const salarySlips = pgTable(
  "salary_slips",
  {
    id: serial("id").primaryKey(),
    runId: integer("run_id")
      .references(() => salaryRuns.id, { onDelete: "cascade" })
      .notNull(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).default("0").notNull(),
    allowances: numeric("allowances", { precision: 12, scale: 2 }).default("0").notNull(),
    otherDeductions: numeric("other_deductions", { precision: 12, scale: 2 }).default("0").notNull(),
    otherDeductionDesc: text("other_deduction_desc").default(""),
    taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    loanDeduction: numeric("loan_deduction", { precision: 12, scale: 2 }).default("0").notNull(),
    advanceDeduction: numeric("advance_deduction", { precision: 12, scale: 2 }).default("0").notNull(),
    grossSalary: numeric("gross_salary", { precision: 12, scale: 2 }).default("0").notNull(),
    netSalary: numeric("net_salary", { precision: 12, scale: 2 }).default("0").notNull(),
    paymentMode: text("payment_mode").default("cash").notNull(), // cash | bank
    bankName: text("bank_name").default(""),
    bankAccountNo: text("bank_account_no").default(""),
    remarks: text("remarks").default(""),
    status: text("status").default("Paid").notNull(),
  },
  (t) => [
    index("idx_slips_run").on(t.runId),
    index("idx_slips_emp").on(t.employeeId),
  ]
);

// 27. Employee Advances
export const employeeAdvances = pgTable(
  "employee_advances",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    advanceType: text("advance_type").default("Advance for the month").notNull(),
    monthKey: text("month_key").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).default("0").notNull(),
    reason: text("reason").default(""),
    status: text("status").default("Pending").notNull(), // Pending | Approved | Rejected | Settled
    approvedBy: text("approved_by").default(""),
    approvedAt: timestamp("approved_at"),
    voucherId: integer("voucher_id").references(() => vouchers.id, { onDelete: "set null" }),
    voucherNo: text("voucher_no").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_advances_emp").on(t.employeeId),
    index("idx_advances_status").on(t.status),
  ]
);

// 28. Employee Loans
export const employeeLoans = pgTable(
  "employee_loans",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .references(() => employees.id, { onDelete: "cascade" })
      .notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).default("0").notNull(),
    installments: integer("installments").default(6).notNull(),
    startDate: text("start_date").notNull(),
    monthlyDeduction: numeric("monthly_deduction", { precision: 12, scale: 2 }).default("0").notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    remainingAmount: numeric("remaining_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    status: text("status").default("Active").notNull(), // Active | Settled
    approvedBy: text("approved_by").default(""),
    approvedAt: timestamp("approved_at"),
    voucherId: integer("voucher_id").references(() => vouchers.id, { onDelete: "set null" }),
    voucherNo: text("voucher_no").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_loans_emp").on(t.employeeId),
    index("idx_loans_status").on(t.status),
  ]
);

// 33. Vendors
export const vendors = pgTable(
  "vendors",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    vendorType: text("vendor_type").default("Supplier").notNull(),
    cnic: text("cnic").default(""),
    ntn: text("ntn").default(""),
    phone: text("phone").default(""),
    email: text("email").default(""),
    address: text("address").default(""),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    openingBalance: numeric("opening_balance", { precision: 14, scale: 2 }).default("0").notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_vendors_name").on(t.name),
    index("idx_vendors_city").on(t.cityId),
  ]
);

// 34. Volunteers
export const volunteers = pgTable(
  "volunteers",
  {
    id: serial("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    phone: text("phone").default(""),
    city: text("city").default(""),
    volunteerType: text("volunteer_type").default("Citizen").notNull(), // Student | Citizen | Professional | Philanthropist | Social Worker
    skills: text("skills").default(""),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_volunteers_email").on(t.email),
    index("idx_volunteers_type").on(t.volunteerType),
  ]
);

// 35. Missions (Field Operations)
export const missions = pgTable(
  "missions",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    missionType: text("mission_type").default("Relief").notNull(),
    customType: text("custom_type").default(""),
    urgency: text("urgency").default("High").notNull(), // Low | Medium | High | Critical
    status: text("status").default("Active").notNull(), // Planned | Active | Completed | Cancelled
    missionDate: text("mission_date").notNull(),
    dueDate: text("due_date").default(""),
    countryId: integer("country_id").references(() => countries.id, { onDelete: "set null" }),
    provinceId: integer("province_id").references(() => provinces.id, { onDelete: "set null" }),
    districtId: integer("district_id").references(() => districts.id, { onDelete: "set null" }),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    areaText: text("area_text").default(""),
    areaOther: text("area_other").default(""),
    maxHelpers: integer("max_helpers").default(10),
    shareOnWebsite: boolean("share_on_website").default(true).notNull(),
    description: text("description").default(""),
    notes: text("notes").default(""),
    createdBy: text("created_by").default("System"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_missions_status").on(t.status),
    index("idx_missions_type").on(t.missionType),
    index("idx_missions_share").on(t.shareOnWebsite),
  ]
);

// 36. Mission Assignments
export const missionAssignments = pgTable(
  "mission_assignments",
  {
    id: serial("id").primaryKey(),
    missionId: integer("mission_id")
      .references(() => missions.id, { onDelete: "cascade" })
      .notNull(),
    volunteerId: integer("volunteer_id")
      .references(() => volunteers.id, { onDelete: "cascade" })
      .notNull(),
    note: text("note").default(""),
    joinedViaPublic: boolean("joined_via_public").default(false).notNull(),
    status: text("status").default("Assigned").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_massign_mission").on(t.missionId),
    index("idx_massign_vol").on(t.volunteerId),
  ]
);

// 37. Mission Results
export const missionResults = pgTable(
  "mission_results",
  {
    id: serial("id").primaryKey(),
    missionId: integer("mission_id")
      .references(() => missions.id, { onDelete: "cascade" })
      .notNull(),
    volunteerId: integer("volunteer_id")
      .references(() => volunteers.id, { onDelete: "cascade" })
      .notNull(),
    outcome: text("outcome").default("success").notNull(), // success | partial | failed | pending
    feedback: text("feedback").default(""),
    location: text("location").default(""),
    shareOnWebsite: boolean("share_on_website").default(true).notNull(),
    mediaUrls: jsonb("media_urls").$type<string[]>().default([]),
    submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_mres_mission").on(t.missionId),
    index("idx_mres_vol").on(t.volunteerId),
  ]
);

// 38. Posts & Columns
export const posts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    category: text("category").default("Story").notNull(), // Column | Story | Update
    excerpt: text("excerpt").default(""),
    body: text("body").default(""),
    coverImage: text("cover_image").default(""),
    author: text("author").default("Shauoor Editorial"),
    published: boolean("published").default(true).notNull(),
    publishedAt: text("published_at").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_posts_slug").on(t.slug),
    index("idx_posts_category").on(t.category),
    index("idx_posts_published").on(t.published),
  ]
);

// 39. Media Assets
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    fileName: text("file_name").default(""),
    url: text("url").notNull(),
    mediaType: text("media_type").default("image").notNull(), // image | video
    linkType: text("link_type").default("General").notNull(), // Donee | Campaign | Mission | Post | Donor | General
    linkId: integer("link_id"),
    linkLabel: text("link_label").default(""),
    caption: text("caption").default(""),
    uploadedBy: text("uploaded_by").default("System"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_media_link").on(t.linkType, t.linkId),
    index("idx_media_type").on(t.mediaType),
  ]
);

// 40. Contact Messages
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").default(""),
    subject: text("subject").default(""),
    message: text("message").notNull(),
    status: text("status").default("New").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_contacts_status").on(t.status)]
);

// 41. Site Pages (About, Mission, Vision, History)
export const sitePages = pgTable(
  "site_pages",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle").default(""),
    body: jsonb("body").$type<Record<string, unknown>>().default({}),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_site_pages_slug").on(t.slug)]
);

// 42. Email Outbox
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: serial("id").primaryKey(),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    body: text("body").default(""),
    attachmentName: text("attachment_name").default(""),
    module: text("module").default("donations"),
    recordId: text("record_id").default(""),
    status: text("status").default("Sent").notNull(),
    sentAt: timestamp("sent_at").defaultNow().notNull(),
  },
  (t) => [index("idx_outbox_email").on(t.toEmail)]
);

// 43. Custom Mission Types
export const missionTypesCustom = pgTable(
  "mission_types_custom",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    proposedBy: text("proposed_by").default(""),
    confirmed: boolean("confirmed").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("idx_mtypes_custom_name").on(t.name)]
);

// 44. Simulated NADRA Registry
export const nadraRecords = pgTable(
  "nadra_records",
  {
    id: serial("id").primaryKey(),
    cnic: text("cnic").notNull(),
    fullName: text("full_name").notNull(),
    fatherName: text("father_name").notNull(),
    dob: text("dob").notNull(),
    gender: text("gender").notNull(),
    address: text("address").notNull(),
  },
  (t) => [uniqueIndex("idx_nadra_cnic").on(t.cnic)]
);

// 45. Donor Impact Links
export const donorImpactLinks = pgTable(
  "donor_impact_links",
  {
    id: serial("id").primaryKey(),
    donorId: integer("donor_id")
      .references(() => donors.id, { onDelete: "cascade" })
      .notNull(),
    doneeId: integer("donee_id")
      .references(() => donees.id, { onDelete: "cascade" })
      .notNull(),
    receiptId: integer("receipt_id").references(() => donationReceipts.id, { onDelete: "set null" }),
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    note: text("note").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_impact_donor").on(t.donorId),
    index("idx_impact_donee").on(t.doneeId),
  ]
);

// Revocable, short-lived authentication sessions and distributed login throttling.
export const authSessions = pgTable("auth_sessions", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  subjectId: integer("subject_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, t => [index("auth_sessions_expiry_idx").on(t.expiresAt)]);
export const authAttempts = pgTable("auth_attempts", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, t => [index("auth_attempts_expiry_idx").on(t.expiresAt)]);
export const financialImportRefs=pgTable("financial_import_refs",{
  id:serial("id").primaryKey(),
  kind:text("kind").notNull(),
  externalRef:text("external_ref").notNull(),
  fingerprint:text("fingerprint").notNull(),
  localId:integer("local_id").notNull(),
  localNo:text("local_no").notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
},t=>[uniqueIndex("financial_import_refs_key_uq").on(t.kind,t.externalRef)]);

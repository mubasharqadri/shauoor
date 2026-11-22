export const GENDERS = ["Male", "Female", "Other"];

export const RELIGIONS = ["Islam", "Christianity", "Hinduism", "Sikhism", "Other"];

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const OCCUPATIONS = [
  "Business Owner",
  "Corporate Executive",
  "Doctor / Medical",
  "Engineer",
  "Teacher / Professor",
  "Banker / Finance",
  "Government Officer",
  "IT / Software Engineer",
  "Lawyer / Advocate",
  "Architect",
  "Accountant",
  "Trader / Merchant",
  "Industrialist",
  "Journalist",
  "Social Worker",
  "Farmer / Agriculturist",
  "Driver",
  "Tailor",
  "Carpenter",
  "Electrician",
  "Plumber",
  "Mason",
  "Mechanic",
  "Shopkeeper",
  "Daily Wage Worker",
  "Security Guard",
  "Domestic Helper",
  "Homemaker",
  "Student",
  "Retired",
  "Unemployed",
  "Other",
];

export const NATIONALITIES = [
  "Pakistani",
  "Afghan",
  "Bangladeshi",
  "Indian",
  "Saudi Arabian",
  "Emirati",
  "Turkish",
  "British",
  "American",
  "Canadian",
  "Australian",
  "Malaysian",
  "Indonesian",
  "Chinese",
  "German",
  "French",
  "Egyptian",
  "Jordanian",
  "Iraqi",
  "Iranian",
  "Syrian",
  "Palestinian",
  "Yemeni",
  "Somali",
  "Sudanese",
  "Nigerian",
  "Kenyan",
  "South African",
  "Sri Lankan",
  "Nepali",
  "Other",
];

export const QUALIFICATIONS = [
  "Illiterate",
  "Literate (Informal)",
  "Primary",
  "Middle",
  "Matric / O-Levels",
  "Intermediate / A-Levels",
  "Diploma / Technical",
  "Bachelor (BA/BSc/BCom)",
  "BS / Honours (4-Year)",
  "Master (MA/MSc/MBA)",
  "MPhil / MS",
  "PhD / Doctorate",
  "Dars-e-Nizami / Hafiz",
];

export const DONOR_TYPES = ["Individual", "Corporate", "Zakat"];
export const SUPPORT_TYPES = ["One-time", "Monthly", "Quarterly", "Annual"];
export const SUPPORT_THROUGH = ["Cash", "Bank", "Cheque", "Online"];

export const DONEE_TYPES = ["Individual", "Family", "Orphan", "Institution"];
export const DONEE_CATEGORIES = ["Widow", "Orphan", "Disabled", "Student", "Medical", "Elderly", "Daily Wager"];
export const PROBLEM_TYPES = [
  "Poverty",
  "Medical",
  "Disability",
  "Education",
  "Widow Support",
  "Orphan Care",
  "Unemployment",
  "Debt",
];
export const DONEE_STATUSES = ["Active", "Inactive", "Graduated"];
export const HOME_STATUSES = ["Own", "Rented", "Shared", "Shelter / Maan Ghar", "Homeless"];
export const WORK_ABILITIES = ["Full", "Partial", "Unable to Work", "Elderly / Minor"];

export const VOUCHER_TYPES = [
  { code: "CRV", label: "Cash Receipt Voucher", desc: "Record physical cash received from donors or refunds" },
  { code: "CPV", label: "Cash Payment Voucher", desc: "Record cash disbursements, welfare stipends, and petty expenses" },
  { code: "BRV", label: "Bank Receipt Voucher", desc: "Record bank transfers, cheques, and online donations received" },
  { code: "BPV", label: "Bank Payment Voucher", desc: "Record bank transfers, vendor cheques, and payroll payments" },
  { code: "JV", label: "Journal Voucher", desc: "Record non-cash accruals, adjustments, and opening entries" },
  { code: "CV", label: "Contra Voucher", desc: "Record cash-to-bank deposits or bank-to-cash withdrawals" },
];

export const ACCOUNT_TYPES = ["Asset", "Liability", "Income", "Expense", "Equity"];
export const PARTNER_CLASSES = ["", "donor", "donee", "vendor"];

export const MISSION_TYPES = [
  "Child Rescue",
  "Family Trace",
  "Relief",
  "Flood Relief",
  "Hospital Emergency",
  "Earthquake Relief",
  "Blood Donation",
  "Food Drive",
  "Winter Clothing",
  "Shelter Repair",
  "Elderly Care",
  "Skills Training",
  "Other",
];

export const MISSION_URGENCIES = ["Critical", "High", "Medium", "Low"];
export const MISSION_STATUSES = ["Planned", "Active", "Completed", "Cancelled"];

export const CAMPAIGN_TYPES = ["SMS", "Email", "WhatsApp", "Event", "Social"];
export const CAMPAIGN_STATUSES = ["Planned", "Active", "Completed"];
export const LEAD_SOURCES = ["Website", "Referral", "Event", "Walk-in", "Social Media"];
export const LEAD_STAGES = ["New", "Contacted", "Qualified", "Converted", "Lost"];

export const EMPLOYEE_STATUSES = ["Probation", "Confirmed", "Active", "Resigned", "Terminated"];
export const LEAVE_TYPES = ["Casual", "Sick", "Annual", "Maternity", "Hajj", "Umrah", "Special"];
export const VOLUNTEER_TYPES = ["Student", "Citizen", "Professional", "Philanthropist", "Social Worker"];
export const VENDOR_TYPES = ["Supplier", "Contractor", "Service"];
export const POST_CATEGORIES = ["Column", "Story", "Update"];
export const MEDIA_LINK_TYPES = ["Donee", "Campaign", "Mission", "Post", "Donor", "General"];

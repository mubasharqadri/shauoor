import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  accounts,
  areas,
  campaigns,
  cities,
  caseCoordinators,
  costCenters,
  countries,
  districts,
  donees,
  donors,
  employees,
  missions,
  provinces,
  roles,
  users,
  vendors,
  volunteers,
  donationReceipts,
} from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { asc, eq, sql } from "drizzle-orm";
import { combine, containsSearch, exactFilter } from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

/**
 * Lightweight option lists for searchable dropdowns.
 *
 * WHY: forms used to download whole tables (every donor, donee, vendor …) just
 * to populate a `<select>`. This endpoint returns only `{id, label, sub}` for
 * the rows the user is actually looking at, so pickers stay instant even with
 * hundreds of thousands of records.
 *
 * GET /api/options?entity=donors&q=ali&limit=50
 * GET /api/options?entity=donors&id=42        → resolves a single label
 */

const MAX_LIMIT = 200;
const DEFAULT_LIMIT = 30;

interface OptionEntity {
  module: string;
  // oxlint-disable-next-line no-explicit-any
  table: any;
  // oxlint-disable-next-line no-explicit-any
  label: any;
  // oxlint-disable-next-line no-explicit-any
  searchColumns: any[];
  // oxlint-disable-next-line no-explicit-any
  orderBy?: any;
  /** Parent key column for cascading geography (provinces → countryId, …). */
  // oxlint-disable-next-line no-explicit-any
  parentColumn?: any;
}

const ENTITIES: Record<string, OptionEntity> = {
  donors: {
    module: "donors",
    table: donors,
    label: donors.name,
    searchColumns: [
      donors.name,
      donors.membershipNo,
      donors.registeredNo,
      donors.cnic,
      donors.mobile,
      donors.nationality,
    ],
    orderBy: donors.name,
  },
  donees: {
    module: "donees",
    table: donees,
    label: donees.name,
    searchColumns: [donees.name, donees.membershipNo, donees.cnic, donees.mobile],
    orderBy: donees.name,
  },
  caseCoordinators: {
    // Guarded by `donees`: the dropdown lives on the Donee form, so anyone who
    // may edit a donee must be able to read the coordinator register.
    module: "donees",
    table: caseCoordinators,
    label: caseCoordinators.name,
    searchColumns: [
      caseCoordinators.name,
      caseCoordinators.code,
      caseCoordinators.designation,
      caseCoordinators.mobile,
      caseCoordinators.phone,
    ],
    orderBy: caseCoordinators.name,
  },
  vendors: {
    module: "vendors",
    table: vendors,
    label: vendors.name,
    searchColumns: [vendors.name, vendors.ntn, vendors.phone],
    orderBy: vendors.name,
  },
  employees: {
    module: "employees",
    table: employees,
    label: employees.fullName,
    searchColumns: [employees.fullName, employees.code, employees.department],
    orderBy: employees.fullName,
  },
  campaigns: {
    module: "campaigns",
    table: campaigns,
    label: campaigns.name,
    searchColumns: [campaigns.name, campaigns.slug],
    orderBy: campaigns.name,
  },
  users: {
    module: "users",
    table: users,
    label: users.fullName,
    searchColumns: [users.fullName, users.email],
    orderBy: users.fullName,
  },
  roles: {
    module: "roles",
    table: roles,
    label: roles.name,
    searchColumns: [roles.name],
    orderBy: roles.name,
  },
  accounts: {
    module: "accounts",
    table: accounts,
    label: accounts.code,
    searchColumns: [accounts.code, accounts.name],
    orderBy: accounts.code,
  },
  costCenters: {
    module: "setup",
    table: costCenters,
    label: costCenters.name,
    searchColumns: [costCenters.name, costCenters.code],
    orderBy: costCenters.name,
  },
  missions: {
    module: "missions",
    table: missions,
    label: missions.title,
    searchColumns: [missions.title, missions.missionType],
    orderBy: missions.title,
  },
  volunteers: {
    module: "missions",
    table: volunteers,
    label: volunteers.fullName,
    searchColumns: [volunteers.fullName, volunteers.phone, volunteers.email],
    orderBy: volunteers.fullName,
  },
  countries: {
    module: "setup",
    table: countries,
    label: countries.name,
    searchColumns: [countries.name, countries.isoCode],
    orderBy: countries.name,
  },
  provinces: {
    module: "setup",
    table: provinces,
    label: provinces.name,
    searchColumns: [provinces.name],
    orderBy: provinces.name,
    parentColumn: provinces.countryId,
  },
  districts: {
    module: "setup",
    table: districts,
    label: districts.name,
    searchColumns: [districts.name],
    orderBy: districts.name,
    parentColumn: districts.provinceId,
  },
  cities: {
    module: "setup",
    table: cities,
    label: cities.name,
    searchColumns: [cities.name],
    orderBy: cities.name,
    parentColumn: cities.districtId,
  },
  areas: {
    module: "setup",
    table: areas,
    label: areas.name,
    searchColumns: [areas.name],
    orderBy: areas.name,
    parentColumn: areas.cityId,
  },
  receipts: {
    module: "disbursements",
    table: donationReceipts,
    label: donationReceipts.receiptNo,
    searchColumns: [donationReceipts.receiptNo, donationReceipts.voucherNo],
    orderBy: donationReceipts.receiptNo,
  },
};

/** Secondary line shown under the main label, per entity. */
function subtitleFor(entity: string, row: Record<string, unknown>): string {
  const parts = [row.sub1, row.sub2, row.sub3].filter(
    (value) => value !== null && value !== undefined && String(value).trim() !== ""
  );
  return parts.map(String).join(" · ");
}

/** SQL literal used when an entity has no value for an optional sub column. */
const EMPTY = sql<string>`''`;

/**
 * Extra descriptive columns shown under the main label. Every entity returns
 * the same three keys so the select shape stays structurally identical.
 */
function extraSelectFor(entity: string) {
  switch (entity) {
    case "donors":
      return { sub1: donors.membershipNo, sub2: donors.donorType, sub3: donors.mobile };
    case "donees":
      return { sub1: donees.membershipNo, sub2: donees.category, sub3: donees.mobile };
    case "caseCoordinators":
      return {
        sub1: caseCoordinators.code,
        sub2: caseCoordinators.designation,
        sub3: caseCoordinators.mobile,
      };
    case "vendors":
      return { sub1: vendors.vendorType, sub2: vendors.ntn, sub3: EMPTY };
    case "employees":
      return { sub1: employees.code, sub2: employees.department, sub3: EMPTY };
    case "campaigns":
      return { sub1: campaigns.type, sub2: campaigns.status, sub3: EMPTY };
    case "users":
      return { sub1: users.email, sub2: EMPTY, sub3: EMPTY };
    case "roles":
      return { sub1: EMPTY, sub2: EMPTY, sub3: EMPTY };
    case "accounts":
      return { sub1: accounts.name, sub2: accounts.type, sub3: EMPTY };
    case "costCenters":
      return { sub1: costCenters.code, sub2: EMPTY, sub3: EMPTY };
    case "missions":
      return { sub1: missions.missionType, sub2: missions.status, sub3: EMPTY };
    case "volunteers":
      return { sub1: volunteers.volunteerType, sub2: volunteers.phone, sub3: EMPTY };
    case "receipts":
      return { sub1: donationReceipts.receiptDate, sub2: donationReceipts.status, sub3: EMPTY };
    case "countries":
      return { sub1: countries.isoCode, sub2: countries.phoneCode, sub3: EMPTY };
    case "provinces":
    case "districts":
    case "cities":
    case "areas":
      return { sub1: EMPTY, sub2: EMPTY, sub3: EMPTY };
    default:
      return { sub1: EMPTY, sub2: EMPTY, sub3: EMPTY };
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const entity = url.searchParams.get("entity") || "";
  const config = ENTITIES[entity];

  if (!config) {
    return NextResponse.json(
      { error: `Unknown option list "${entity}".` },
      { status: 400 }
    );
  }

  const auth = await requireAccess(config.module, "view");
  if ("error" in auth) return auth.error;

  try {
    const idParam = url.searchParams.get("id");
    const extraSelect = extraSelectFor(entity);

    // Resolve one record (used to label an already-selected value).
    if (idParam) {
      const id = Number(idParam);
      if (!Number.isFinite(id)) {
        return NextResponse.json({ rows: [] });
      }
      const [row] = await db
        .select({ id: config.table.id, label: config.label, ...extraSelect })
        .from(config.table)
        .where(eq(config.table.id, id))
        .limit(1);

      if (!row) return NextResponse.json({ rows: [] });
      return NextResponse.json({
        rows: [
          {
            id: Number(row.id),
            label: String(row.label ?? ""),
            sub: subtitleFor(entity, row as Record<string, unknown>),
          },
        ],
      });
    }

    const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
    const requestedLimit = Number(url.searchParams.get("limit"));
    const limit = Math.min(
      Math.max(Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );

    // Cascading geography: `parentId` narrows the list to one branch.
    const parentId = Number(url.searchParams.get("parentId"));
    const parentFilter =
      config.parentColumn && Number.isFinite(parentId) && parentId > 0
        ? exactFilter(config.parentColumn, String(parentId))
        : undefined;

    // Fetch one extra row to tell the caller whether more results exist.
    const rows = await db
      .select({ id: config.table.id, label: config.label, ...extraSelect })
      .from(config.table)
      .where(combine([containsSearch(q, config.searchColumns), parentFilter]))
      .orderBy(asc(config.orderBy ?? config.table.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return NextResponse.json({
      rows: page.map((row) => ({
        id: Number(row.id),
        label: String(row.label ?? ""),
        sub: subtitleFor(entity, row as Record<string, unknown>),
      })),
      hasMore,
    });
  } catch (err) {
    console.error(`GET options (${entity}) error:`, err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to load options.") },
      { status: 500 }
    );
  }
}

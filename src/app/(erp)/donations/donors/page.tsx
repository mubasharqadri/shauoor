"use client";

import React from "react";
import CrudPage, { type CrudPageConfig } from "@/components/CrudPage";
import {
  DONOR_TYPES,
  GENDERS,
  OCCUPATIONS,
  RELIGIONS,
  NATIONALITIES,
  BLOOD_GROUPS,
  SUPPORT_TYPES,
  SUPPORT_THROUGH,
} from "@/lib/options";

const config: CrudPageConfig = {
  title: "Donors",
  subtitle: "Donor directory with cascading locations, portal credentials, CSV import & registration form print",
  module: "donors",
  tableKey: "donors",
  apiUrl: "/api/donations/donors",
  personPrintKind: "Donor",
  membershipSuggestUrl: "/api/donations/donors/next-membership",
  defaultValues: {
    donorType: "Individual",
    gender: "Male",
    religion: "Islam",
    nationality: "Pakistani",
    supportType: "Monthly",
    supportThrough: "Bank",
    anonymous: false,
    portalActive: false,
  },
  filterOptions: [
    { key: "donorType", label: "Type", options: DONOR_TYPES },
    { key: "supportType", label: "Support", options: SUPPORT_TYPES },
  ],
  importSample: {
    name: "Tariq Sultan",
    donorType: "Individual",
    membershipNo: "DNR-0099",
    mobile: "0300-1122334",
    email: "tariq@mail.pk",
    nationality: "Pakistani",
    remarks: "Prefers bank transfer",
    supportType: "Monthly",
    supportThrough: "Bank",
  },
  columns: [
    { key: "membershipNo", label: "Membership No" },
    { key: "name", label: "Donor Name" },
    { key: "donorType", label: "Type" },
    { key: "cnic", label: "CNIC" },
    { key: "nationality", label: "Nationality" },
    { key: "mobile", label: "Mobile" },
    { key: "email", label: "Email" },
    { key: "supportType", label: "Support Type" },
    { key: "supportThrough", label: "Method" },
    {
      key: "portalActive",
      label: "Portal",
      render: (v) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            v ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {v ? "Active" : "Off"}
        </span>
      ),
    },
  ],
  sections: [
    {
      title: "Identity",
      fields: [
        { key: "name", label: "Full Name / Organization", type: "text", required: true },
        { key: "donorType", label: "Donor Type", type: "select", options: DONOR_TYPES, required: true },
        { key: "pictureUrl", label: "Donor Photo", type: "photo" },
        { key: "cnic", label: "CNIC", type: "text", placeholder: "35202-1234567-1" },
        { key: "guardianName", label: "Father / Husband / Guardian", type: "text" },
        { key: "gender", label: "Gender", type: "select", options: GENDERS },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "occupation", label: "Occupation", type: "select", options: OCCUPATIONS },
        { key: "religion", label: "Religion", type: "select", options: RELIGIONS },
        { key: "nationality", label: "Nationality", type: "select", options: NATIONALITIES },
        { key: "bloodGroup", label: "Blood Group", type: "select", options: BLOOD_GROUPS },
      ],
    },
    {
      title: "Membership & Tax",
      fields: [
        { key: "membershipNo", label: "Membership No", type: "membership" },
        { key: "membershipDate", label: "Membership Date", type: "date" },
        { key: "registeredNo", label: "Registered No", type: "text" },
        { key: "ntn", label: "NTN", type: "text" },
        { key: "stn", label: "STN", type: "text" },
      ],
    },
    {
      title: "Cascading Location",
      fields: [
        { key: "countryId", label: "Country", type: "country" },
        { key: "provinceId", label: "Province", type: "province" },
        { key: "districtId", label: "District", type: "district" },
        { key: "cityId", label: "City", type: "city" },
        { key: "areaId", label: "Area", type: "area", colSpan: 2 },
      ],
    },
    {
      title: "Contact",
      fields: [
        { key: "contactPerson", label: "Contact Person", type: "text" },
        { key: "phone", label: "Landline Phone", type: "text" },
        { key: "mobile", label: "Mobile", type: "text" },
        { key: "email", label: "Email", type: "email" },
        { key: "address", label: "Current Address", type: "textarea" },
        { key: "permanentAddress", label: "Permanent Address", type: "textarea" },
      ],
    },
    {
      title: "Support & Portal Access",
      fields: [
        { key: "supportType", label: "Support Type", type: "select", options: SUPPORT_TYPES },
        { key: "supportThrough", label: "Support Through", type: "select", options: SUPPORT_THROUGH },
        { key: "introducer", label: "Introducer", type: "text" },
        { key: "anonymous", label: "Anonymous Donor", type: "checkbox" },
        { key: "portalEmail", label: "Donor Portal Email", type: "email" },
        { key: "portalPassword", label: "Set/Reset Portal Password", type: "password" },
        { key: "portalActive", label: "Enable Donor Portal Login", type: "checkbox" },
      ],
    },
    {
      title: "Destitute Sponsorship Reference (Optional)",
      fields: [
        { key: "destituteName", label: "Destitute Name", type: "text" },
        { key: "destituteContact", label: "Destitute Contact", type: "text" },
        { key: "destituteAddress", label: "Destitute Address", type: "textarea", colSpan: 2 },
      ],
    },
    {
      title: "Remarks",
      fields: [{ key: "remarks", label: "Remarks", type: "textarea", colSpan: 2 }],
    },
  ],
};

export default function DonorsPage() {
  return <CrudPage config={config} />;
}

CREATE TABLE "accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"opening_balance" numeric(14, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"is_control" boolean DEFAULT false NOT NULL,
	"partner_class" text DEFAULT '',
	"description" text DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE "areas" (
	"id" serial PRIMARY KEY NOT NULL,
	"city_id" integer NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"date" text NOT NULL,
	"status" text DEFAULT 'Present' NOT NULL,
	"office_time_in" text DEFAULT '09:00',
	"office_time_out" text DEFAULT '17:00',
	"check_in" text DEFAULT '',
	"check_out" text DEFAULT '',
	"late_minutes" integer DEFAULT 0 NOT NULL,
	"mode" text DEFAULT 'office' NOT NULL,
	"remarks" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_name" text DEFAULT 'System',
	"module" text NOT NULL,
	"action" text NOT NULL,
	"record_id" text DEFAULT '',
	"summary" text DEFAULT '',
	"changes" jsonb DEFAULT '{}'::jsonb,
	"ip_address" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_attempts" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"subject_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'Event' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"start_date" text DEFAULT '',
	"end_date" text DEFAULT '',
	"target_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"raised_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"description" text DEFAULT '',
	"cover_image" text DEFAULT '',
	"featured" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_coordinators" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text DEFAULT '',
	"name" text NOT NULL,
	"designation" text DEFAULT '',
	"phone" text DEFAULT '',
	"mobile" text DEFAULT '',
	"email" text DEFAULT '',
	"cnic" text DEFAULT '',
	"city_id" integer,
	"address" text DEFAULT '',
	"active" boolean DEFAULT true NOT NULL,
	"remarks" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" serial PRIMARY KEY NOT NULL,
	"district_id" integer NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tagline" text DEFAULT '',
	"email" text DEFAULT '',
	"phone" text DEFAULT '',
	"address" text DEFAULT '',
	"city" text DEFAULT '',
	"country" text DEFAULT 'Pakistan',
	"reg_no" text DEFAULT '',
	"ntn" text DEFAULT '',
	"logo_url" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '',
	"subject" text DEFAULT '',
	"message" text NOT NULL,
	"status" text DEFAULT 'New' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cost_centers" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "countries" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"iso_code" text DEFAULT '',
	"phone_code" text DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE "disbursement_batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_no" text NOT NULL,
	"title" text NOT NULL,
	"batch_date" text NOT NULL,
	"cost_center_id" integer,
	"voucher_type" text DEFAULT 'CPV' NOT NULL,
	"voucher_id" integer,
	"voucher_no" text DEFAULT '',
	"total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"notes" text DEFAULT '',
	"status" text DEFAULT 'draft' NOT NULL,
	"generated_by" text DEFAULT 'System',
	"generated_at" timestamp DEFAULT now(),
	"approved_by" text DEFAULT '',
	"approved_at" timestamp,
	"proceeded_by" text DEFAULT '',
	"proceeded_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "disbursement_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"receipt_id" integer,
	"receipt_line_id" integer,
	"receipt_no" text DEFAULT '',
	"receipt_serial" integer DEFAULT 1,
	"receipt_date" text DEFAULT '',
	"donor_id" integer,
	"donor_name" text DEFAULT '',
	"donee_id" integer,
	"donee_name" text DEFAULT '',
	"donee_category" text DEFAULT '',
	"cost_center_id" integer,
	"program_name" text DEFAULT '',
	"instrument_no" text DEFAULT '',
	"instrument_date" text DEFAULT '',
	"month_key" text DEFAULT '',
	"paid_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"remarks" text DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE "districts" (
	"id" serial PRIMARY KEY NOT NULL,
	"province_id" integer NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donation_distributions" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_id" integer NOT NULL,
	"receipt_line_id" integer NOT NULL,
	"donor_id" integer NOT NULL,
	"donee_id" integer,
	"cost_center_id" integer,
	"month_key" text NOT NULL,
	"month_label" text NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"disbursed_amount" numeric(14, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donation_receipt_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_id" integer NOT NULL,
	"serial_no" integer DEFAULT 1 NOT NULL,
	"donee_id" integer,
	"category" text DEFAULT 'General Relief',
	"cost_center_id" integer,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"from_date" text NOT NULL,
	"to_date" text NOT NULL,
	"remarks" text DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE "donation_receipts" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_no" text NOT NULL,
	"receipt_date" text NOT NULL,
	"donation_date" text NOT NULL,
	"donor_id" integer NOT NULL,
	"restrict_fund" boolean DEFAULT false NOT NULL,
	"cost_center_id" integer,
	"instrument_no" text DEFAULT '',
	"instrument_date" text DEFAULT '',
	"voucher_type" text DEFAULT 'BRV' NOT NULL,
	"voucher_id" integer,
	"voucher_no" text DEFAULT '',
	"total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"purpose" text DEFAULT 'Program' NOT NULL,
	"admin_share_percent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"admin_share_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"program_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"remarks" text DEFAULT '',
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" text DEFAULT 'System',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donees" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"donee_type" text DEFAULT 'Family' NOT NULL,
	"category" text DEFAULT 'Widow' NOT NULL,
	"problem_type" text DEFAULT 'Poverty' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"picture_url" text DEFAULT '',
	"cnic" text DEFAULT '',
	"guardian_name" text DEFAULT '',
	"gender" text DEFAULT 'Female',
	"dob" text DEFAULT '',
	"religion" text DEFAULT 'Islam',
	"nationality" text DEFAULT 'Pakistani',
	"qualification" text DEFAULT 'Primary',
	"occupation" text DEFAULT 'Homemaker',
	"contact_person" text DEFAULT '',
	"phone" text DEFAULT '',
	"mobile" text DEFAULT '',
	"email" text DEFAULT '',
	"country_id" integer,
	"province_id" integer,
	"district_id" integer,
	"city_id" integer,
	"area_id" integer,
	"address" text DEFAULT '',
	"stn" text DEFAULT '',
	"ntn" text DEFAULT '',
	"membership_no" text DEFAULT '',
	"membership_date" text DEFAULT '',
	"registered_no" text DEFAULT '',
	"home_status" text DEFAULT 'Rented',
	"family_members" integer DEFAULT 1,
	"men_members" integer DEFAULT 0,
	"women_members" integer DEFAULT 1,
	"boy_members" integer DEFAULT 0,
	"girl_members" integer DEFAULT 0,
	"family_income" numeric(12, 2) DEFAULT '0',
	"personal_income" numeric(12, 2) DEFAULT '0',
	"work_ability" text DEFAULT 'Partial',
	"case_history" text DEFAULT '',
	"introducer" text DEFAULT '',
	"introducer_phone" text DEFAULT '',
	"case_coordinator" text DEFAULT '',
	"case_coordinator_id" integer,
	"account_title" text DEFAULT '',
	"account_no" text DEFAULT '',
	"bank_name" text DEFAULT '',
	"remarks" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donor_impact_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"donor_id" integer NOT NULL,
	"donee_id" integer NOT NULL,
	"receipt_id" integer,
	"media_asset_id" integer,
	"note" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donors" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"donor_type" text DEFAULT 'Individual' NOT NULL,
	"picture_url" text DEFAULT '',
	"cnic" text DEFAULT '',
	"guardian_name" text DEFAULT '',
	"gender" text DEFAULT 'Male',
	"dob" text DEFAULT '',
	"occupation" text DEFAULT '',
	"nationality" text DEFAULT 'Pakistani',
	"religion" text DEFAULT 'Islam',
	"blood_group" text DEFAULT '',
	"membership_no" text DEFAULT '',
	"membership_date" text DEFAULT '',
	"registered_no" text DEFAULT '',
	"ntn" text DEFAULT '',
	"stn" text DEFAULT '',
	"country_id" integer,
	"province_id" integer,
	"district_id" integer,
	"city_id" integer,
	"area_id" integer,
	"contact_person" text DEFAULT '',
	"phone" text DEFAULT '',
	"mobile" text DEFAULT '',
	"email" text DEFAULT '',
	"address" text DEFAULT '',
	"permanent_address" text DEFAULT '',
	"support_type" text DEFAULT 'Monthly',
	"support_through" text DEFAULT 'Bank',
	"introducer" text DEFAULT '',
	"anonymous" boolean DEFAULT false NOT NULL,
	"destitute_name" text DEFAULT '',
	"destitute_address" text DEFAULT '',
	"destitute_contact" text DEFAULT '',
	"portal_email" text DEFAULT '',
	"password_hash" text DEFAULT '',
	"portal_active" boolean DEFAULT false NOT NULL,
	"remarks" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_outbox" (
	"id" serial PRIMARY KEY NOT NULL,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text DEFAULT '',
	"attachment_name" text DEFAULT '',
	"module" text DEFAULT 'donations',
	"record_id" text DEFAULT '',
	"status" text DEFAULT 'Sent' NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_advances" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"advance_type" text DEFAULT 'Advance for the month' NOT NULL,
	"month_key" text NOT NULL,
	"amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"reason" text DEFAULT '',
	"status" text DEFAULT 'Pending' NOT NULL,
	"approved_by" text DEFAULT '',
	"approved_at" timestamp,
	"voucher_id" integer,
	"voucher_no" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_loans" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"installments" integer DEFAULT 6 NOT NULL,
	"start_date" text NOT NULL,
	"monthly_deduction" numeric(12, 2) DEFAULT '0' NOT NULL,
	"paid_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"remaining_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"approved_by" text DEFAULT '',
	"approved_at" timestamp,
	"voucher_id" integer,
	"voucher_no" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"full_name" text NOT NULL,
	"surname" text DEFAULT '',
	"designation" text NOT NULL,
	"previous_designation" text DEFAULT '',
	"department" text NOT NULL,
	"transferred_from" text DEFAULT '',
	"date_of_joining" text NOT NULL,
	"probation_months" integer DEFAULT 3 NOT NULL,
	"time_in" text DEFAULT '09:00' NOT NULL,
	"time_out" text DEFAULT '17:00' NOT NULL,
	"salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"commission_honor" numeric(12, 2) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"resign_date" text DEFAULT '',
	"resign_reason" text DEFAULT '',
	"rejoin_date" text DEFAULT '',
	"rejoin_reason" text DEFAULT '',
	"cnic" text DEFAULT '',
	"nadra_verified" boolean DEFAULT false NOT NULL,
	"father_husband_guardian" text DEFAULT '',
	"dob" text DEFAULT '',
	"gender" text DEFAULT 'Male',
	"phone" text DEFAULT '',
	"email" text DEFAULT '',
	"current_address" text DEFAULT '',
	"permanent_address" text DEFAULT '',
	"photo_url" text DEFAULT '',
	"payment_mode" text DEFAULT 'cash' NOT NULL,
	"bank_name" text DEFAULT '',
	"bank_branch" text DEFAULT '',
	"bank_account_title" text DEFAULT '',
	"bank_account_no" text DEFAULT '',
	"resign_history" jsonb DEFAULT '[]'::jsonb,
	"qualifications" jsonb DEFAULT '[]'::jsonb,
	"experience" jsonb DEFAULT '[]'::jsonb,
	"family" jsonb DEFAULT '[]'::jsonb,
	"salary_history" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_import_refs" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"external_ref" text NOT NULL,
	"fingerprint" text NOT NULL,
	"local_id" integer NOT NULL,
	"local_no" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text DEFAULT '',
	"email" text DEFAULT '',
	"source" text DEFAULT 'Website' NOT NULL,
	"stage" text DEFAULT 'New' NOT NULL,
	"campaign_id" integer,
	"assigned_to" integer,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leave_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"leave_type" text DEFAULT 'Casual' NOT NULL,
	"from_date" text NOT NULL,
	"to_date" text NOT NULL,
	"days" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'Pending' NOT NULL,
	"reason" text DEFAULT '',
	"approved_by" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"file_name" text DEFAULT '',
	"url" text NOT NULL,
	"media_type" text DEFAULT 'image' NOT NULL,
	"link_type" text DEFAULT 'General' NOT NULL,
	"link_id" integer,
	"link_label" text DEFAULT '',
	"caption" text DEFAULT '',
	"uploaded_by" text DEFAULT 'System',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mission_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"mission_id" integer NOT NULL,
	"volunteer_id" integer NOT NULL,
	"note" text DEFAULT '',
	"joined_via_public" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'Assigned' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mission_results" (
	"id" serial PRIMARY KEY NOT NULL,
	"mission_id" integer NOT NULL,
	"volunteer_id" integer NOT NULL,
	"outcome" text DEFAULT 'success' NOT NULL,
	"feedback" text DEFAULT '',
	"location" text DEFAULT '',
	"share_on_website" boolean DEFAULT true NOT NULL,
	"media_urls" jsonb DEFAULT '[]'::jsonb,
	"submitted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mission_types_custom" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"proposed_by" text DEFAULT '',
	"confirmed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "missions" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"mission_type" text DEFAULT 'Relief' NOT NULL,
	"custom_type" text DEFAULT '',
	"urgency" text DEFAULT 'High' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"mission_date" text NOT NULL,
	"due_date" text DEFAULT '',
	"country_id" integer,
	"province_id" integer,
	"district_id" integer,
	"city_id" integer,
	"area_text" text DEFAULT '',
	"area_other" text DEFAULT '',
	"max_helpers" integer DEFAULT 10,
	"share_on_website" boolean DEFAULT true NOT NULL,
	"description" text DEFAULT '',
	"notes" text DEFAULT '',
	"created_by" text DEFAULT 'System',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nadra_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"cnic" text NOT NULL,
	"full_name" text NOT NULL,
	"father_name" text NOT NULL,
	"dob" text NOT NULL,
	"gender" text NOT NULL,
	"address" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"category" text DEFAULT 'Story' NOT NULL,
	"excerpt" text DEFAULT '',
	"body" text DEFAULT '',
	"cover_image" text DEFAULT '',
	"author" text DEFAULT 'Shauoor Editorial',
	"published" boolean DEFAULT true NOT NULL,
	"published_at" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provinces" (
	"id" serial PRIMARY KEY NOT NULL,
	"country_id" integer NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "remote_work_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"from_date" text NOT NULL,
	"to_date" text NOT NULL,
	"location" text DEFAULT '',
	"reason" text DEFAULT '',
	"status" text DEFAULT 'Pending' NOT NULL,
	"approved_by" text DEFAULT '',
	"approved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "salary_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"month_key" text NOT NULL,
	"month_label" text NOT NULL,
	"total_gross" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_tax" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_deductions" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_net" numeric(14, 2) DEFAULT '0' NOT NULL,
	"employee_count" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Posted' NOT NULL,
	"voucher_id" integer,
	"created_by" text DEFAULT 'System',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "salary_slips" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" integer NOT NULL,
	"employee_id" integer NOT NULL,
	"basic_salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"allowances" numeric(12, 2) DEFAULT '0' NOT NULL,
	"other_deductions" numeric(12, 2) DEFAULT '0' NOT NULL,
	"other_deduction_desc" text DEFAULT '',
	"tax_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"loan_deduction" numeric(12, 2) DEFAULT '0' NOT NULL,
	"advance_deduction" numeric(12, 2) DEFAULT '0' NOT NULL,
	"gross_salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"net_salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"payment_mode" text DEFAULT 'cash' NOT NULL,
	"bank_name" text DEFAULT '',
	"bank_account_no" text DEFAULT '',
	"remarks" text DEFAULT '',
	"status" text DEFAULT 'Paid' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"subtitle" text DEFAULT '',
	"body" jsonb DEFAULT '{}'::jsonb,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_slabs" (
	"id" serial PRIMARY KEY NOT NULL,
	"fiscal_year" text DEFAULT '2024-25' NOT NULL,
	"min_income" numeric(14, 2) DEFAULT '0' NOT NULL,
	"max_income" numeric(14, 2) DEFAULT '0' NOT NULL,
	"fixed_tax" numeric(14, 2) DEFAULT '0' NOT NULL,
	"rate_percent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role_id" integer,
	"active" boolean DEFAULT true NOT NULL,
	"last_login" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"vendor_type" text DEFAULT 'Supplier' NOT NULL,
	"cnic" text DEFAULT '',
	"ntn" text DEFAULT '',
	"phone" text DEFAULT '',
	"email" text DEFAULT '',
	"address" text DEFAULT '',
	"city_id" integer,
	"opening_balance" numeric(14, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "volunteers" (
	"id" serial PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"phone" text DEFAULT '',
	"city" text DEFAULT '',
	"volunteer_type" text DEFAULT 'Citizen' NOT NULL,
	"skills" text DEFAULT '',
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_analytical_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_line_id" integer NOT NULL,
	"cost_center_id" integer NOT NULL,
	"percentage" numeric(5, 2) DEFAULT '100' NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_id" integer NOT NULL,
	"line_no" integer DEFAULT 1 NOT NULL,
	"account_id" integer NOT NULL,
	"debit" numeric(14, 2) DEFAULT '0' NOT NULL,
	"credit" numeric(14, 2) DEFAULT '0' NOT NULL,
	"narration" text DEFAULT '',
	"partner_type" text DEFAULT '',
	"partner_id" integer,
	"partner_name" text DEFAULT '',
	"cost_center_id" integer
);
--> statement-breakpoint
CREATE TABLE "vouchers" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_no" text NOT NULL,
	"voucher_type" text NOT NULL,
	"voucher_date" text NOT NULL,
	"narration" text DEFAULT '',
	"total_debit" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_credit" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'posted' NOT NULL,
	"source_module" text DEFAULT 'accounting',
	"source_id" integer,
	"created_by" text DEFAULT 'System',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "areas" ADD CONSTRAINT "areas_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_logs" ADD CONSTRAINT "attendance_logs_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_coordinators" ADD CONSTRAINT "case_coordinators_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_batches" ADD CONSTRAINT "disbursement_batches_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_batches" ADD CONSTRAINT "disbursement_batches_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_batch_id_disbursement_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."disbursement_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_receipt_id_donation_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."donation_receipts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_receipt_line_id_donation_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."donation_receipt_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_donee_id_donees_id_fk" FOREIGN KEY ("donee_id") REFERENCES "public"."donees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disbursement_lines" ADD CONSTRAINT "disbursement_lines_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "districts" ADD CONSTRAINT "districts_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_distributions" ADD CONSTRAINT "donation_distributions_receipt_id_donation_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."donation_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_distributions" ADD CONSTRAINT "donation_distributions_receipt_line_id_donation_receipt_lines_id_fk" FOREIGN KEY ("receipt_line_id") REFERENCES "public"."donation_receipt_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_distributions" ADD CONSTRAINT "donation_distributions_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_distributions" ADD CONSTRAINT "donation_distributions_donee_id_donees_id_fk" FOREIGN KEY ("donee_id") REFERENCES "public"."donees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_distributions" ADD CONSTRAINT "donation_distributions_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipt_lines" ADD CONSTRAINT "donation_receipt_lines_receipt_id_donation_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."donation_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipt_lines" ADD CONSTRAINT "donation_receipt_lines_donee_id_donees_id_fk" FOREIGN KEY ("donee_id") REFERENCES "public"."donees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipt_lines" ADD CONSTRAINT "donation_receipt_lines_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donees" ADD CONSTRAINT "donees_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donees" ADD CONSTRAINT "donees_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donees" ADD CONSTRAINT "donees_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donees" ADD CONSTRAINT "donees_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donees" ADD CONSTRAINT "donees_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donor_impact_links" ADD CONSTRAINT "donor_impact_links_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donor_impact_links" ADD CONSTRAINT "donor_impact_links_donee_id_donees_id_fk" FOREIGN KEY ("donee_id") REFERENCES "public"."donees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donor_impact_links" ADD CONSTRAINT "donor_impact_links_receipt_id_donation_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."donation_receipts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donor_impact_links" ADD CONSTRAINT "donor_impact_links_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_advances" ADD CONSTRAINT "employee_advances_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_advances" ADD CONSTRAINT "employee_advances_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_loans" ADD CONSTRAINT "employee_loans_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_loans" ADD CONSTRAINT "employee_loans_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_assignments" ADD CONSTRAINT "mission_assignments_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_assignments" ADD CONSTRAINT "mission_assignments_volunteer_id_volunteers_id_fk" FOREIGN KEY ("volunteer_id") REFERENCES "public"."volunteers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_results" ADD CONSTRAINT "mission_results_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_results" ADD CONSTRAINT "mission_results_volunteer_id_volunteers_id_fk" FOREIGN KEY ("volunteer_id") REFERENCES "public"."volunteers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provinces" ADD CONSTRAINT "provinces_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remote_work_requests" ADD CONSTRAINT "remote_work_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "salary_runs" ADD CONSTRAINT "salary_runs_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "salary_slips" ADD CONSTRAINT "salary_slips_run_id_salary_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."salary_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "salary_slips" ADD CONSTRAINT "salary_slips_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_analytical_lines" ADD CONSTRAINT "voucher_analytical_lines_voucher_line_id_voucher_lines_id_fk" FOREIGN KEY ("voucher_line_id") REFERENCES "public"."voucher_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_analytical_lines" ADD CONSTRAINT "voucher_analytical_lines_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_lines" ADD CONSTRAINT "voucher_lines_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_lines" ADD CONSTRAINT "voucher_lines_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_lines" ADD CONSTRAINT "voucher_lines_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_accounts_code" ON "accounts" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_accounts_type" ON "accounts" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_accounts_partner_class" ON "accounts" USING btree ("partner_class");--> statement-breakpoint
CREATE INDEX "idx_areas_city" ON "areas" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "idx_areas_name" ON "areas" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_attendance_emp" ON "attendance_logs" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_attendance_date" ON "attendance_logs" USING btree ("date");--> statement-breakpoint
CREATE INDEX "idx_audit_module" ON "audit_logs" USING btree ("module");--> statement-breakpoint
CREATE INDEX "idx_audit_action" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "idx_audit_user" ON "audit_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_audit_created" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "auth_attempts_expiry_idx" ON "auth_attempts" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "auth_sessions_expiry_idx" ON "auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_campaigns_slug" ON "campaigns" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_campaigns_status" ON "campaigns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_case_coordinators_name" ON "case_coordinators" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_case_coordinators_active" ON "case_coordinators" USING btree ("active");--> statement-breakpoint
CREATE INDEX "idx_cities_district" ON "cities" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "idx_cities_name" ON "cities" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_companies_name" ON "companies" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_contacts_status" ON "contact_messages" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_cost_centers_code" ON "cost_centers" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_cost_centers_active" ON "cost_centers" USING btree ("active");--> statement-breakpoint
CREATE INDEX "idx_countries_name" ON "countries" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_disb_batch_no" ON "disbursement_batches" USING btree ("batch_no");--> statement-breakpoint
CREATE INDEX "idx_disb_status" ON "disbursement_batches" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_disb_date" ON "disbursement_batches" USING btree ("batch_date");--> statement-breakpoint
CREATE INDEX "idx_dlines_batch" ON "disbursement_lines" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "idx_dlines_donee" ON "disbursement_lines" USING btree ("donee_id");--> statement-breakpoint
CREATE INDEX "idx_dlines_donor" ON "disbursement_lines" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "idx_dlines_month" ON "disbursement_lines" USING btree ("month_key");--> statement-breakpoint
CREATE INDEX "idx_districts_province" ON "districts" USING btree ("province_id");--> statement-breakpoint
CREATE INDEX "idx_districts_name" ON "districts" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_dist_receipt" ON "donation_distributions" USING btree ("receipt_id");--> statement-breakpoint
CREATE INDEX "idx_dist_donor" ON "donation_distributions" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "idx_dist_donee" ON "donation_distributions" USING btree ("donee_id");--> statement-breakpoint
CREATE INDEX "idx_dist_month" ON "donation_distributions" USING btree ("month_key");--> statement-breakpoint
CREATE INDEX "idx_rlines_receipt" ON "donation_receipt_lines" USING btree ("receipt_id");--> statement-breakpoint
CREATE INDEX "idx_rlines_donee" ON "donation_receipt_lines" USING btree ("donee_id");--> statement-breakpoint
CREATE INDEX "idx_rlines_cc" ON "donation_receipt_lines" USING btree ("cost_center_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_receipts_no" ON "donation_receipts" USING btree ("receipt_no");--> statement-breakpoint
CREATE INDEX "idx_receipts_donor" ON "donation_receipts" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "idx_receipts_date" ON "donation_receipts" USING btree ("receipt_date");--> statement-breakpoint
CREATE INDEX "idx_receipts_status" ON "donation_receipts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_donees_name" ON "donees" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_donees_status" ON "donees" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_donees_category" ON "donees" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_donees_city" ON "donees" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "idx_impact_donor" ON "donor_impact_links" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "idx_impact_donee" ON "donor_impact_links" USING btree ("donee_id");--> statement-breakpoint
CREATE INDEX "idx_donors_name" ON "donors" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_donors_membership" ON "donors" USING btree ("membership_no");--> statement-breakpoint
CREATE INDEX "idx_donors_city" ON "donors" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "idx_donors_area" ON "donors" USING btree ("area_id");--> statement-breakpoint
CREATE INDEX "idx_donors_portal_email" ON "donors" USING btree ("portal_email");--> statement-breakpoint
CREATE INDEX "idx_outbox_email" ON "email_outbox" USING btree ("to_email");--> statement-breakpoint
CREATE INDEX "idx_advances_emp" ON "employee_advances" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_advances_status" ON "employee_advances" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_loans_emp" ON "employee_loans" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_loans_status" ON "employee_loans" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_employees_code" ON "employees" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_employees_dept" ON "employees" USING btree ("department");--> statement-breakpoint
CREATE INDEX "idx_employees_status" ON "employees" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "financial_import_refs_key_uq" ON "financial_import_refs" USING btree ("kind","external_ref");--> statement-breakpoint
CREATE INDEX "idx_leads_stage" ON "leads" USING btree ("stage");--> statement-breakpoint
CREATE INDEX "idx_leads_campaign" ON "leads" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "idx_leads_assigned" ON "leads" USING btree ("assigned_to");--> statement-breakpoint
CREATE INDEX "idx_leaves_emp" ON "leave_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_leaves_status" ON "leave_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_media_link" ON "media_assets" USING btree ("link_type","link_id");--> statement-breakpoint
CREATE INDEX "idx_media_type" ON "media_assets" USING btree ("media_type");--> statement-breakpoint
CREATE INDEX "idx_massign_mission" ON "mission_assignments" USING btree ("mission_id");--> statement-breakpoint
CREATE INDEX "idx_massign_vol" ON "mission_assignments" USING btree ("volunteer_id");--> statement-breakpoint
CREATE INDEX "idx_mres_mission" ON "mission_results" USING btree ("mission_id");--> statement-breakpoint
CREATE INDEX "idx_mres_vol" ON "mission_results" USING btree ("volunteer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_mtypes_custom_name" ON "mission_types_custom" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_missions_status" ON "missions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_missions_type" ON "missions" USING btree ("mission_type");--> statement-breakpoint
CREATE INDEX "idx_missions_share" ON "missions" USING btree ("share_on_website");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_nadra_cnic" ON "nadra_records" USING btree ("cnic");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_posts_slug" ON "posts" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_posts_category" ON "posts" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_posts_published" ON "posts" USING btree ("published");--> statement-breakpoint
CREATE INDEX "idx_provinces_country" ON "provinces" USING btree ("country_id");--> statement-breakpoint
CREATE INDEX "idx_provinces_name" ON "provinces" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_remote_emp" ON "remote_work_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_remote_status" ON "remote_work_requests" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_roles_name" ON "roles" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_salary_runs_month" ON "salary_runs" USING btree ("month_key");--> statement-breakpoint
CREATE INDEX "idx_slips_run" ON "salary_slips" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "idx_slips_emp" ON "salary_slips" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_site_pages_slug" ON "site_pages" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_tax_slabs_fy" ON "tax_slabs" USING btree ("fiscal_year");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_users_email" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_users_role" ON "users" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "idx_vendors_name" ON "vendors" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_vendors_city" ON "vendors" USING btree ("city_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_volunteers_email" ON "volunteers" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_volunteers_type" ON "volunteers" USING btree ("volunteer_type");--> statement-breakpoint
CREATE INDEX "idx_vanal_vline" ON "voucher_analytical_lines" USING btree ("voucher_line_id");--> statement-breakpoint
CREATE INDEX "idx_vanal_cc" ON "voucher_analytical_lines" USING btree ("cost_center_id");--> statement-breakpoint
CREATE INDEX "idx_vlines_voucher" ON "voucher_lines" USING btree ("voucher_id");--> statement-breakpoint
CREATE INDEX "idx_vlines_account" ON "voucher_lines" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "idx_vlines_partner" ON "voucher_lines" USING btree ("partner_type","partner_id");--> statement-breakpoint
CREATE INDEX "idx_vlines_cost_center" ON "voucher_lines" USING btree ("cost_center_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_vouchers_no" ON "vouchers" USING btree ("voucher_no");--> statement-breakpoint
CREATE INDEX "idx_vouchers_date" ON "vouchers" USING btree ("voucher_date");--> statement-breakpoint
CREATE INDEX "idx_vouchers_type" ON "vouchers" USING btree ("voucher_type");--> statement-breakpoint
CREATE INDEX "idx_vouchers_status" ON "vouchers" USING btree ("status");
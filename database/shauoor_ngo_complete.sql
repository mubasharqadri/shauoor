--
-- PostgreSQL database dump
--


-- Dumped from database version 15.19 (Debian 15.19-0+deb12u1)
-- Dumped by pg_dump version 15.19 (Debian 15.19-0+deb12u1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.voucher_lines DROP CONSTRAINT IF EXISTS voucher_lines_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.voucher_lines DROP CONSTRAINT IF EXISTS voucher_lines_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.voucher_lines DROP CONSTRAINT IF EXISTS voucher_lines_account_id_accounts_id_fk;
ALTER TABLE IF EXISTS ONLY public.voucher_analytical_lines DROP CONSTRAINT IF EXISTS voucher_analytical_lines_voucher_line_id_voucher_lines_id_fk;
ALTER TABLE IF EXISTS ONLY public.voucher_analytical_lines DROP CONSTRAINT IF EXISTS voucher_analytical_lines_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.vendors DROP CONSTRAINT IF EXISTS vendors_city_id_cities_id_fk;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_role_id_roles_id_fk;
ALTER TABLE IF EXISTS ONLY public.salary_slips DROP CONSTRAINT IF EXISTS salary_slips_run_id_salary_runs_id_fk;
ALTER TABLE IF EXISTS ONLY public.salary_slips DROP CONSTRAINT IF EXISTS salary_slips_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.salary_runs DROP CONSTRAINT IF EXISTS salary_runs_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.remote_work_requests DROP CONSTRAINT IF EXISTS remote_work_requests_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.provinces DROP CONSTRAINT IF EXISTS provinces_country_id_countries_id_fk;
ALTER TABLE IF EXISTS ONLY public.missions DROP CONSTRAINT IF EXISTS missions_province_id_provinces_id_fk;
ALTER TABLE IF EXISTS ONLY public.missions DROP CONSTRAINT IF EXISTS missions_district_id_districts_id_fk;
ALTER TABLE IF EXISTS ONLY public.missions DROP CONSTRAINT IF EXISTS missions_country_id_countries_id_fk;
ALTER TABLE IF EXISTS ONLY public.missions DROP CONSTRAINT IF EXISTS missions_city_id_cities_id_fk;
ALTER TABLE IF EXISTS ONLY public.mission_results DROP CONSTRAINT IF EXISTS mission_results_volunteer_id_volunteers_id_fk;
ALTER TABLE IF EXISTS ONLY public.mission_results DROP CONSTRAINT IF EXISTS mission_results_mission_id_missions_id_fk;
ALTER TABLE IF EXISTS ONLY public.mission_assignments DROP CONSTRAINT IF EXISTS mission_assignments_volunteer_id_volunteers_id_fk;
ALTER TABLE IF EXISTS ONLY public.mission_assignments DROP CONSTRAINT IF EXISTS mission_assignments_mission_id_missions_id_fk;
ALTER TABLE IF EXISTS ONLY public.leave_requests DROP CONSTRAINT IF EXISTS leave_requests_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.leads DROP CONSTRAINT IF EXISTS leads_campaign_id_campaigns_id_fk;
ALTER TABLE IF EXISTS ONLY public.leads DROP CONSTRAINT IF EXISTS leads_assigned_to_users_id_fk;
ALTER TABLE IF EXISTS ONLY public.employee_loans DROP CONSTRAINT IF EXISTS employee_loans_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.employee_loans DROP CONSTRAINT IF EXISTS employee_loans_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.employee_advances DROP CONSTRAINT IF EXISTS employee_advances_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.employee_advances DROP CONSTRAINT IF EXISTS employee_advances_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_province_id_provinces_id_fk;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_district_id_districts_id_fk;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_country_id_countries_id_fk;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_city_id_cities_id_fk;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_area_id_areas_id_fk;
ALTER TABLE IF EXISTS ONLY public.donor_impact_links DROP CONSTRAINT IF EXISTS donor_impact_links_receipt_id_donation_receipts_id_fk;
ALTER TABLE IF EXISTS ONLY public.donor_impact_links DROP CONSTRAINT IF EXISTS donor_impact_links_media_asset_id_media_assets_id_fk;
ALTER TABLE IF EXISTS ONLY public.donor_impact_links DROP CONSTRAINT IF EXISTS donor_impact_links_donor_id_donors_id_fk;
ALTER TABLE IF EXISTS ONLY public.donor_impact_links DROP CONSTRAINT IF EXISTS donor_impact_links_donee_id_donees_id_fk;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_province_id_provinces_id_fk;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_district_id_districts_id_fk;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_country_id_countries_id_fk;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_city_id_cities_id_fk;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_area_id_areas_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipts DROP CONSTRAINT IF EXISTS donation_receipts_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipts DROP CONSTRAINT IF EXISTS donation_receipts_donor_id_donors_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipts DROP CONSTRAINT IF EXISTS donation_receipts_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipt_lines DROP CONSTRAINT IF EXISTS donation_receipt_lines_receipt_id_donation_receipts_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipt_lines DROP CONSTRAINT IF EXISTS donation_receipt_lines_donee_id_donees_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_receipt_lines DROP CONSTRAINT IF EXISTS donation_receipt_lines_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_receipt_line_id_donation_receipt_lines_i;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_receipt_id_donation_receipts_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_donor_id_donors_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_donee_id_donees_id_fk;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.districts DROP CONSTRAINT IF EXISTS districts_province_id_provinces_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_receipt_line_id_donation_receipt_lines_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_receipt_id_donation_receipts_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_donor_id_donors_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_donee_id_donees_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_batch_id_disbursement_batches_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_batches DROP CONSTRAINT IF EXISTS disbursement_batches_voucher_id_vouchers_id_fk;
ALTER TABLE IF EXISTS ONLY public.disbursement_batches DROP CONSTRAINT IF EXISTS disbursement_batches_cost_center_id_cost_centers_id_fk;
ALTER TABLE IF EXISTS ONLY public.case_coordinators DROP CONSTRAINT IF EXISTS case_coordinators_pkey;
ALTER TABLE IF EXISTS ONLY public.case_coordinators DROP CONSTRAINT IF EXISTS case_coordinators_city_id_cities_id_fk;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_district_id_districts_id_fk;
ALTER TABLE IF EXISTS ONLY public.attendance_logs DROP CONSTRAINT IF EXISTS attendance_logs_employee_id_employees_id_fk;
ALTER TABLE IF EXISTS ONLY public.areas DROP CONSTRAINT IF EXISTS areas_city_id_cities_id_fk;
DROP INDEX IF EXISTS public.idx_vouchers_type;
DROP INDEX IF EXISTS public.idx_vouchers_status;
DROP INDEX IF EXISTS public.idx_vouchers_no;
DROP INDEX IF EXISTS public.idx_vouchers_date;
DROP INDEX IF EXISTS public.idx_volunteers_type;
DROP INDEX IF EXISTS public.idx_volunteers_email;
DROP INDEX IF EXISTS public.idx_vlines_voucher;
DROP INDEX IF EXISTS public.idx_vlines_partner;
DROP INDEX IF EXISTS public.idx_vlines_cost_center;
DROP INDEX IF EXISTS public.idx_vlines_account;
DROP INDEX IF EXISTS public.idx_vendors_name;
DROP INDEX IF EXISTS public.idx_vendors_city;
DROP INDEX IF EXISTS public.idx_vanal_vline;
DROP INDEX IF EXISTS public.idx_vanal_cc;
DROP INDEX IF EXISTS public.idx_users_role;
DROP INDEX IF EXISTS public.idx_users_email;
DROP INDEX IF EXISTS public.idx_tax_slabs_fy;
DROP INDEX IF EXISTS public.idx_slips_run;
DROP INDEX IF EXISTS public.idx_slips_emp;
DROP INDEX IF EXISTS public.idx_site_pages_slug;
DROP INDEX IF EXISTS public.idx_salary_runs_month;
DROP INDEX IF EXISTS public.idx_roles_name;
DROP INDEX IF EXISTS public.idx_rlines_receipt;
DROP INDEX IF EXISTS public.idx_rlines_donee;
DROP INDEX IF EXISTS public.idx_rlines_cc;
DROP INDEX IF EXISTS public.idx_remote_status;
DROP INDEX IF EXISTS public.idx_remote_emp;
DROP INDEX IF EXISTS public.idx_receipts_status;
DROP INDEX IF EXISTS public.idx_receipts_no;
DROP INDEX IF EXISTS public.idx_receipts_donor;
DROP INDEX IF EXISTS public.idx_receipts_date;
DROP INDEX IF EXISTS public.idx_provinces_name;
DROP INDEX IF EXISTS public.idx_provinces_country;
DROP INDEX IF EXISTS public.idx_posts_slug;
DROP INDEX IF EXISTS public.idx_posts_published;
DROP INDEX IF EXISTS public.idx_posts_category;
DROP INDEX IF EXISTS public.idx_outbox_email;
DROP INDEX IF EXISTS public.idx_nadra_cnic;
DROP INDEX IF EXISTS public.idx_mtypes_custom_name;
DROP INDEX IF EXISTS public.idx_mres_vol;
DROP INDEX IF EXISTS public.idx_mres_mission;
DROP INDEX IF EXISTS public.idx_missions_type;
DROP INDEX IF EXISTS public.idx_missions_status;
DROP INDEX IF EXISTS public.idx_missions_share;
DROP INDEX IF EXISTS public.idx_media_type;
DROP INDEX IF EXISTS public.idx_media_link;
DROP INDEX IF EXISTS public.idx_massign_vol;
DROP INDEX IF EXISTS public.idx_massign_mission;
DROP INDEX IF EXISTS public.idx_loans_status;
DROP INDEX IF EXISTS public.idx_loans_emp;
DROP INDEX IF EXISTS public.idx_leaves_status;
DROP INDEX IF EXISTS public.idx_leaves_emp;
DROP INDEX IF EXISTS public.idx_leads_stage;
DROP INDEX IF EXISTS public.idx_leads_campaign;
DROP INDEX IF EXISTS public.idx_leads_assigned;
DROP INDEX IF EXISTS public.idx_impact_donor;
DROP INDEX IF EXISTS public.idx_impact_donee;
DROP INDEX IF EXISTS public.idx_employees_status;
DROP INDEX IF EXISTS public.idx_employees_dept;
DROP INDEX IF EXISTS public.idx_employees_code;
DROP INDEX IF EXISTS public.idx_donors_portal_email;
DROP INDEX IF EXISTS public.idx_donors_name;
DROP INDEX IF EXISTS public.idx_donors_membership;
DROP INDEX IF EXISTS public.idx_donors_city;
DROP INDEX IF EXISTS public.idx_donors_area;
DROP INDEX IF EXISTS public.idx_donees_status;
DROP INDEX IF EXISTS public.idx_case_coordinators_active;
DROP INDEX IF EXISTS public.idx_case_coordinators_name;
DROP INDEX IF EXISTS public.idx_donees_name;
DROP INDEX IF EXISTS public.idx_donees_city;
DROP INDEX IF EXISTS public.idx_donees_category;
DROP INDEX IF EXISTS public.idx_dlines_donor;
DROP INDEX IF EXISTS public.idx_dlines_month;
DROP INDEX IF EXISTS public.idx_dlines_donee;
DROP INDEX IF EXISTS public.idx_dlines_batch;
DROP INDEX IF EXISTS public.idx_districts_province;
DROP INDEX IF EXISTS public.idx_districts_name;
DROP INDEX IF EXISTS public.idx_dist_receipt;
DROP INDEX IF EXISTS public.idx_dist_month;
DROP INDEX IF EXISTS public.idx_dist_donor;
DROP INDEX IF EXISTS public.idx_dist_donee;
DROP INDEX IF EXISTS public.idx_disb_status;
DROP INDEX IF EXISTS public.idx_disb_date;
DROP INDEX IF EXISTS public.idx_disb_batch_no;
DROP INDEX IF EXISTS public.idx_countries_name;
DROP INDEX IF EXISTS public.idx_cost_centers_code;
DROP INDEX IF EXISTS public.idx_cost_centers_active;
DROP INDEX IF EXISTS public.idx_contacts_status;
DROP INDEX IF EXISTS public.idx_companies_name;
DROP INDEX IF EXISTS public.idx_cities_name;
DROP INDEX IF EXISTS public.idx_cities_district;
DROP INDEX IF EXISTS public.idx_campaigns_status;
DROP INDEX IF EXISTS public.idx_campaigns_slug;
DROP INDEX IF EXISTS public.idx_audit_user;
DROP INDEX IF EXISTS public.idx_audit_module;
DROP INDEX IF EXISTS public.idx_audit_created;
DROP INDEX IF EXISTS public.idx_audit_action;
DROP INDEX IF EXISTS public.idx_attendance_emp;
DROP INDEX IF EXISTS public.idx_attendance_date;
DROP INDEX IF EXISTS public.idx_areas_name;
DROP INDEX IF EXISTS public.idx_areas_city;
DROP INDEX IF EXISTS public.idx_advances_status;
DROP INDEX IF EXISTS public.idx_advances_emp;
DROP INDEX IF EXISTS public.idx_accounts_type;
DROP INDEX IF EXISTS public.idx_accounts_partner_class;
DROP INDEX IF EXISTS public.idx_accounts_code;
ALTER TABLE IF EXISTS ONLY public.vouchers DROP CONSTRAINT IF EXISTS vouchers_pkey;
ALTER TABLE IF EXISTS ONLY public.voucher_lines DROP CONSTRAINT IF EXISTS voucher_lines_pkey;
ALTER TABLE IF EXISTS ONLY public.voucher_analytical_lines DROP CONSTRAINT IF EXISTS voucher_analytical_lines_pkey;
ALTER TABLE IF EXISTS ONLY public.volunteers DROP CONSTRAINT IF EXISTS volunteers_pkey;
ALTER TABLE IF EXISTS ONLY public.vendors DROP CONSTRAINT IF EXISTS vendors_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.tax_slabs DROP CONSTRAINT IF EXISTS tax_slabs_pkey;
ALTER TABLE IF EXISTS ONLY public.site_pages DROP CONSTRAINT IF EXISTS site_pages_pkey;
ALTER TABLE IF EXISTS ONLY public.salary_slips DROP CONSTRAINT IF EXISTS salary_slips_pkey;
ALTER TABLE IF EXISTS ONLY public.salary_runs DROP CONSTRAINT IF EXISTS salary_runs_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.remote_work_requests DROP CONSTRAINT IF EXISTS remote_work_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.provinces DROP CONSTRAINT IF EXISTS provinces_pkey;
ALTER TABLE IF EXISTS ONLY public.posts DROP CONSTRAINT IF EXISTS posts_pkey;
ALTER TABLE IF EXISTS ONLY public.nadra_records DROP CONSTRAINT IF EXISTS nadra_records_pkey;
ALTER TABLE IF EXISTS ONLY public.missions DROP CONSTRAINT IF EXISTS missions_pkey;
ALTER TABLE IF EXISTS ONLY public.mission_types_custom DROP CONSTRAINT IF EXISTS mission_types_custom_pkey;
ALTER TABLE IF EXISTS ONLY public.mission_results DROP CONSTRAINT IF EXISTS mission_results_pkey;
ALTER TABLE IF EXISTS ONLY public.mission_assignments DROP CONSTRAINT IF EXISTS mission_assignments_pkey;
ALTER TABLE IF EXISTS ONLY public.media_assets DROP CONSTRAINT IF EXISTS media_assets_pkey;
ALTER TABLE IF EXISTS ONLY public.leave_requests DROP CONSTRAINT IF EXISTS leave_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.leads DROP CONSTRAINT IF EXISTS leads_pkey;
ALTER TABLE IF EXISTS ONLY public.employees DROP CONSTRAINT IF EXISTS employees_pkey;
ALTER TABLE IF EXISTS ONLY public.employee_loans DROP CONSTRAINT IF EXISTS employee_loans_pkey;
ALTER TABLE IF EXISTS ONLY public.employee_advances DROP CONSTRAINT IF EXISTS employee_advances_pkey;
ALTER TABLE IF EXISTS ONLY public.email_outbox DROP CONSTRAINT IF EXISTS email_outbox_pkey;
ALTER TABLE IF EXISTS ONLY public.donors DROP CONSTRAINT IF EXISTS donors_pkey;
ALTER TABLE IF EXISTS ONLY public.donor_impact_links DROP CONSTRAINT IF EXISTS donor_impact_links_pkey;
ALTER TABLE IF EXISTS ONLY public.donees DROP CONSTRAINT IF EXISTS donees_pkey;
ALTER TABLE IF EXISTS ONLY public.donation_receipts DROP CONSTRAINT IF EXISTS donation_receipts_pkey;
ALTER TABLE IF EXISTS ONLY public.donation_receipt_lines DROP CONSTRAINT IF EXISTS donation_receipt_lines_pkey;
ALTER TABLE IF EXISTS ONLY public.donation_distributions DROP CONSTRAINT IF EXISTS donation_distributions_pkey;
ALTER TABLE IF EXISTS ONLY public.districts DROP CONSTRAINT IF EXISTS districts_pkey;
ALTER TABLE IF EXISTS ONLY public.disbursement_lines DROP CONSTRAINT IF EXISTS disbursement_lines_pkey;
ALTER TABLE IF EXISTS ONLY public.disbursement_batches DROP CONSTRAINT IF EXISTS disbursement_batches_pkey;
ALTER TABLE IF EXISTS ONLY public.countries DROP CONSTRAINT IF EXISTS countries_pkey;
ALTER TABLE IF EXISTS ONLY public.cost_centers DROP CONSTRAINT IF EXISTS cost_centers_pkey;
ALTER TABLE IF EXISTS ONLY public.contact_messages DROP CONSTRAINT IF EXISTS contact_messages_pkey;
ALTER TABLE IF EXISTS ONLY public.companies DROP CONSTRAINT IF EXISTS companies_pkey;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_pkey;
ALTER TABLE IF EXISTS ONLY public.campaigns DROP CONSTRAINT IF EXISTS campaigns_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.attendance_logs DROP CONSTRAINT IF EXISTS attendance_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.areas DROP CONSTRAINT IF EXISTS areas_pkey;
ALTER TABLE IF EXISTS ONLY public.accounts DROP CONSTRAINT IF EXISTS accounts_pkey;
ALTER TABLE IF EXISTS public.vouchers ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.voucher_lines ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.voucher_analytical_lines ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.volunteers ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.vendors ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.tax_slabs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.site_pages ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.salary_slips ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.salary_runs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.roles ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.remote_work_requests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.provinces ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.posts ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.nadra_records ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.missions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.mission_types_custom ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.mission_results ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.mission_assignments ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.media_assets ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.leave_requests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.leads ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.employees ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.employee_loans ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.employee_advances ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.email_outbox ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donors ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donor_impact_links ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donees ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donation_receipts ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donation_receipt_lines ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.donation_distributions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.districts ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.disbursement_lines ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.disbursement_batches ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.countries ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.cost_centers ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.contact_messages ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.companies ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.cities ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.campaigns ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.attendance_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.areas ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.accounts ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.vouchers_id_seq;
DROP TABLE IF EXISTS public.vouchers;
DROP SEQUENCE IF EXISTS public.voucher_lines_id_seq;
DROP TABLE IF EXISTS public.voucher_lines;
DROP SEQUENCE IF EXISTS public.voucher_analytical_lines_id_seq;
DROP TABLE IF EXISTS public.voucher_analytical_lines;
DROP SEQUENCE IF EXISTS public.volunteers_id_seq;
DROP TABLE IF EXISTS public.volunteers;
DROP SEQUENCE IF EXISTS public.vendors_id_seq;
DROP TABLE IF EXISTS public.vendors;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.tax_slabs_id_seq;
DROP TABLE IF EXISTS public.tax_slabs;
DROP SEQUENCE IF EXISTS public.site_pages_id_seq;
DROP TABLE IF EXISTS public.site_pages;
DROP SEQUENCE IF EXISTS public.salary_slips_id_seq;
DROP TABLE IF EXISTS public.salary_slips;
DROP SEQUENCE IF EXISTS public.salary_runs_id_seq;
DROP TABLE IF EXISTS public.salary_runs;
DROP SEQUENCE IF EXISTS public.roles_id_seq;
DROP TABLE IF EXISTS public.roles;
DROP SEQUENCE IF EXISTS public.remote_work_requests_id_seq;
DROP TABLE IF EXISTS public.remote_work_requests;
DROP SEQUENCE IF EXISTS public.provinces_id_seq;
DROP TABLE IF EXISTS public.provinces;
DROP SEQUENCE IF EXISTS public.posts_id_seq;
DROP TABLE IF EXISTS public.posts;
DROP SEQUENCE IF EXISTS public.nadra_records_id_seq;
DROP TABLE IF EXISTS public.nadra_records;
DROP SEQUENCE IF EXISTS public.missions_id_seq;
DROP TABLE IF EXISTS public.missions;
DROP SEQUENCE IF EXISTS public.mission_types_custom_id_seq;
DROP TABLE IF EXISTS public.mission_types_custom;
DROP SEQUENCE IF EXISTS public.mission_results_id_seq;
DROP TABLE IF EXISTS public.mission_results;
DROP SEQUENCE IF EXISTS public.mission_assignments_id_seq;
DROP TABLE IF EXISTS public.mission_assignments;
DROP SEQUENCE IF EXISTS public.media_assets_id_seq;
DROP TABLE IF EXISTS public.media_assets;
DROP SEQUENCE IF EXISTS public.leave_requests_id_seq;
DROP TABLE IF EXISTS public.leave_requests;
DROP SEQUENCE IF EXISTS public.leads_id_seq;
DROP TABLE IF EXISTS public.leads;
DROP SEQUENCE IF EXISTS public.employees_id_seq;
DROP TABLE IF EXISTS public.employees;
DROP SEQUENCE IF EXISTS public.employee_loans_id_seq;
DROP TABLE IF EXISTS public.employee_loans;
DROP SEQUENCE IF EXISTS public.employee_advances_id_seq;
DROP TABLE IF EXISTS public.employee_advances;
DROP SEQUENCE IF EXISTS public.email_outbox_id_seq;
DROP TABLE IF EXISTS public.email_outbox;
DROP SEQUENCE IF EXISTS public.donors_id_seq;
DROP TABLE IF EXISTS public.donors;
DROP SEQUENCE IF EXISTS public.donor_impact_links_id_seq;
DROP TABLE IF EXISTS public.donor_impact_links;
DROP SEQUENCE IF EXISTS public.donees_id_seq;
DROP TABLE IF EXISTS public.donees;
DROP SEQUENCE IF EXISTS public.donation_receipts_id_seq;
DROP TABLE IF EXISTS public.donation_receipts;
DROP SEQUENCE IF EXISTS public.donation_receipt_lines_id_seq;
DROP TABLE IF EXISTS public.donation_receipt_lines;
DROP SEQUENCE IF EXISTS public.donation_distributions_id_seq;
DROP TABLE IF EXISTS public.donation_distributions;
DROP SEQUENCE IF EXISTS public.districts_id_seq;
DROP TABLE IF EXISTS public.districts;
DROP SEQUENCE IF EXISTS public.disbursement_lines_id_seq;
DROP TABLE IF EXISTS public.disbursement_lines;
DROP SEQUENCE IF EXISTS public.disbursement_batches_id_seq;
DROP TABLE IF EXISTS public.disbursement_batches;
DROP SEQUENCE IF EXISTS public.countries_id_seq;
DROP TABLE IF EXISTS public.countries;
DROP SEQUENCE IF EXISTS public.cost_centers_id_seq;
DROP TABLE IF EXISTS public.cost_centers;
DROP SEQUENCE IF EXISTS public.contact_messages_id_seq;
DROP TABLE IF EXISTS public.contact_messages;
DROP SEQUENCE IF EXISTS public.companies_id_seq;
DROP TABLE IF EXISTS public.companies;
DROP SEQUENCE IF EXISTS public.cities_id_seq;
DROP TABLE IF EXISTS public.cities;
DROP SEQUENCE IF EXISTS public.campaigns_id_seq;
DROP TABLE IF EXISTS public.campaigns;
DROP SEQUENCE IF EXISTS public.audit_logs_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
DROP SEQUENCE IF EXISTS public.attendance_logs_id_seq;
DROP TABLE IF EXISTS public.attendance_logs;
DROP SEQUENCE IF EXISTS public.areas_id_seq;
DROP TABLE IF EXISTS public.areas;
DROP SEQUENCE IF EXISTS public.accounts_id_seq;
DROP TABLE IF EXISTS public.accounts;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id integer NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    opening_balance numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    active boolean DEFAULT true NOT NULL,
    is_control boolean DEFAULT false NOT NULL,
    partner_class text DEFAULT ''::text,
    description text DEFAULT ''::text
);


--
-- Name: accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.accounts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: accounts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.accounts_id_seq OWNED BY public.accounts.id;


--
-- Name: areas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.areas (
    id integer NOT NULL,
    city_id integer NOT NULL,
    name text NOT NULL
);


--
-- Name: areas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.areas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: areas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.areas_id_seq OWNED BY public.areas.id;


--
-- Name: attendance_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_logs (
    id integer NOT NULL,
    employee_id integer NOT NULL,
    date text NOT NULL,
    status text DEFAULT 'Present'::text NOT NULL,
    office_time_in text DEFAULT '09:00'::text,
    office_time_out text DEFAULT '17:00'::text,
    check_in text DEFAULT ''::text,
    check_out text DEFAULT ''::text,
    late_minutes integer DEFAULT 0 NOT NULL,
    mode text DEFAULT 'office'::text NOT NULL,
    remarks text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: attendance_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attendance_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attendance_logs_id_seq OWNED BY public.attendance_logs.id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id integer NOT NULL,
    user_id integer,
    user_name text DEFAULT 'System'::text,
    module text NOT NULL,
    action text NOT NULL,
    record_id text DEFAULT ''::text,
    summary text DEFAULT ''::text,
    changes jsonb DEFAULT '{}'::jsonb,
    ip_address text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id integer NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    type text DEFAULT 'Event'::text NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    start_date text DEFAULT ''::text,
    end_date text DEFAULT ''::text,
    target_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    raised_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    description text DEFAULT ''::text,
    cover_image text DEFAULT ''::text,
    featured boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: campaigns_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.campaigns_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: campaigns_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.campaigns_id_seq OWNED BY public.campaigns.id;


--
-- Name: case_coordinators; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.case_coordinators (
    id integer NOT NULL,
    code text DEFAULT ''::text,
    name text NOT NULL,
    designation text DEFAULT ''::text,
    phone text DEFAULT ''::text,
    mobile text DEFAULT ''::text,
    email text DEFAULT ''::text,
    cnic text DEFAULT ''::text,
    city_id integer,
    address text DEFAULT ''::text,
    active boolean DEFAULT true NOT NULL,
    remarks text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: case_coordinators_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.case_coordinators_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: case_coordinators_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.case_coordinators_id_seq OWNED BY public.case_coordinators.id;


--
-- Name: cities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cities (
    id integer NOT NULL,
    district_id integer NOT NULL,
    name text NOT NULL
);


--
-- Name: cities_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cities_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cities_id_seq OWNED BY public.cities.id;


--
-- Name: companies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.companies (
    id integer NOT NULL,
    name text NOT NULL,
    tagline text DEFAULT ''::text,
    email text DEFAULT ''::text,
    phone text DEFAULT ''::text,
    address text DEFAULT ''::text,
    city text DEFAULT ''::text,
    country text DEFAULT 'Pakistan'::text,
    reg_no text DEFAULT ''::text,
    ntn text DEFAULT ''::text,
    logo_url text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: companies_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.companies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: companies_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.companies_id_seq OWNED BY public.companies.id;


--
-- Name: contact_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contact_messages (
    id integer NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    phone text DEFAULT ''::text,
    subject text DEFAULT ''::text,
    message text NOT NULL,
    status text DEFAULT 'New'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: contact_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.contact_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: contact_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.contact_messages_id_seq OWNED BY public.contact_messages.id;


--
-- Name: cost_centers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cost_centers (
    id integer NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text,
    active boolean DEFAULT true NOT NULL
);


--
-- Name: cost_centers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cost_centers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cost_centers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cost_centers_id_seq OWNED BY public.cost_centers.id;


--
-- Name: countries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.countries (
    id integer NOT NULL,
    name text NOT NULL,
    iso_code text DEFAULT ''::text,
    phone_code text DEFAULT ''::text
);


--
-- Name: countries_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.countries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: countries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.countries_id_seq OWNED BY public.countries.id;


--
-- Name: disbursement_batches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.disbursement_batches (
    id integer NOT NULL,
    batch_no text NOT NULL,
    title text NOT NULL,
    batch_date text NOT NULL,
    cost_center_id integer,
    voucher_type text DEFAULT 'CPV'::text NOT NULL,
    voucher_id integer,
    voucher_no text DEFAULT ''::text,
    total_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    notes text DEFAULT ''::text,
    status text DEFAULT 'draft'::text NOT NULL,
    generated_by text DEFAULT 'System'::text,
    generated_at timestamp without time zone DEFAULT now(),
    approved_by text DEFAULT ''::text,
    approved_at timestamp without time zone,
    proceeded_by text DEFAULT ''::text,
    proceeded_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: disbursement_batches_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.disbursement_batches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: disbursement_batches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.disbursement_batches_id_seq OWNED BY public.disbursement_batches.id;


--
-- Name: disbursement_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.disbursement_lines (
    id integer NOT NULL,
    batch_id integer NOT NULL,
    receipt_id integer,
    receipt_line_id integer,
    receipt_no text DEFAULT ''::text,
    receipt_serial integer DEFAULT 1,
    receipt_date text DEFAULT ''::text,
    donor_id integer,
    donor_name text DEFAULT ''::text,
    donee_id integer,
    donee_name text DEFAULT ''::text,
    donee_category text DEFAULT ''::text,
    cost_center_id integer,
    program_name text DEFAULT ''::text,
    instrument_no text DEFAULT ''::text,
    instrument_date text DEFAULT ''::text,
    month_key text DEFAULT ''::text,
    paid_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    remarks text DEFAULT ''::text
);


--
-- Name: disbursement_lines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.disbursement_lines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: disbursement_lines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.disbursement_lines_id_seq OWNED BY public.disbursement_lines.id;


--
-- Name: districts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.districts (
    id integer NOT NULL,
    province_id integer NOT NULL,
    name text NOT NULL
);


--
-- Name: districts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.districts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: districts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.districts_id_seq OWNED BY public.districts.id;


--
-- Name: donation_distributions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donation_distributions (
    id integer NOT NULL,
    receipt_id integer NOT NULL,
    receipt_line_id integer NOT NULL,
    donor_id integer NOT NULL,
    donee_id integer,
    cost_center_id integer,
    month_key text NOT NULL,
    month_label text NOT NULL,
    amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    disbursed_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL
);


--
-- Name: donation_distributions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donation_distributions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donation_distributions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donation_distributions_id_seq OWNED BY public.donation_distributions.id;


--
-- Name: donation_receipt_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donation_receipt_lines (
    id integer NOT NULL,
    receipt_id integer NOT NULL,
    serial_no integer DEFAULT 1 NOT NULL,
    donee_id integer,
    category text DEFAULT 'General Relief'::text,
    cost_center_id integer,
    amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    from_date text NOT NULL,
    to_date text NOT NULL,
    remarks text DEFAULT ''::text
);


--
-- Name: donation_receipt_lines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donation_receipt_lines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donation_receipt_lines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donation_receipt_lines_id_seq OWNED BY public.donation_receipt_lines.id;


--
-- Name: donation_receipts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donation_receipts (
    id integer NOT NULL,
    receipt_no text NOT NULL,
    receipt_date text NOT NULL,
    donation_date text NOT NULL,
    donor_id integer NOT NULL,
    restrict_fund boolean DEFAULT false NOT NULL,
    cost_center_id integer,
    instrument_no text DEFAULT ''::text,
    instrument_date text DEFAULT ''::text,
    voucher_type text DEFAULT 'BRV'::text NOT NULL,
    voucher_id integer,
    voucher_no text DEFAULT ''::text,
    total_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    purpose text DEFAULT 'Program'::text NOT NULL,
    admin_share_percent numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    admin_share_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    program_amount numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    remarks text DEFAULT ''::text,
    status text DEFAULT 'active'::text NOT NULL,
    created_by text DEFAULT 'System'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: donation_receipts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donation_receipts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donation_receipts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donation_receipts_id_seq OWNED BY public.donation_receipts.id;


--
-- Name: donees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donees (
    id integer NOT NULL,
    name text NOT NULL,
    donee_type text DEFAULT 'Family'::text NOT NULL,
    category text DEFAULT 'Widow'::text NOT NULL,
    problem_type text DEFAULT 'Poverty'::text NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    picture_url text DEFAULT ''::text,
    cnic text DEFAULT ''::text,
    guardian_name text DEFAULT ''::text,
    gender text DEFAULT 'Female'::text,
    dob text DEFAULT ''::text,
    religion text DEFAULT 'Islam'::text,
    nationality text DEFAULT 'Pakistani'::text,
    qualification text DEFAULT 'Primary'::text,
    occupation text DEFAULT 'Homemaker'::text,
    contact_person text DEFAULT ''::text,
    phone text DEFAULT ''::text,
    mobile text DEFAULT ''::text,
    email text DEFAULT ''::text,
    country_id integer,
    province_id integer,
    district_id integer,
    city_id integer,
    area_id integer,
    address text DEFAULT ''::text,
    stn text DEFAULT ''::text,
    ntn text DEFAULT ''::text,
    membership_no text DEFAULT ''::text,
    membership_date text DEFAULT ''::text,
    registered_no text DEFAULT ''::text,
    home_status text DEFAULT 'Rented'::text,
    family_members integer DEFAULT 1,
    men_members integer DEFAULT 0,
    women_members integer DEFAULT 1,
    boy_members integer DEFAULT 0,
    girl_members integer DEFAULT 0,
    family_income numeric(12,2) DEFAULT '0'::numeric,
    personal_income numeric(12,2) DEFAULT '0'::numeric,
    work_ability text DEFAULT 'Partial'::text,
    case_history text DEFAULT ''::text,
    introducer text DEFAULT ''::text,
    introducer_phone text DEFAULT ''::text,
    case_coordinator text DEFAULT ''::text,
    case_coordinator_id integer,
    account_title text DEFAULT ''::text,
    account_no text DEFAULT ''::text,
    bank_name text DEFAULT ''::text,
    remarks text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: donees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donees_id_seq OWNED BY public.donees.id;


--
-- Name: donor_impact_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donor_impact_links (
    id integer NOT NULL,
    donor_id integer NOT NULL,
    donee_id integer NOT NULL,
    receipt_id integer,
    media_asset_id integer,
    note text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: donor_impact_links_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donor_impact_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donor_impact_links_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donor_impact_links_id_seq OWNED BY public.donor_impact_links.id;


--
-- Name: donors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.donors (
    id integer NOT NULL,
    name text NOT NULL,
    donor_type text DEFAULT 'Individual'::text NOT NULL,
    picture_url text DEFAULT ''::text,
    cnic text DEFAULT ''::text,
    guardian_name text DEFAULT ''::text,
    gender text DEFAULT 'Male'::text,
    dob text DEFAULT ''::text,
    occupation text DEFAULT ''::text,
    nationality text DEFAULT 'Pakistani'::text,
    religion text DEFAULT 'Islam'::text,
    blood_group text DEFAULT ''::text,
    membership_no text DEFAULT ''::text,
    membership_date text DEFAULT ''::text,
    registered_no text DEFAULT ''::text,
    ntn text DEFAULT ''::text,
    stn text DEFAULT ''::text,
    country_id integer,
    province_id integer,
    district_id integer,
    city_id integer,
    area_id integer,
    contact_person text DEFAULT ''::text,
    phone text DEFAULT ''::text,
    mobile text DEFAULT ''::text,
    email text DEFAULT ''::text,
    address text DEFAULT ''::text,
    permanent_address text DEFAULT ''::text,
    support_type text DEFAULT 'Monthly'::text,
    support_through text DEFAULT 'Bank'::text,
    introducer text DEFAULT ''::text,
    anonymous boolean DEFAULT false NOT NULL,
    destitute_name text DEFAULT ''::text,
    destitute_address text DEFAULT ''::text,
    destitute_contact text DEFAULT ''::text,
    portal_email text DEFAULT ''::text,
    password_hash text DEFAULT ''::text,
    portal_active boolean DEFAULT false NOT NULL,
    remarks text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: donors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.donors_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: donors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.donors_id_seq OWNED BY public.donors.id;


--
-- Name: email_outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_outbox (
    id integer NOT NULL,
    to_email text NOT NULL,
    subject text NOT NULL,
    body text DEFAULT ''::text,
    attachment_name text DEFAULT ''::text,
    module text DEFAULT 'donations'::text,
    record_id text DEFAULT ''::text,
    status text DEFAULT 'Sent'::text NOT NULL,
    sent_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: email_outbox_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.email_outbox_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: email_outbox_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.email_outbox_id_seq OWNED BY public.email_outbox.id;


--
-- Name: employee_advances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_advances (
    id integer NOT NULL,
    employee_id integer NOT NULL,
    advance_type text DEFAULT 'Advance for the month'::text NOT NULL,
    month_key text NOT NULL,
    amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    reason text DEFAULT ''::text,
    status text DEFAULT 'Pending'::text NOT NULL,
    approved_by text DEFAULT ''::text,
    approved_at timestamp without time zone,
    voucher_id integer,
    voucher_no text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: employee_advances_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employee_advances_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employee_advances_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employee_advances_id_seq OWNED BY public.employee_advances.id;


--
-- Name: employee_loans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_loans (
    id integer NOT NULL,
    employee_id integer NOT NULL,
    amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    installments integer DEFAULT 6 NOT NULL,
    start_date text NOT NULL,
    monthly_deduction numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    paid_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    remaining_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    approved_by text DEFAULT ''::text,
    approved_at timestamp without time zone,
    voucher_id integer,
    voucher_no text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: employee_loans_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employee_loans_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employee_loans_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employee_loans_id_seq OWNED BY public.employee_loans.id;


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id integer NOT NULL,
    code text NOT NULL,
    full_name text NOT NULL,
    surname text DEFAULT ''::text,
    designation text NOT NULL,
    previous_designation text DEFAULT ''::text,
    department text NOT NULL,
    transferred_from text DEFAULT ''::text,
    date_of_joining text NOT NULL,
    probation_months integer DEFAULT 3 NOT NULL,
    time_in text DEFAULT '09:00'::text NOT NULL,
    time_out text DEFAULT '17:00'::text NOT NULL,
    salary numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    commission_honor numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    resign_date text DEFAULT ''::text,
    resign_reason text DEFAULT ''::text,
    rejoin_date text DEFAULT ''::text,
    rejoin_reason text DEFAULT ''::text,
    cnic text DEFAULT ''::text,
    nadra_verified boolean DEFAULT false NOT NULL,
    father_husband_guardian text DEFAULT ''::text,
    dob text DEFAULT ''::text,
    gender text DEFAULT 'Male'::text,
    phone text DEFAULT ''::text,
    email text DEFAULT ''::text,
    current_address text DEFAULT ''::text,
    permanent_address text DEFAULT ''::text,
    photo_url text DEFAULT ''::text,
    resign_history jsonb DEFAULT '[]'::jsonb,
    qualifications jsonb DEFAULT '[]'::jsonb,
    experience jsonb DEFAULT '[]'::jsonb,
    family jsonb DEFAULT '[]'::jsonb,
    salary_history jsonb DEFAULT '[]'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: employees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employees_id_seq OWNED BY public.employees.id;


--
-- Name: leads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leads (
    id integer NOT NULL,
    name text NOT NULL,
    phone text DEFAULT ''::text,
    email text DEFAULT ''::text,
    source text DEFAULT 'Website'::text NOT NULL,
    stage text DEFAULT 'New'::text NOT NULL,
    campaign_id integer,
    assigned_to integer,
    notes text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: leads_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.leads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: leads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.leads_id_seq OWNED BY public.leads.id;


--
-- Name: leave_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_requests (
    id integer NOT NULL,
    employee_id integer NOT NULL,
    leave_type text DEFAULT 'Casual'::text NOT NULL,
    from_date text NOT NULL,
    to_date text NOT NULL,
    days integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'Pending'::text NOT NULL,
    reason text DEFAULT ''::text,
    approved_by text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: leave_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.leave_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: leave_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.leave_requests_id_seq OWNED BY public.leave_requests.id;


--
-- Name: media_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.media_assets (
    id integer NOT NULL,
    title text NOT NULL,
    file_name text DEFAULT ''::text,
    url text NOT NULL,
    media_type text DEFAULT 'image'::text NOT NULL,
    link_type text DEFAULT 'General'::text NOT NULL,
    link_id integer,
    link_label text DEFAULT ''::text,
    caption text DEFAULT ''::text,
    uploaded_by text DEFAULT 'System'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: media_assets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.media_assets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: media_assets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.media_assets_id_seq OWNED BY public.media_assets.id;


--
-- Name: mission_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mission_assignments (
    id integer NOT NULL,
    mission_id integer NOT NULL,
    volunteer_id integer NOT NULL,
    note text DEFAULT ''::text,
    joined_via_public boolean DEFAULT false NOT NULL,
    status text DEFAULT 'Assigned'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: mission_assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mission_assignments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mission_assignments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mission_assignments_id_seq OWNED BY public.mission_assignments.id;


--
-- Name: mission_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mission_results (
    id integer NOT NULL,
    mission_id integer NOT NULL,
    volunteer_id integer NOT NULL,
    outcome text DEFAULT 'success'::text NOT NULL,
    feedback text DEFAULT ''::text,
    location text DEFAULT ''::text,
    share_on_website boolean DEFAULT true NOT NULL,
    media_urls jsonb DEFAULT '[]'::jsonb,
    submitted_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: mission_results_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mission_results_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mission_results_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mission_results_id_seq OWNED BY public.mission_results.id;


--
-- Name: mission_types_custom; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mission_types_custom (
    id integer NOT NULL,
    name text NOT NULL,
    proposed_by text DEFAULT ''::text,
    confirmed boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: mission_types_custom_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mission_types_custom_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mission_types_custom_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mission_types_custom_id_seq OWNED BY public.mission_types_custom.id;


--
-- Name: missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.missions (
    id integer NOT NULL,
    title text NOT NULL,
    mission_type text DEFAULT 'Relief'::text NOT NULL,
    custom_type text DEFAULT ''::text,
    urgency text DEFAULT 'High'::text NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    mission_date text NOT NULL,
    due_date text DEFAULT ''::text,
    country_id integer,
    province_id integer,
    district_id integer,
    city_id integer,
    area_text text DEFAULT ''::text,
    area_other text DEFAULT ''::text,
    max_helpers integer DEFAULT 10,
    share_on_website boolean DEFAULT true NOT NULL,
    description text DEFAULT ''::text,
    notes text DEFAULT ''::text,
    created_by text DEFAULT 'System'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: missions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.missions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: missions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.missions_id_seq OWNED BY public.missions.id;


--
-- Name: nadra_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nadra_records (
    id integer NOT NULL,
    cnic text NOT NULL,
    full_name text NOT NULL,
    father_name text NOT NULL,
    dob text NOT NULL,
    gender text NOT NULL,
    address text NOT NULL
);


--
-- Name: nadra_records_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.nadra_records_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: nadra_records_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.nadra_records_id_seq OWNED BY public.nadra_records.id;


--
-- Name: posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts (
    id integer NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    category text DEFAULT 'Story'::text NOT NULL,
    excerpt text DEFAULT ''::text,
    body text DEFAULT ''::text,
    cover_image text DEFAULT ''::text,
    author text DEFAULT 'Shauoor Editorial'::text,
    published boolean DEFAULT true NOT NULL,
    published_at text DEFAULT ''::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: posts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.posts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: posts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.posts_id_seq OWNED BY public.posts.id;


--
-- Name: provinces; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.provinces (
    id integer NOT NULL,
    country_id integer NOT NULL,
    name text NOT NULL
);


--
-- Name: provinces_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.provinces_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: provinces_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.provinces_id_seq OWNED BY public.provinces.id;


--
-- Name: remote_work_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.remote_work_requests (
    id integer NOT NULL,
    employee_id integer NOT NULL,
    from_date text NOT NULL,
    to_date text NOT NULL,
    location text DEFAULT ''::text,
    reason text DEFAULT ''::text,
    status text DEFAULT 'Pending'::text NOT NULL,
    approved_by text DEFAULT ''::text,
    approved_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: remote_work_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.remote_work_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: remote_work_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.remote_work_requests_id_seq OWNED BY public.remote_work_requests.id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text,
    permissions jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- Name: salary_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.salary_runs (
    id integer NOT NULL,
    month_key text NOT NULL,
    month_label text NOT NULL,
    total_gross numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    total_tax numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    total_deductions numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    total_net numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    employee_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'Posted'::text NOT NULL,
    voucher_id integer,
    created_by text DEFAULT 'System'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: salary_runs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.salary_runs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: salary_runs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.salary_runs_id_seq OWNED BY public.salary_runs.id;


--
-- Name: salary_slips; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.salary_slips (
    id integer NOT NULL,
    run_id integer NOT NULL,
    employee_id integer NOT NULL,
    basic_salary numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    allowances numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    other_deductions numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    other_deduction_desc text DEFAULT ''::text,
    tax_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    loan_deduction numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    advance_deduction numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    gross_salary numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    net_salary numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    status text DEFAULT 'Paid'::text NOT NULL
);


--
-- Name: salary_slips_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.salary_slips_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: salary_slips_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.salary_slips_id_seq OWNED BY public.salary_slips.id;


--
-- Name: site_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_pages (
    id integer NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    subtitle text DEFAULT ''::text,
    body jsonb DEFAULT '{}'::jsonb,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: site_pages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.site_pages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: site_pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.site_pages_id_seq OWNED BY public.site_pages.id;


--
-- Name: tax_slabs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tax_slabs (
    id integer NOT NULL,
    fiscal_year text DEFAULT '2024-25'::text NOT NULL,
    min_income numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    max_income numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    fixed_tax numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    rate_percent numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    active boolean DEFAULT true NOT NULL
);


--
-- Name: tax_slabs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tax_slabs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tax_slabs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tax_slabs_id_seq OWNED BY public.tax_slabs.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    role_id integer,
    active boolean DEFAULT true NOT NULL,
    last_login timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: vendors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendors (
    id integer NOT NULL,
    name text NOT NULL,
    vendor_type text DEFAULT 'Supplier'::text NOT NULL,
    cnic text DEFAULT ''::text,
    ntn text DEFAULT ''::text,
    phone text DEFAULT ''::text,
    email text DEFAULT ''::text,
    address text DEFAULT ''::text,
    city_id integer,
    opening_balance numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: vendors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vendors_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vendors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vendors_id_seq OWNED BY public.vendors.id;


--
-- Name: volunteers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.volunteers (
    id integer NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    phone text DEFAULT ''::text,
    city text DEFAULT ''::text,
    volunteer_type text DEFAULT 'Citizen'::text NOT NULL,
    skills text DEFAULT ''::text,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: volunteers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.volunteers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: volunteers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.volunteers_id_seq OWNED BY public.volunteers.id;


--
-- Name: voucher_analytical_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.voucher_analytical_lines (
    id integer NOT NULL,
    voucher_line_id integer NOT NULL,
    cost_center_id integer NOT NULL,
    percentage numeric(5,2) DEFAULT '100'::numeric NOT NULL,
    amount numeric(14,2) DEFAULT '0'::numeric NOT NULL
);


--
-- Name: voucher_analytical_lines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.voucher_analytical_lines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: voucher_analytical_lines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.voucher_analytical_lines_id_seq OWNED BY public.voucher_analytical_lines.id;


--
-- Name: voucher_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.voucher_lines (
    id integer NOT NULL,
    voucher_id integer NOT NULL,
    line_no integer DEFAULT 1 NOT NULL,
    account_id integer NOT NULL,
    debit numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    credit numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    narration text DEFAULT ''::text,
    partner_type text DEFAULT ''::text,
    partner_id integer,
    partner_name text DEFAULT ''::text,
    cost_center_id integer
);


--
-- Name: voucher_lines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.voucher_lines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: voucher_lines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.voucher_lines_id_seq OWNED BY public.voucher_lines.id;


--
-- Name: vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vouchers (
    id integer NOT NULL,
    voucher_no text NOT NULL,
    voucher_type text NOT NULL,
    voucher_date text NOT NULL,
    narration text DEFAULT ''::text,
    total_debit numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    total_credit numeric(14,2) DEFAULT '0'::numeric NOT NULL,
    status text DEFAULT 'posted'::text NOT NULL,
    source_module text DEFAULT 'accounting'::text,
    source_id integer,
    created_by text DEFAULT 'System'::text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: vouchers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vouchers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vouchers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vouchers_id_seq OWNED BY public.vouchers.id;


--
-- Name: accounts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts ALTER COLUMN id SET DEFAULT nextval('public.accounts_id_seq'::regclass);


--
-- Name: areas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas ALTER COLUMN id SET DEFAULT nextval('public.areas_id_seq'::regclass);


--
-- Name: attendance_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_logs ALTER COLUMN id SET DEFAULT nextval('public.attendance_logs_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: campaigns id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns ALTER COLUMN id SET DEFAULT nextval('public.campaigns_id_seq'::regclass);


--
-- Name: cities id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_coordinators ALTER COLUMN id SET DEFAULT nextval('public.case_coordinators_id_seq'::regclass);
ALTER TABLE ONLY public.cities ALTER COLUMN id SET DEFAULT nextval('public.cities_id_seq'::regclass);


--
-- Name: companies id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.companies ALTER COLUMN id SET DEFAULT nextval('public.companies_id_seq'::regclass);


--
-- Name: contact_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_messages ALTER COLUMN id SET DEFAULT nextval('public.contact_messages_id_seq'::regclass);


--
-- Name: cost_centers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cost_centers ALTER COLUMN id SET DEFAULT nextval('public.cost_centers_id_seq'::regclass);


--
-- Name: countries id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.countries ALTER COLUMN id SET DEFAULT nextval('public.countries_id_seq'::regclass);


--
-- Name: disbursement_batches id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_batches ALTER COLUMN id SET DEFAULT nextval('public.disbursement_batches_id_seq'::regclass);


--
-- Name: disbursement_lines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines ALTER COLUMN id SET DEFAULT nextval('public.disbursement_lines_id_seq'::regclass);


--
-- Name: districts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.districts ALTER COLUMN id SET DEFAULT nextval('public.districts_id_seq'::regclass);


--
-- Name: donation_distributions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions ALTER COLUMN id SET DEFAULT nextval('public.donation_distributions_id_seq'::regclass);


--
-- Name: donation_receipt_lines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipt_lines ALTER COLUMN id SET DEFAULT nextval('public.donation_receipt_lines_id_seq'::regclass);


--
-- Name: donation_receipts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipts ALTER COLUMN id SET DEFAULT nextval('public.donation_receipts_id_seq'::regclass);


--
-- Name: donees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees ALTER COLUMN id SET DEFAULT nextval('public.donees_id_seq'::regclass);


--
-- Name: donor_impact_links id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links ALTER COLUMN id SET DEFAULT nextval('public.donor_impact_links_id_seq'::regclass);


--
-- Name: donors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors ALTER COLUMN id SET DEFAULT nextval('public.donors_id_seq'::regclass);


--
-- Name: email_outbox id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_outbox ALTER COLUMN id SET DEFAULT nextval('public.email_outbox_id_seq'::regclass);


--
-- Name: employee_advances id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_advances ALTER COLUMN id SET DEFAULT nextval('public.employee_advances_id_seq'::regclass);


--
-- Name: employee_loans id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_loans ALTER COLUMN id SET DEFAULT nextval('public.employee_loans_id_seq'::regclass);


--
-- Name: employees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees ALTER COLUMN id SET DEFAULT nextval('public.employees_id_seq'::regclass);


--
-- Name: leads id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads ALTER COLUMN id SET DEFAULT nextval('public.leads_id_seq'::regclass);


--
-- Name: leave_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_requests ALTER COLUMN id SET DEFAULT nextval('public.leave_requests_id_seq'::regclass);


--
-- Name: media_assets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets ALTER COLUMN id SET DEFAULT nextval('public.media_assets_id_seq'::regclass);


--
-- Name: mission_assignments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_assignments ALTER COLUMN id SET DEFAULT nextval('public.mission_assignments_id_seq'::regclass);


--
-- Name: mission_results id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_results ALTER COLUMN id SET DEFAULT nextval('public.mission_results_id_seq'::regclass);


--
-- Name: mission_types_custom id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_types_custom ALTER COLUMN id SET DEFAULT nextval('public.mission_types_custom_id_seq'::regclass);


--
-- Name: missions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions ALTER COLUMN id SET DEFAULT nextval('public.missions_id_seq'::regclass);


--
-- Name: nadra_records id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nadra_records ALTER COLUMN id SET DEFAULT nextval('public.nadra_records_id_seq'::regclass);


--
-- Name: posts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts ALTER COLUMN id SET DEFAULT nextval('public.posts_id_seq'::regclass);


--
-- Name: provinces id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.provinces ALTER COLUMN id SET DEFAULT nextval('public.provinces_id_seq'::regclass);


--
-- Name: remote_work_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_work_requests ALTER COLUMN id SET DEFAULT nextval('public.remote_work_requests_id_seq'::regclass);


--
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- Name: salary_runs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_runs ALTER COLUMN id SET DEFAULT nextval('public.salary_runs_id_seq'::regclass);


--
-- Name: salary_slips id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_slips ALTER COLUMN id SET DEFAULT nextval('public.salary_slips_id_seq'::regclass);


--
-- Name: site_pages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_pages ALTER COLUMN id SET DEFAULT nextval('public.site_pages_id_seq'::regclass);


--
-- Name: tax_slabs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tax_slabs ALTER COLUMN id SET DEFAULT nextval('public.tax_slabs_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: vendors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors ALTER COLUMN id SET DEFAULT nextval('public.vendors_id_seq'::regclass);


--
-- Name: volunteers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.volunteers ALTER COLUMN id SET DEFAULT nextval('public.volunteers_id_seq'::regclass);


--
-- Name: voucher_analytical_lines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_analytical_lines ALTER COLUMN id SET DEFAULT nextval('public.voucher_analytical_lines_id_seq'::regclass);


--
-- Name: voucher_lines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_lines ALTER COLUMN id SET DEFAULT nextval('public.voucher_lines_id_seq'::regclass);


--
-- Name: vouchers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers ALTER COLUMN id SET DEFAULT nextval('public.vouchers_id_seq'::regclass);


--
-- Data for Name: accounts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (1, '1000', 'Cash in Hand', 'Asset', 350000.00, true, false, '', 'Main society cash drawer');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (2, '1010', 'Meezan Bank Main Welfare', 'Asset', 2450000.00, true, false, '', 'Primary bank account');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (3, '1020', 'HBL Zakat Restricted Fund', 'Asset', 1800000.00, true, false, '', 'Dedicated Zakat account');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (4, '1100', 'Donor Receivable Control', 'Asset', 0.00, true, true, 'donor', 'Control account for donor pledge subledger');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (5, '1200', 'Staff Advances Receivable', 'Asset', 0.00, true, false, '', 'Monthly employee salary advances');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (6, '1210', 'Staff Loans Receivable', 'Asset', 0.00, true, false, '', 'Long-term employee loans');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (7, '1500', 'Maan Ghar Property & Equipment', 'Asset', 6500000.00, true, false, '', 'Shelter building & solar equipment');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (8, '2000', 'Donee Welfare Payable Control', 'Liability', 0.00, true, true, 'donee', 'Control account for beneficiary subledger');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (10, '2300', 'Payroll Tax & Deductions Payable', 'Liability', 0.00, true, false, '', 'Withholding income tax payable');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (12, '4000', 'General Donation Income', 'Income', 0.00, true, false, '', 'Voluntary Sadaqah & general donations');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (13, '4010', 'Zakat Donation Income', 'Income', 0.00, true, false, '', 'Zakat receipts for eligible donees');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (14, '4020', 'Campaign Sponsorship Income', 'Income', 0.00, true, false, '', 'Corporate & event campaign inflows');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (15, '5000', 'Welfare Relief & Ration Expense', 'Expense', 0.00, true, false, '', 'Monthly family support & ration bags');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (16, '5010', 'Medical & Hospital Assistance', 'Expense', 0.00, true, false, '', 'Surgeries, medicines & dialysis');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (17, '5020', 'Orphan Education Stipends', 'Expense', 0.00, true, false, '', 'School fees, books & uniforms');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (18, '5030', 'Maan Ghar Care & Shelter Expense', 'Expense', 0.00, true, false, '', 'Shelter meals, utilities & nursing');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (19, '5040', 'Clean Water Well Construction', 'Expense', 0.00, true, false, '', 'Borehole drilling & solar pumps');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (20, '5100', 'Staff Salaries & Allowances', 'Expense', 0.00, true, false, '', 'Monthly payroll expense');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (21, '5200', 'Field Logistics & Admin Expense', 'Expense', 0.00, true, false, '', 'Fuel, printing, communications');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (9, '2200', 'Vendor Payable Control', 'Liability', 165000.00, true, true, 'vendor', 'Control account for vendor subledger');
INSERT INTO public.accounts (id, code, name, type, opening_balance, active, is_control, partner_class, description) VALUES (11, '3000', 'General Welfare Capital Fund', 'Equity', 10935000.00, true, false, '', 'Opening unrestricted net assets');


--
-- Data for Name: areas; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.areas (id, city_id, name) VALUES (1, 1, 'Gulberg III');
INSERT INTO public.areas (id, city_id, name) VALUES (2, 1, 'Model Town');
INSERT INTO public.areas (id, city_id, name) VALUES (3, 1, 'Johar Town');
INSERT INTO public.areas (id, city_id, name) VALUES (4, 1, 'DHA Phase 5');
INSERT INTO public.areas (id, city_id, name) VALUES (5, 2, 'Satellite Town');
INSERT INTO public.areas (id, city_id, name) VALUES (6, 3, 'Clifton Block 4');
INSERT INTO public.areas (id, city_id, name) VALUES (7, 4, 'Hayatabad Phase 2');


--
-- Data for Name: attendance_logs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.attendance_logs (id, employee_id, date, status, office_time_in, office_time_out, check_in, check_out, late_minutes, mode, remarks, created_at) VALUES (1, 1, '2026-11-09', 'Present', '09:00', '17:30', '08:55', '17:35', 0, 'office', '', '2026-11-09 10:42:48.168079');
INSERT INTO public.attendance_logs (id, employee_id, date, status, office_time_in, office_time_out, check_in, check_out, late_minutes, mode, remarks, created_at) VALUES (2, 2, '2026-11-09', 'Present', '09:00', '17:00', '09:02', '17:05', 2, 'office', '', '2026-11-09 10:42:48.168079');
INSERT INTO public.attendance_logs (id, employee_id, date, status, office_time_in, office_time_out, check_in, check_out, late_minutes, mode, remarks, created_at) VALUES (3, 3, '2026-11-09', 'Late', '09:00', '17:00', '09:24', '17:15', 24, 'office', 'Traffic on Canal Road', '2026-11-09 10:42:48.168079');
INSERT INTO public.attendance_logs (id, employee_id, date, status, office_time_in, office_time_out, check_in, check_out, late_minutes, mode, remarks, created_at) VALUES (4, 4, '2026-11-09', 'Present', '08:30', '16:30', '08:30', '16:30', 0, 'remote', 'Field verification in Kasur', '2026-11-09 10:42:48.168079');
INSERT INTO public.attendance_logs (id, employee_id, date, status, office_time_in, office_time_out, check_in, check_out, late_minutes, mode, remarks, created_at) VALUES (5, 5, '2026-11-09', 'Present', '08:00', '16:00', '07:58', '16:00', 0, 'office', '', '2026-11-09 10:42:48.168079');


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.audit_logs (id, user_id, user_name, module, action, record_id, summary, changes, ip_address, created_at) VALUES (1, 1, 'Tariq Mehmood', 'system', 'seed', 'init', 'Initialized Shauoor Welfare Society ERP database with demo data', '{"status": {"new": "Seeded", "old": null}}', '', '2026-11-09 10:42:48.19981');
INSERT INTO public.audit_logs (id, user_id, user_name, module, action, record_id, summary, changes, ip_address, created_at) VALUES (2, 1, 'Tariq Mehmood', 'auth', 'login', '1', 'ERP user logged in (admin@shauoor.org)', '{}', '127.0.0.1', '2026-11-09 10:42:48.264548');
INSERT INTO public.audit_logs (id, user_id, user_name, module, action, record_id, summary, changes, ip_address, created_at) VALUES (3, NULL, 'Haji Muhammad Siddique', 'donor_portal', 'login', '1', 'Donor portal login: donor@demo.org', '{}', '127.0.0.1', '2026-11-09 10:42:48.36055');
INSERT INTO public.audit_logs (id, user_id, user_name, module, action, record_id, summary, changes, ip_address, created_at) VALUES (4, NULL, 'Hassan Raza', 'volunteer_portal', 'login', '1', 'Volunteer portal login: volunteer@demo.org', '{}', '127.0.0.1', '2026-11-09 10:42:48.39223');
INSERT INTO public.audit_logs (id, user_id, user_name, module, action, record_id, summary, changes, ip_address, created_at) VALUES (5, 1, 'Tariq Mehmood', 'auth', 'login', '1', 'ERP user logged in (admin@shauoor.org)', '{}', '127.0.0.1', '2026-11-13 15:41:04.656653');


--
-- Data for Name: campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (1, 'maan-ghar', 'Maan Ghar (Mother''s Home)', 'Event', 'Active', '2026-01-01', '2026-12-31', 5000000.00, 3420000.00, 'A dignified residential sanctuary providing shelter, warm meals, geriatric healthcare, and loving companionship for abandoned elderly mothers.', '/images/campaign-maanghar.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (2, 'qurbani', 'Qurbani', 'Social', 'Active', '2026-03-01', '2026-06-30', 3000000.00, 1850000.00, 'Collective hygienic Qurbani shares distributed across remote slums, orphanages, and widow households.', '/images/hero-welfare.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (3, 'eid', 'Eid', 'WhatsApp', 'Active', '2026-02-15', '2026-05-30', 1200000.00, 940000.00, 'New Eid clothes, shoes, and festive gift packs for 1,500 orphan children and underprivileged families.', '/images/campaign-education.png', false, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (4, 'langar', 'Langar', 'Event', 'Active', '2026-01-01', '2026-12-31', 2400000.00, 1760000.00, 'Daily fresh cooked meals served outside public hospitals and labor chowks across Lahore and Karachi.', '/images/hero-welfare.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (5, 'ramadan-ration', 'Ramadan Ration', 'Email', 'Active', '2026-02-01', '2026-04-15', 4500000.00, 3890000.00, 'Full 1-month dry grocery hampers (flour, rice, lentils, cooking oil, dates, tea) delivered directly to verified widows and daily wagers.', '/images/hero-welfare.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (6, 'orphan-education', 'Orphan Education', 'Event', 'Active', '2026-01-01', '2026-12-31', 3600000.00, 2650000.00, 'Complete school tuition, uniforms, textbooks, and monthly family stipends ensuring orphan children stay in school.', '/images/campaign-education.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (7, 'medical-relief', 'Medical Relief', 'SMS', 'Active', '2026-01-01', '2026-12-31', 4000000.00, 2910000.00, 'Life-saving dialysis sessions, cataract surgeries, cardiac support, and free medicines for critical patients.', '/images/campaign-maanghar.png', true, '2026-11-09 10:42:48.159624');
INSERT INTO public.campaigns (id, slug, name, type, status, start_date, end_date, target_amount, raised_amount, description, cover_image, featured, created_at) VALUES (8, 'clean-water-wells', 'Clean Water Wells', 'Social', 'Active', '2026-01-01', '2026-12-31', 2800000.00, 2150000.00, 'Deep solar submersible wells and hand pumps delivering safe drinking water to drought-affected villages in Sindh and South Punjab.', '/images/campaign-water.png', true, '2026-11-09 10:42:48.159624');


--
-- Data for Name: cities; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.cities (id, district_id, name) VALUES (1, 1, 'Lahore');
INSERT INTO public.cities (id, district_id, name) VALUES (2, 2, 'Rawalpindi');
INSERT INTO public.cities (id, district_id, name) VALUES (3, 3, 'Karachi');
INSERT INTO public.cities (id, district_id, name) VALUES (4, 4, 'Peshawar');


--
-- Data for Name: companies; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.companies (id, name, tagline, email, phone, address, city, country, reg_no, ntn, logo_url, created_at) VALUES (1, 'Shauoor Welfare Society', 'Serving Humanity With Dignity, Compassion & Radical Transparency', 'info@shauoor.org', '+92-42-35861234', '42-B Block K, Gulberg III, Lahore', 'Lahore', 'Pakistan', 'SW-LHR-2019-8841', '4189223-7', '/images/hero-welfare.png', '2026-11-09 10:42:48.043212');


--
-- Data for Name: contact_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: cost_centers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (1, 'CC-MG', 'Maan Ghar (Mother''s Home)', 'Residential care & dignity shelter for elderly mothers', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (2, 'CC-ORPH', 'Orphan Education', 'Schooling, books, uniforms & monthly stipends for orphans', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (3, 'CC-MED', 'Medical Relief', 'Surgeries, dialysis, medicines & emergency hospital bills', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (4, 'CC-WAT', 'Clean Water Wells', 'Solar water filtration plants & village hand pumps', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (5, 'CC-RAT', 'Ramadan & Langar Ration', 'Daily cooked meals and monthly family ration bags', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (6, 'CC-QUR', 'Qurbani & Eid Welfare', 'Seasonal Qurbani meat distribution & Eid gift drives', true);
INSERT INTO public.cost_centers (id, code, name, description, active) VALUES (7, 'CC-GEN', 'General Welfare & Ops', 'Core humanitarian logistics & admin operations', true);


--
-- Data for Name: countries; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.countries (id, name, iso_code, phone_code) VALUES (1, 'Pakistan', 'PK', '+92');


--
-- Data for Name: disbursement_batches; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.disbursement_batches (id, batch_no, title, batch_date, cost_center_id, voucher_type, voucher_id, voucher_no, total_amount, notes, status, generated_by, generated_at, approved_by, approved_at, proceeded_by, proceeded_at, created_at) VALUES (1, 'DISB-2026-0001', 'Monthly Widow & Ration Stipend Batch', '2026-09-12', 5, 'BPV', 7, 'BPV-2026-0001', 180000.00, 'Verified case disbursement by field team', 'paid', 'Zainab Farooq', '2026-11-09 10:42:48.145888', 'Tariq Mehmood', '2026-11-09 10:42:48.145', 'Ayesha Siddiqa', '2026-11-09 10:42:48.145', '2026-11-09 10:42:48.145888');
INSERT INTO public.disbursement_batches (id, batch_no, title, batch_date, cost_center_id, voucher_type, voucher_id, voucher_no, total_amount, notes, status, generated_by, generated_at, approved_by, approved_at, proceeded_by, proceeded_at, created_at) VALUES (2, 'DISB-2026-0002', 'Maan Ghar & Medical Relief Disbursement', '2026-10-12', 3, 'BPV', 8, 'BPV-2026-0002', 405000.00, 'Verified case disbursement by field team', 'paid', 'Zainab Farooq', '2026-11-09 10:42:48.152922', 'Tariq Mehmood', '2026-11-09 10:42:48.152', 'Ayesha Siddiqa', '2026-11-09 10:42:48.152', '2026-11-09 10:42:48.152922');
INSERT INTO public.disbursement_batches (id, batch_no, title, batch_date, cost_center_id, voucher_type, voucher_id, voucher_no, total_amount, notes, status, generated_by, generated_at, approved_by, approved_at, proceeded_by, proceeded_at, created_at) VALUES (3, 'DISB-2026-0003', 'Orphan Scholarship & Water Well Batch', '2026-11-12', 2, 'BPV', NULL, '', 310000.00, 'Verified case disbursement by field team', 'approved', 'Zainab Farooq', '2026-11-09 10:42:48.156054', 'Tariq Mehmood', '2026-11-09 10:42:48.155', '', NULL, '2026-11-09 10:42:48.156054');


--
-- Data for Name: disbursement_lines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (1, 1, 1, NULL, 'RCP-2026-0001', 1, '2026-06-12', 1, 'Haji Muhammad Siddique', 1, 'Amina Bibi', 'Widow', 5, 'Ramadan & Langar Ration', 'CHQ-7100', '2026-09-12', 95000.00, 'Stipend & relief disbursed');
INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (2, 1, 4, NULL, 'RCP-2026-0004', 1, '2026-09-12', 4, 'Engr. Usman Ghani', 2, 'Zainab & Fatima (Orphan Sisters)', 'Orphan', 2, 'Orphan Education', 'CHQ-7103', '2026-09-12', 85000.00, 'Stipend & relief disbursed');
INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (3, 2, 3, NULL, 'RCP-2026-0003', 1, '2026-08-12', 3, 'Dr. Samina Pervez', 3, 'Ghulam Rasool', 'Medical', 3, 'Medical Relief', 'CHQ-7102', '2026-10-12', 165000.00, 'Stipend & relief disbursed');
INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (4, 2, 5, NULL, 'RCP-2026-0005', 1, '2026-10-12', 5, 'Crescent Pharma Foundation', 4, 'Mai Jannat Bibi', 'Elderly', 1, 'Maan Ghar (Mother''s Home)', 'CHQ-7104', '2026-10-12', 240000.00, 'Stipend & relief disbursed');
INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (5, 3, 2, NULL, 'RCP-2026-0002', 1, '2026-07-12', 2, 'Al-Noor Textiles (Pvt) Ltd', 6, 'Tharparkar Village Cluster 4', 'Daily Wager', 4, 'Clean Water Wells', 'CHQ-7101', '2026-11-12', 190000.00, 'Stipend & relief disbursed');
INSERT INTO public.disbursement_lines (id, batch_id, receipt_id, receipt_line_id, receipt_no, receipt_serial, receipt_date, donor_id, donor_name, donee_id, donee_name, donee_category, cost_center_id, program_name, instrument_no, instrument_date, paid_amount, remarks) VALUES (6, 3, 6, NULL, 'RCP-2026-0006', 1, '2026-11-12', 1, 'Haji Muhammad Siddique', 5, 'Bilal Ahmed (Engineering Student)', 'Student', 2, 'Orphan Education', 'CHQ-7105', '2026-11-12', 120000.00, 'Stipend & relief disbursed');


--
-- Data for Name: districts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.districts (id, province_id, name) VALUES (1, 1, 'Lahore');
INSERT INTO public.districts (id, province_id, name) VALUES (2, 1, 'Rawalpindi');
INSERT INTO public.districts (id, province_id, name) VALUES (3, 2, 'Karachi South');
INSERT INTO public.districts (id, province_id, name) VALUES (4, 3, 'Peshawar');


--
-- Data for Name: donation_distributions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (1, 1, 1, 1, 1, 5, '2026-06', 'Jun 2026', 60000.00, 39000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (2, 1, 1, 1, 1, 5, '2026-07', 'Jul 2026', 60000.00, 39000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (3, 1, 1, 1, 1, 5, '2026-08', 'Aug 2026', 60000.00, 39000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (4, 2, 2, 2, 6, 4, '2026-07', 'Jul 2026', 116666.66, 75833.33);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (5, 2, 2, 2, 6, 4, '2026-08', 'Aug 2026', 116666.66, 75833.33);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (6, 2, 2, 2, 6, 4, '2026-09', 'Sep 2026', 116666.68, 75833.34);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (7, 3, 3, 3, 3, 3, '2026-08', 'Aug 2026', 73333.33, 47666.66);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (8, 3, 3, 3, 3, 3, '2026-09', 'Sep 2026', 73333.33, 47666.66);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (9, 3, 3, 3, 3, 3, '2026-10', 'Oct 2026', 73333.34, 47666.67);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (10, 4, 4, 4, 2, 2, '2026-09', 'Sep 2026', 50000.00, 32500.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (11, 4, 4, 4, 2, 2, '2026-10', 'Oct 2026', 50000.00, 32500.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (12, 4, 4, 4, 2, 2, '2026-11', 'Nov 2026', 50000.00, 32500.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (13, 5, 5, 5, 4, 1, '2026-10', 'Oct 2026', 140000.00, 91000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (14, 5, 5, 5, 4, 1, '2026-11', 'Nov 2026', 140000.00, 91000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (15, 5, 5, 5, 4, 1, '2026-12', 'Dec 2026', 140000.00, 91000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (16, 6, 6, 1, 5, 2, '2026-11', 'Nov 2026', 80000.00, 52000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (17, 6, 6, 1, 5, 2, '2026-12', 'Dec 2026', 80000.00, 52000.00);
INSERT INTO public.donation_distributions (id, receipt_id, receipt_line_id, donor_id, donee_id, cost_center_id, month_key, month_label, amount, disbursed_amount) VALUES (18, 6, 6, 1, 5, 2, '2027-01', 'Jan 2027', 80000.00, 52000.00);


--
-- Data for Name: donation_receipt_lines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (1, 1, 1, 1, 'Ramadan & Langar Ration', 5, 180000.00, '2026-06-12', '2026-08-28', 'Support for Amina Bibi');
INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (2, 2, 1, 6, 'Clean Water Wells', 4, 350000.00, '2026-07-12', '2026-09-28', 'Support for Tharparkar Village Cluster 4');
INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (3, 3, 1, 3, 'Medical Relief', 3, 220000.00, '2026-08-12', '2026-10-28', 'Support for Ghulam Rasool');
INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (4, 4, 1, 2, 'Orphan Education', 2, 150000.00, '2026-09-12', '2026-11-28', 'Support for Zainab & Fatima (Orphan Sisters)');
INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (5, 5, 1, 4, 'Maan Ghar (Mother''s Home)', 1, 420000.00, '2026-10-12', '2026-12-28', 'Support for Mai Jannat Bibi');
INSERT INTO public.donation_receipt_lines (id, receipt_id, serial_no, donee_id, category, cost_center_id, amount, from_date, to_date, remarks) VALUES (6, 6, 1, 5, 'Orphan Education', 2, 240000.00, '2026-11-12', '2027-01-28', 'Support for Bilal Ahmed (Engineering Student)');


--
-- Data for Name: donation_receipts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (1, 'RCP-2026-0001', '2026-06-12', '2026-06-12', 1, true, 5, 'INST-4400', '2026-06-12', 'BRV', 1, 'BRV-2026-0001', 180000.00, 'Restricted to Ramadan & Langar Ration', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.090385');
INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (2, 'RCP-2026-0002', '2026-07-12', '2026-07-12', 2, true, 4, 'INST-4401', '2026-07-12', 'BRV', 2, 'BRV-2026-0002', 350000.00, 'Restricted to Clean Water Wells', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.102958');
INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (3, 'RCP-2026-0003', '2026-08-12', '2026-08-12', 3, true, 3, 'INST-4402', '2026-08-12', 'BRV', 3, 'BRV-2026-0003', 220000.00, 'Restricted to Medical Relief', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.113706');
INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (4, 'RCP-2026-0004', '2026-09-12', '2026-09-12', 4, true, 2, 'INST-4403', '2026-09-12', 'BRV', 4, 'BRV-2026-0004', 150000.00, 'Restricted to Orphan Education', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.122228');
INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (5, 'RCP-2026-0005', '2026-10-12', '2026-10-12', 5, true, 1, 'INST-4404', '2026-10-12', 'BRV', 5, 'BRV-2026-0005', 420000.00, 'Restricted to Maan Ghar (Mother''s Home)', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.130587');
INSERT INTO public.donation_receipts (id, receipt_no, receipt_date, donation_date, donor_id, restrict_fund, cost_center_id, instrument_no, instrument_date, voucher_type, voucher_id, voucher_no, total_amount, remarks, status, created_by, created_at) VALUES (6, 'RCP-2026-0006', '2026-11-12', '2026-11-12', 1, true, 2, 'INST-4405', '2026-11-12', 'CRV', 6, 'CRV-2026-0006', 240000.00, 'Restricted to Orphan Education', 'active', 'Tariq Mehmood', '2026-11-09 10:42:48.138102');


--
-- Data for Name: donees; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (1, 'Amina Bibi', 'Family', 'Widow', 'Widow Support', 'Active', '/images/campaign-maanghar.png', '35202-8812340-2', 'Late Muhammad Rafiq', 'Female', '1982-06-15', 'Islam', 'Pakistani', 'Primary', 'Tailor', '', '0302-4411220', '', 1, 1, 1, 1, 3, 'Mohalla Islamia Park, Lahore', '', '', 'BEN-0001', 'CASE-2024-101', 'Rented', 4, 0, 1, 1, 2, 8500.00, 8500.00, 'Partial', 'Husband passed away in road accident; stitching clothes to support 3 school-going children.', 'Imam Masjid Noor', '', 'Zainab Farooq', 'Amina Bibi', '0112-98441201', 'Meezan Bank', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');
INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (2, 'Zainab & Fatima (Orphan Sisters)', 'Orphan', 'Orphan', 'Orphan Care', 'Active', '/images/campaign-education.png', '35202-9910234-8', 'Khalid Mahmood (Uncle)', 'Female', '2014-03-10', 'Islam', 'Pakistani', 'Primary', 'Student', '', '0312-9981122', '', 1, 1, 1, 1, 2, 'Q Block Extension, Model Town, Lahore', '', '', 'BEN-0002', 'CASE-2024-102', 'Shared', 3, 0, 1, 0, 2, 12000.00, 0.00, 'Unable to Work', 'Both parents deceased; studying in Grade 5 & Grade 7 under Orphan Education program.', '', '', 'Zainab Farooq', '', '', '', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');
INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (3, 'Ghulam Rasool', 'Individual', 'Medical', 'Medical', 'Active', '/images/hero-welfare.png', '35201-5521098-5', 'Barkat Ali', 'Male', '1964-11-02', 'Islam', 'Pakistani', 'Matric / O-Levels', 'Daily Wage Worker', '', '0345-6671230', '', 1, 1, 1, 1, 1, 'Babu Sabu Colony, Lahore', '', '', 'BEN-0003', 'CASE-2024-103', 'Rented', 5, 1, 2, 1, 1, 6000.00, 0.00, 'Unable to Work', 'Chronic kidney dialysis patient requiring weekly hospital sessions and medicines.', '', '', 'Dr. Hassan Raza', '', '', '', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');
INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (4, 'Mai Jannat Bibi', 'Individual', 'Elderly', 'Poverty', 'Active', '/images/campaign-maanghar.png', '35202-1122098-4', 'Late Allah Ditta', 'Female', '1951-01-01', 'Islam', 'Pakistani', 'Illiterate', 'Retired', '', '0300-9910022', '', 1, 1, 1, 1, 1, 'Maan Ghar Wing B, Gulberg III, Lahore', '', '', 'BEN-0004', 'CASE-2024-104', 'Shelter / Maan Ghar', 1, 0, 1, 0, 0, 0.00, 0.00, 'Elderly / Minor', 'Resident at Maan Ghar shelter home receiving full medical, food, and dignified care.', '', '', 'Zainab Farooq', '', '', '', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');
INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (5, 'Bilal Ahmed (Engineering Student)', 'Individual', 'Student', 'Education', 'Active', '/images/campaign-education.png', '37405-8871234-7', 'Muhammad Ashraf', 'Male', '2004-08-19', 'Islam', 'Pakistani', 'Intermediate / A-Levels', 'Student', '', '0332-1198844', '', 1, 1, 2, 2, 5, 'Dhoke Kala Khan, Rawalpindi', '', '', 'BEN-0005', 'CASE-2024-105', 'Rented', 6, 2, 2, 1, 1, 24000.00, 0.00, 'Full', 'Merit scholarship student in BS Computer Science requiring semester fee support.', '', '', 'Bilal Qureshi', '', '', '', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');
INSERT INTO public.donees (id, name, donee_type, category, problem_type, status, picture_url, cnic, guardian_name, gender, dob, religion, nationality, qualification, occupation, contact_person, phone, email, country_id, province_id, district_id, city_id, area_id, address, stn, ntn, membership_no, registered_no, home_status, family_members, men_members, women_members, boy_members, girl_members, family_income, personal_income, work_ability, case_history, introducer, introducer_phone, case_coordinator, account_title, account_no, bank_name, created_at, updated_at) VALUES (6, 'Tharparkar Village Cluster 4', 'Institution', 'Daily Wager', 'Poverty', 'Active', '/images/campaign-water.png', '', 'Village Council', 'Other', '', 'Islam', 'Pakistani', 'Primary', 'Homemaker', '', '0301-8891234', '', 1, 2, 3, 3, 6, 'Cluster 4 Rural Belt, Sindh', '', '', 'BEN-0006', 'CASE-2024-106', 'Own', 45, 0, 1, 0, 0, 15000.00, 0.00, 'Partial', 'Community solar clean water well serving 45 rural households.', '', '', 'Zainab Farooq', '', '', '', '2026-11-09 10:42:48.080874', '2026-11-09 10:42:48.080874');


--
-- Data for Name: donor_impact_links; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donor_impact_links (id, donor_id, donee_id, receipt_id, media_asset_id, note, created_at) VALUES (1, 1, 1, 1, 1, 'Supported via monthly widow ration sponsorship', '2026-11-09 10:42:48.197305');
INSERT INTO public.donor_impact_links (id, donor_id, donee_id, receipt_id, media_asset_id, note, created_at) VALUES (2, 1, 5, 6, 2, 'Supported via student tuition scholarship', '2026-11-09 10:42:48.197305');
INSERT INTO public.donor_impact_links (id, donor_id, donee_id, receipt_id, media_asset_id, note, created_at) VALUES (3, 2, 6, 2, 4, 'Corporate solar water well grant', '2026-11-09 10:42:48.197305');


--
-- Data for Name: donors; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (1, 'Haji Muhammad Siddique', 'Individual', '', '35202-4419821-3', 'Abdul Rehman', 'Male', '1968-04-12', 'Industrialist', 'Islam', 'O+', 'DNR-0001', '2023-01-15', 'REG-2023-01', '', '', 1, 1, 1, 1, 1, 'Haji Siddique', '042-35751122', '0300-8441234', 'donor@demo.org', 'House 14, Street 3, Gulberg III, Lahore', 'House 14, Street 3, Gulberg III, Lahore', 'Monthly', 'Bank', 'Tariq Mehmood', false, '', '', '', 'donor@demo.org', '0df8b21212b360c2862c2cce12a4f3d883f13acdc4b59f43cf5b2fcfd2c30954', true, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');
INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (2, 'Al-Noor Textiles (Pvt) Ltd', 'Corporate', '', '', '', 'Male', '', '', 'Islam', '', 'DNR-0002', '2023-06-10', '', '3301982-4', 'ST-09281', 1, 1, 1, 1, 2, 'Kamran Sheikh (CSR Director)', '042-35174400', '0321-4009911', 'csr@alnoortextiles.pk', 'Plot 88, Quaid-e-Azam Industrial Estate, Lahore', '', 'Quarterly', 'Cheque', 'Board Member', false, '', '', '', 'csr@alnoortextiles.pk', '0df8b21212b360c2862c2cce12a4f3d883f13acdc4b59f43cf5b2fcfd2c30954', true, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');
INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (3, 'Dr. Samina Pervez', 'Zakat', '', '35201-7812345-6', 'Pervez Akhtar', 'Female', '1977-09-20', 'Doctor / Medical', 'Islam', 'A+', 'DNR-0003', '2024-02-01', '', '', '', 1, 1, 1, 1, 4, 'Dr. Samina Pervez', '', '0333-4210099', 'samina.pervez@clinic.pk', '112-C, DHA Phase 5, Lahore', '', 'Monthly', 'Online', '', false, '', '', '', '', '', false, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');
INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (4, 'Engr. Usman Ghani', 'Individual', '', '37405-1192837-1', 'Ghulam Nabi', 'Male', '', 'Engineer', 'Islam', '', 'DNR-0004', '2024-03-14', '', '', '', 1, 1, 2, 2, 5, '', '', '0301-5554321', 'usman.ghani@eng.pk', 'Block B, Satellite Town, Rawalpindi', '', 'Monthly', 'Bank', '', false, '', '', '', '', '', false, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');
INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (5, 'Crescent Pharma Foundation', 'Corporate', '', '', '', 'Male', '', '', 'Islam', '', 'DNR-0005', '2024-05-05', '', '7781203-1', '', 1, 2, 3, 3, 6, 'Farhan Raza', '', '0300-2198833', 'foundation@crescentpharma.pk', 'Clifton Block 4, Karachi', '', 'Annual', 'Bank', '', false, '', '', '', '', '', false, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');
INSERT INTO public.donors (id, name, donor_type, picture_url, cnic, guardian_name, gender, dob, occupation, religion, blood_group, membership_no, membership_date, registered_no, ntn, stn, country_id, province_id, district_id, city_id, area_id, contact_person, phone, mobile, email, address, permanent_address, support_type, support_through, introducer, anonymous, destitute_name, destitute_address, destitute_contact, portal_email, password_hash, portal_active, created_at, updated_at) VALUES (6, 'Begum Khalida Begum', 'Zakat', '', '', '', 'Female', '', 'Retired', 'Islam', '', 'DNR-0006', '2024-07-19', '', '', '', 1, 1, 1, 1, 3, '', '', '0345-4120088', 'khalida.b@mail.pk', '78-J2, Johar Town, Lahore', '', 'One-time', 'Cash', '', true, '', '', '', '', '', false, '2026-11-09 10:42:48.074449', '2026-11-09 10:42:48.074449');


--
-- Data for Name: email_outbox; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: employee_advances; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.employee_advances (id, employee_id, advance_type, month_key, amount, reason, status, approved_by, approved_at, voucher_id, voucher_no, created_at) VALUES (1, 3, 'Advance for the month', '2026-11', 35000.00, 'Medical checkup for parents', 'Approved', 'Tariq Mehmood', '2026-11-09 10:42:48.174', 9, 'CPV-2026-0001', '2026-11-09 10:42:48.174821');


--
-- Data for Name: employee_loans; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.employee_loans (id, employee_id, amount, installments, start_date, monthly_deduction, paid_amount, remaining_amount, status, approved_by, approved_at, voucher_id, voucher_no, created_at) VALUES (1, 2, 180000.00, 12, '2026-10-12', 15000.00, 15000.00, 165000.00, 'Active', 'Tariq Mehmood', '2026-11-09 10:42:48.177', 10, 'BPV-2026-0003', '2026-11-09 10:42:48.177802');


--
-- Data for Name: employees; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.employees (id, code, full_name, surname, designation, previous_designation, department, transferred_from, date_of_joining, probation_months, time_in, time_out, salary, commission_honor, status, resign_date, resign_reason, rejoin_date, rejoin_reason, cnic, nadra_verified, father_husband_guardian, dob, gender, phone, email, current_address, permanent_address, photo_url, resign_history, qualifications, experience, family, salary_history, created_at) VALUES (1, 'EMP-001', 'Tariq Mehmood', 'Chaudhry', 'Executive Director', 'Program Director', 'Management', 'Head Office', '2020-01-10', 3, '09:00', '17:30', 185000.00, 0.00, 'Confirmed', '', '', '', '', '35202-1234567-1', true, 'Sultan Mehmood', '1978-05-14', 'Male', '0300-4411001', 'tariq@shauoor.org', 'Gulberg III, Lahore', 'Model Town, Lahore', '', '[]', '[{"gpa": "3.7/4.0", "year": "2004", "title": "MBA Social Enterprise", "position": "Gold Medalist"}]', '[{"period": "2012-2019", "company": "Al-Khidmat Welfare", "facilities": "Official Car", "achievements": "Scaled 40+ shelters", "responsibilities": "Regional Operations"}]', '[{"name": "Hira Tariq", "relation": "Spouse", "occupation": "Lecturer"}]', '[{"date": "2025-01-01", "note": "Annual board appraisal", "type": "Increment", "amount": "20000"}]', '2026-11-09 10:42:48.165822');
INSERT INTO public.employees (id, code, full_name, surname, designation, previous_designation, department, transferred_from, date_of_joining, probation_months, time_in, time_out, salary, commission_honor, status, resign_date, resign_reason, rejoin_date, rejoin_reason, cnic, nadra_verified, father_husband_guardian, dob, gender, phone, email, current_address, permanent_address, photo_url, resign_history, qualifications, experience, family, salary_history, created_at) VALUES (2, 'EMP-002', 'Ayesha Siddiqa', 'Malik', 'Finance Manager', '', 'Accounts & Finance', '', '2021-04-01', 3, '09:00', '17:00', 140000.00, 0.00, 'Confirmed', '', '', '', '', '35201-7654321-2', true, 'Malik Riaz', '1989-08-10', 'Female', '0321-5522002', 'ayesha@shauoor.org', 'DHA Phase 4, Lahore', '', '', '[]', '[{"gpa": "First Class", "year": "2014", "title": "ACCA / MCom", "position": "Merit"}]', '[{"period": "2015-2021", "company": "KPMG Taseer Hadi", "facilities": "Medical Allowance", "achievements": "Led 12 donor audits", "responsibilities": "NGO Audit & IFRS"}]', '[]', '[{"date": "2025-04-01", "note": "Zero audit exceptions", "type": "Appraisal", "amount": "15000"}]', '2026-11-09 10:42:48.165822');
INSERT INTO public.employees (id, code, full_name, surname, designation, previous_designation, department, transferred_from, date_of_joining, probation_months, time_in, time_out, salary, commission_honor, status, resign_date, resign_reason, rejoin_date, rejoin_reason, cnic, nadra_verified, father_husband_guardian, dob, gender, phone, email, current_address, permanent_address, photo_url, resign_history, qualifications, experience, family, salary_history, created_at) VALUES (3, 'EMP-003', 'Bilal Qureshi', 'Qureshi', 'HR & Admin Officer', '', 'Human Resources', '', '2022-07-15', 3, '09:00', '17:00', 95000.00, 0.00, 'Active', '', '', '', '', '37405-5544332-4', true, 'Farooq Qureshi', '1991-02-25', 'Male', '0333-8877003', 'bilal@shauoor.org', 'Johar Town, Lahore', '', '', '[]', '[{"gpa": "3.5", "year": "2016", "title": "MS Human Resource Management", "position": "Honours"}]', '[]', '[]', '[]', '2026-11-09 10:42:48.165822');
INSERT INTO public.employees (id, code, full_name, surname, designation, previous_designation, department, transferred_from, date_of_joining, probation_months, time_in, time_out, salary, commission_honor, status, resign_date, resign_reason, rejoin_date, rejoin_reason, cnic, nadra_verified, father_husband_guardian, dob, gender, phone, email, current_address, permanent_address, photo_url, resign_history, qualifications, experience, family, salary_history, created_at) VALUES (4, 'EMP-004', 'Zainab Farooq', 'Farooq', 'Field Operations Lead', '', 'Field Operations', '', '2023-03-01', 3, '08:30', '16:30', 85000.00, 0.00, 'Confirmed', '', '', '', '', '35202-3399112-8', true, 'Farooq Ahmed', '1994-12-03', 'Female', '0301-7766004', 'zainab@shauoor.org', 'Model Town, Lahore', '', '', '[]', '[]', '[]', '[]', '[]', '2026-11-09 10:42:48.165822');
INSERT INTO public.employees (id, code, full_name, surname, designation, previous_designation, department, transferred_from, date_of_joining, probation_months, time_in, time_out, salary, commission_honor, status, resign_date, resign_reason, rejoin_date, rejoin_reason, cnic, nadra_verified, father_husband_guardian, dob, gender, phone, email, current_address, permanent_address, photo_url, resign_history, qualifications, experience, family, salary_history, created_at) VALUES (5, 'EMP-005', 'Sajid Mahmood', 'Rana', 'Maan Ghar Warden', '', 'Maan Ghar', '', '2026-03-01', 3, '08:00', '16:00', 55000.00, 0.00, 'Probation', '', '', '', '', '35202-9988111-3', false, 'Rana Ashraf', '1996-06-18', 'Male', '0345-9900115', 'sajid@shauoor.org', 'Township, Lahore', '', '', '[]', '[]', '[]', '[]', '[]', '2026-11-09 10:42:48.165822');


--
-- Data for Name: leads; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.leads (id, name, phone, email, source, stage, campaign_id, assigned_to, notes, created_at) VALUES (1, 'Sardar Tariq Hayat', '0300-4119988', 'tariq.hayat@biz.pk', 'Referral', 'Qualified', 1, 1, 'Interested in sponsoring two rooms at Maan Ghar', '2026-11-09 10:42:48.16203');
INSERT INTO public.leads (id, name, phone, email, source, stage, campaign_id, assigned_to, notes, created_at) VALUES (2, 'Mehnaz Akhtar', '0321-8877665', 'mehnaz@mail.pk', 'Website', 'New', 6, 1, 'Wants monthly sponsorship for 3 orphan children', '2026-11-09 10:42:48.16203');
INSERT INTO public.leads (id, name, phone, email, source, stage, campaign_id, assigned_to, notes, created_at) VALUES (3, 'Horizon Logistics Ltd', '042-35901122', 'csr@horizon.pk', 'Event', 'Converted', 5, 1, 'Committed 200 Ramadan Ration bags', '2026-11-09 10:42:48.16203');
INSERT INTO public.leads (id, name, phone, email, source, stage, campaign_id, assigned_to, notes, created_at) VALUES (4, 'Dr. Farooq Azam', '0333-9900112', 'farooq.azam@med.pk', 'Walk-in', 'Contacted', 7, 1, 'Offered volunteer surgical days + Zakat pledge', '2026-11-09 10:42:48.16203');
INSERT INTO public.leads (id, name, phone, email, source, stage, campaign_id, assigned_to, notes, created_at) VALUES (5, 'Nadia Javed', '0345-2211990', 'nadia.j@mail.pk', 'Social Media', 'Qualified', 8, 1, 'Funding 1 solar water well in Tharparkar', '2026-11-09 10:42:48.16203');


--
-- Data for Name: leave_requests; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.leave_requests (id, employee_id, leave_type, from_date, to_date, days, status, reason, approved_by, created_at) VALUES (1, 2, 'Umrah', '2026-03-10', '2026-03-19', 10, 'Approved', 'Family Umrah pilgrimage', 'Tariq Mehmood', '2026-11-09 10:42:48.169445');
INSERT INTO public.leave_requests (id, employee_id, leave_type, from_date, to_date, days, status, reason, approved_by, created_at) VALUES (2, 4, 'Casual', '2026-04-22', '2026-04-23', 2, 'Pending', 'Family wedding in Multan', '', '2026-11-09 10:42:48.169445');


--
-- Data for Name: media_assets; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.media_assets (id, title, file_name, url, media_type, link_type, link_id, link_label, caption, uploaded_by, created_at) VALUES (1, 'Amina Bibi Monthly Ration & Sewing Machine Delivery', 'amina-bibi-impact.png', '/images/hero-welfare.png', 'image', 'Donee', 1, 'Amina Bibi (Widow Support)', 'Monthly grocery ration bag and tailoring supplies handed over in Lahore.', 'Zainab Farooq', '2026-11-09 10:42:48.19612');
INSERT INTO public.media_assets (id, title, file_name, url, media_type, link_type, link_id, link_label, caption, uploaded_by, created_at) VALUES (2, 'Zainab & Fatima New School Uniforms & Textbooks', 'orphan-school-impact.png', '/images/campaign-education.png', 'image', 'Donee', 2, 'Zainab & Fatima (Orphan Education)', 'Both sisters thriving in Grade 5 & Grade 7 with 100% tuition coverage.', 'Zainab Farooq', '2026-11-09 10:42:48.19612');
INSERT INTO public.media_assets (id, title, file_name, url, media_type, link_type, link_id, link_label, caption, uploaded_by, created_at) VALUES (3, 'Maan Ghar Courtyard Morning Care', 'maanghar-courtyard.png', '/images/campaign-maanghar.png', 'image', 'Campaign', 1, 'Maan Ghar (Mother''s Home)', 'Morning wellness circle at Maan Ghar shelter home.', 'Tariq Mehmood', '2026-11-09 10:42:48.19612');
INSERT INTO public.media_assets (id, title, file_name, url, media_type, link_type, link_id, link_label, caption, uploaded_by, created_at) VALUES (4, 'Cluster 4 Solar Water Well Commissioning', 'water-well-sindh.png', '/images/campaign-water.png', 'image', 'Donee', 6, 'Tharparkar Village Cluster 4', 'Clean solar water pump running at full capacity for 45 households.', 'Field Team', '2026-11-09 10:42:48.19612');


--
-- Data for Name: mission_assignments; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.mission_assignments (id, mission_id, volunteer_id, note, joined_via_public, status, created_at) VALUES (1, 1, 1, 'Team Lead for vehicle 1', false, 'Assigned', '2026-11-09 10:42:48.191959');
INSERT INTO public.mission_assignments (id, mission_id, volunteer_id, note, joined_via_public, status, created_at) VALUES (2, 1, 2, 'Beneficiary registration desk', false, 'Assigned', '2026-11-09 10:42:48.191959');
INSERT INTO public.mission_assignments (id, mission_id, volunteer_id, note, joined_via_public, status, created_at) VALUES (3, 3, 1, 'Coordinated pharmacy desk', false, 'Completed', '2026-11-09 10:42:48.191959');


--
-- Data for Name: mission_results; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.mission_results (id, mission_id, volunteer_id, outcome, feedback, location, share_on_website, media_urls, submitted_at) VALUES (1, 3, 1, 'success', 'All 45 mothers screened smoothly; 38 received prescription glasses and 14 scheduled for free cataract surgery.', 'Gulberg III, Lahore', true, '["/images/campaign-maanghar.png"]', '2026-11-09 10:42:48.193283');


--
-- Data for Name: mission_types_custom; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: missions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.missions (id, title, mission_type, custom_type, urgency, status, mission_date, due_date, country_id, province_id, district_id, city_id, area_text, area_other, max_helpers, share_on_website, description, notes, created_by, created_at) VALUES (1, 'Kasur Emergency Ration & Blankets Drive', 'Food Drive', '', 'Critical', 'Active', '2026-11-09', '2026-05-15', 1, 1, 1, 1, 'Kasur Border Settlements', '', 12, true, 'Distribute 300 family ration bags and winter blankets to displaced families near Kasur riverbank.', 'Report at Gulberg HQ by 07:30 AM with CNIC and volunteer vest.', 'Zainab Farooq', '2026-11-09 10:42:48.190101');
INSERT INTO public.missions (id, title, mission_type, custom_type, urgency, status, mission_date, due_date, country_id, province_id, district_id, city_id, area_text, area_other, max_helpers, share_on_website, description, notes, created_by, created_at) VALUES (2, 'Tharparkar Solar Clean Water Installation', 'Relief', '', 'High', 'Active', '2026-11-09', '2026-05-25', 1, 2, 3, 3, 'Cluster 4 Village Well Site', '', 8, true, 'Community hygiene awareness and commissioning of solar water filtration hand pump.', 'Technical team and water testing kit packed.', 'Zainab Farooq', '2026-11-09 10:42:48.190101');
INSERT INTO public.missions (id, title, mission_type, custom_type, urgency, status, mission_date, due_date, country_id, province_id, district_id, city_id, area_text, area_other, max_helpers, share_on_website, description, notes, created_by, created_at) VALUES (3, 'Maan Ghar Senior Health & Eye Camp', 'Elderly Care', '', 'Medium', 'Completed', '2026-10-12', '2026-10-12', 1, 1, 1, 1, 'Gulberg III Maan Ghar Campus', '', 6, true, 'Full ophthalmology screening, reading glasses, and blood sugar diagnostics for 45 mothers.', 'Completed with 14 cataract surgery referrals sponsored.', 'Tariq Mehmood', '2026-11-09 10:42:48.190101');


--
-- Data for Name: nadra_records; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.nadra_records (id, cnic, full_name, father_name, dob, gender, address) VALUES (1, '35202-1234567-1', 'Hamza Tariq', 'Tariq Sultan', '1992-05-14', 'Male', 'House 21, Block G, Gulberg II, Lahore');
INSERT INTO public.nadra_records (id, cnic, full_name, father_name, dob, gender, address) VALUES (2, '35201-7654321-2', 'Sanaullah Khan', 'Barkatullah Khan', '1988-11-22', 'Male', 'Street 9, Johar Town, Lahore');
INSERT INTO public.nadra_records (id, cnic, full_name, father_name, dob, gender, address) VALUES (3, '37405-5544332-4', 'Maryam Nawazish', 'Nawazish Ali', '1995-03-08', 'Female', 'Sector F-10/3, Islamabad');


--
-- Data for Name: posts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.posts (id, title, slug, category, excerpt, body, cover_image, author, published, published_at, created_at) VALUES (1, 'Inside Maan Ghar: Restoring Dignity to Forgotten Mothers', 'inside-maan-ghar-restoring-dignity', 'Story', 'How a quiet house in Gulberg became a sunlit sanctuary of warm meals, care, and family for 45 elderly mothers.', 'Every morning at Maan Ghar begins with fresh tea in the sunlit courtyard and gentle check-ins from our resident nursing team. Many mothers arrived feeling invisible to the world; today they mentor orphan girls who visit on weekends, forming an intergenerational bond of hope.', '/images/campaign-maanghar.png', 'Zainab Farooq', true, '2026-10-12', '2026-11-09 10:42:48.194827');
INSERT INTO public.posts (id, title, slug, category, excerpt, body, cover_image, author, published, published_at, created_at) VALUES (2, '300 Families Receive Clean Drinking Water in Cluster 4', 'clean-drinking-water-cluster-4', 'Update', 'Our newest solar-powered water filtration station eliminates a 4-kilometer daily walk for village mothers and daughters.', 'Water-borne illnesses drop dramatically when clean water is steps away. Thanks to corporate & individual donors, Cluster 4 now draws 4,000 liters of crystal-clear filtered water daily using zero grid electricity.', '/images/campaign-water.png', 'Field Engineering Desk', true, '2026-11-12', '2026-11-09 10:42:48.194827');
INSERT INTO public.posts (id, title, slug, category, excerpt, body, cover_image, author, published, published_at, created_at) VALUES (3, 'Why Radical Financial Transparency Matters in Philanthropy', 'radical-financial-transparency-in-philanthropy', 'Column', 'Every single rupee entrusted to Shauoor Welfare Society flows through a double-entry general ledger audited down to the beneficiary receipt.', 'Trust is built when donors can trace their contribution from receipt voucher to disbursement batch and field impact media. Our live Transparency Ledger publishes real-time Income & Expenditure and Balance Sheet figures directly from accounting entries.', '/images/hero-welfare.png', 'Ayesha Siddiqa, ACCA', true, '2026-09-12', '2026-11-09 10:42:48.194827');


--
-- Data for Name: provinces; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.provinces (id, country_id, name) VALUES (1, 1, 'Punjab');
INSERT INTO public.provinces (id, country_id, name) VALUES (2, 1, 'Sindh');
INSERT INTO public.provinces (id, country_id, name) VALUES (3, 1, 'Khyber Pakhtunkhwa');


--
-- Data for Name: remote_work_requests; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.remote_work_requests (id, employee_id, from_date, to_date, location, reason, status, approved_by, approved_at, created_at) VALUES (1, 4, '2026-11-09', '2026-11-09', 'Kasur Rural Outreach', 'Donee family surveys for Orphan Education', 'Approved', 'Bilal Qureshi', '2026-11-09 10:42:48.17', '2026-11-09 10:42:48.170714');


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.roles (id, name, description, permissions, is_system, created_at) VALUES (1, 'Super Admin', 'Full unrestricted ERP & administration access', '["*"]', true, '2026-11-09 10:42:48.064473');
INSERT INTO public.roles (id, name, description, permissions, is_system, created_at) VALUES (2, 'Finance & Accounts', 'Receipts, Disbursements, Vouchers & Financial Statements', '["dashboard.*", "accounts.*", "vouchers.*", "accounting_reports.*", "analytical.*", "partners.*", "receipts.*", "disbursements.*", "donors.view", "donors.print", "donees.view", "vendors.*"]', true, '2026-11-09 10:42:48.064473');
INSERT INTO public.roles (id, name, description, permissions, is_system, created_at) VALUES (3, 'HR Manager', 'Employees, Attendance, Leaves, Payroll, Advances & Loans', '["dashboard.*", "employees.*", "attendance.*", "leaves.*", "salaries.*", "advances.*", "loans.*", "hrm_reports.*"]', true, '2026-11-09 10:42:48.064473');
INSERT INTO public.roles (id, name, description, permissions, is_system, created_at) VALUES (4, 'Field & CRM Officer', 'Missions, Donees, CRM Campaigns/Leads & Content', '["dashboard.*", "missions.*", "campaigns.*", "leads.*", "crm_reports.*", "donees.*", "posts.*", "media.*"]', true, '2026-11-09 10:42:48.064473');


--
-- Data for Name: salary_runs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.salary_runs (id, month_key, month_label, total_gross, total_tax, total_deductions, total_net, employee_count, status, voucher_id, created_by, created_at) VALUES (1, '2026-10', 'Last Month Payroll', 560000.00, 24500.00, 15000.00, 520500.00, 5, 'Posted', 11, 'Ayesha Siddiqa', '2026-11-09 10:42:48.180774');


--
-- Data for Name: salary_slips; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.salary_slips (id, run_id, employee_id, basic_salary, allowances, other_deductions, other_deduction_desc, tax_amount, loan_deduction, advance_deduction, gross_salary, net_salary, status) VALUES (1, 1, 1, 185000.00, 0.00, 0.00, '', 15000.00, 0.00, 0.00, 185000.00, 170000.00, 'Paid');
INSERT INTO public.salary_slips (id, run_id, employee_id, basic_salary, allowances, other_deductions, other_deduction_desc, tax_amount, loan_deduction, advance_deduction, gross_salary, net_salary, status) VALUES (2, 1, 2, 140000.00, 0.00, 0.00, '', 7000.00, 15000.00, 0.00, 140000.00, 118000.00, 'Paid');
INSERT INTO public.salary_slips (id, run_id, employee_id, basic_salary, allowances, other_deductions, other_deduction_desc, tax_amount, loan_deduction, advance_deduction, gross_salary, net_salary, status) VALUES (3, 1, 3, 95000.00, 0.00, 0.00, '', 2500.00, 0.00, 0.00, 95000.00, 92500.00, 'Paid');
INSERT INTO public.salary_slips (id, run_id, employee_id, basic_salary, allowances, other_deductions, other_deduction_desc, tax_amount, loan_deduction, advance_deduction, gross_salary, net_salary, status) VALUES (4, 1, 4, 85000.00, 0.00, 0.00, '', 2500.00, 0.00, 0.00, 85000.00, 82500.00, 'Paid');
INSERT INTO public.salary_slips (id, run_id, employee_id, basic_salary, allowances, other_deductions, other_deduction_desc, tax_amount, loan_deduction, advance_deduction, gross_salary, net_salary, status) VALUES (5, 1, 5, 55000.00, 0.00, 0.00, '', 2500.00, 0.00, 0.00, 55000.00, 52500.00, 'Paid');


--
-- Data for Name: site_pages; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.site_pages (id, slug, title, subtitle, body, updated_at) VALUES (1, 'about', 'About Shauoor Welfare Society', 'Empowering Widows, Orphans, Elderly Mothers & Communities Across Pakistan Since 2019', '{"values": ["100% Double-Entry Financial Transparency", "Dignity First — Never Compromise Beneficiary Privacy", "Zero Overhead on Restricted Zakat Funds", "Community-Driven Rapid Field Response"], "vision": "A compassionate Pakistan where no elderly mother sleeps hungry, no orphan leaves school due to poverty, and every charitable rupee is accounted for with institutional precision.", "history": "Founded in 2019 in Lahore by civic volunteers and finance professionals, Shauoor Welfare Society began with 20 weekly food parcels outside public hospitals. Today it operates Maan Ghar residential shelter, 8 nationwide welfare programs, and a full double-entry audited NGO ERP giving donors complete visibility into every rupee.", "mission": "To uplift vulnerable families out of systemic poverty through transparent welfare stipends, orphan education, dignified elder care at Maan Ghar, emergency medical relief, and clean water infrastructure."}', '2026-11-09 10:42:48.198947');


--
-- Data for Name: tax_slabs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (1, '2024-25', 0.00, 600000.00, 0.00, 0.00, true);
INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (2, '2024-25', 600001.00, 1200000.00, 0.00, 5.00, true);
INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (3, '2024-25', 1200001.00, 2200000.00, 30000.00, 15.00, true);
INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (4, '2024-25', 2200001.00, 3200000.00, 180000.00, 25.00, true);
INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (5, '2024-25', 3200001.00, 4100000.00, 430000.00, 30.00, true);
INSERT INTO public.tax_slabs (id, fiscal_year, min_income, max_income, fixed_tax, rate_percent, active) VALUES (6, '2024-25', 4100001.00, 999999999.00, 700000.00, 35.00, true);


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users (id, full_name, email, password_hash, role_id, active, last_login, created_at) VALUES (2, 'Ayesha Siddiqa', 'accounts@shauoor.org', '2159157cf71913278f89c4a16bd7462481e41463ea0f8444523cd1c6887d1e4e', 2, true, NULL, '2026-11-09 10:42:48.066786');
INSERT INTO public.users (id, full_name, email, password_hash, role_id, active, last_login, created_at) VALUES (3, 'Bilal Qureshi', 'hr@shauoor.org', '070a3b5e8d4bd5c46acccb91c9c54614c0cd649e78c4c4719e3a64270bae5ddf', 3, true, NULL, '2026-11-09 10:42:48.066786');
INSERT INTO public.users (id, full_name, email, password_hash, role_id, active, last_login, created_at) VALUES (4, 'Zainab Farooq', 'field@shauoor.org', 'da66e96b63b0fa81900f3eeeb289e2814425612d1a77cdb94c188699555800b1', 4, true, NULL, '2026-11-09 10:42:48.066786');
INSERT INTO public.users (id, full_name, email, password_hash, role_id, active, last_login, created_at) VALUES (1, 'Tariq Mehmood', 'admin@shauoor.org', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', 1, true, '2026-11-13 15:41:04.652', '2026-11-09 10:42:48.066786');


--
-- Data for Name: vendors; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.vendors (id, name, vendor_type, cnic, ntn, phone, email, address, city_id, opening_balance, active, created_at) VALUES (1, 'Madina Flour & Ration Mills', 'Supplier', '', '4412009-1', '042-37721100', 'sales@madinamills.pk', 'Badami Bagh, Lahore', 1, 45000.00, true, '2026-11-09 10:42:48.18609');
INSERT INTO public.vendors (id, name, vendor_type, cnic, ntn, phone, email, address, city_id, opening_balance, active, created_at) VALUES (2, 'Pak Solar Drilling Co.', 'Contractor', '', '5589102-3', '0300-2211445', 'info@paksolar.pk', 'Korangi Industrial Area, Karachi', 3, 120000.00, true, '2026-11-09 10:42:48.18609');
INSERT INTO public.vendors (id, name, vendor_type, cnic, ntn, phone, email, address, city_id, opening_balance, active, created_at) VALUES (3, 'Shifa Diagnostic Pharmacy', 'Service', '', '8819201-5', '042-35869900', 'billing@shifapharm.pk', 'Jail Road, Lahore', 1, 0.00, true, '2026-11-09 10:42:48.18609');


--
-- Data for Name: volunteers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.volunteers (id, full_name, email, password_hash, phone, city, volunteer_type, skills, active, created_at) VALUES (1, 'Hassan Raza', 'volunteer@demo.org', 'b6a1283385dd04a8a5724dfd3fc1779ef1c08d752c65db1bdd634a3034a3ca00', '0300-9911223', 'Lahore', 'Social Worker', 'First Aid, Community Surveys, Ration Logistics', true, '2026-11-09 10:42:48.187951');
INSERT INTO public.volunteers (id, full_name, email, password_hash, phone, city, volunteer_type, skills, active, created_at) VALUES (2, 'Amna Khalid', 'amna.vol@mail.pk', 'b6a1283385dd04a8a5724dfd3fc1779ef1c08d752c65db1bdd634a3034a3ca00', '0322-4433112', 'Lahore', 'Student', 'Teaching Orphans, Social Media Documentation', true, '2026-11-09 10:42:48.187951');
INSERT INTO public.volunteers (id, full_name, email, password_hash, phone, city, volunteer_type, skills, active, created_at) VALUES (3, 'Dr. Kashif Mahmood', 'kashif.md@mail.pk', 'b6a1283385dd04a8a5724dfd3fc1779ef1c08d752c65db1bdd634a3034a3ca00', '0333-1122990', 'Karachi', 'Professional', 'Medical Camp Physician, Trauma Care', true, '2026-11-09 10:42:48.187951');


--
-- Data for Name: voucher_analytical_lines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (1, 1, 5, 100.00, 180000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (2, 2, 5, 100.00, 180000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (3, 3, 4, 100.00, 350000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (4, 4, 4, 100.00, 350000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (5, 5, 3, 100.00, 220000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (6, 6, 3, 100.00, 220000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (7, 7, 2, 100.00, 150000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (8, 8, 2, 100.00, 150000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (9, 9, 1, 100.00, 420000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (10, 10, 1, 100.00, 420000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (11, 11, 2, 100.00, 240000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (12, 12, 2, 100.00, 240000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (13, 13, 5, 100.00, 180000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (14, 14, 5, 100.00, 180000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (15, 15, 3, 100.00, 405000.00);
INSERT INTO public.voucher_analytical_lines (id, voucher_line_id, cost_center_id, percentage, amount) VALUES (16, 16, 3, 100.00, 405000.00);


--
-- Data for Name: voucher_lines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (1, 1, 1, 2, 180000.00, 0.00, 'Funds deposited (Ramadan & Langar Ration)', '', NULL, '', 5);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (2, 1, 2, 12, 0.00, 180000.00, 'Donation from Haji Muhammad Siddique', 'donor', 1, 'Haji Muhammad Siddique', 5);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (3, 2, 1, 2, 350000.00, 0.00, 'Funds deposited (Clean Water Wells)', '', NULL, '', 4);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (4, 2, 2, 14, 0.00, 350000.00, 'Donation from Al-Noor Textiles (Pvt) Ltd', 'donor', 2, 'Al-Noor Textiles (Pvt) Ltd', 4);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (5, 3, 1, 3, 220000.00, 0.00, 'Funds deposited (Medical Relief)', '', NULL, '', 3);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (6, 3, 2, 13, 0.00, 220000.00, 'Donation from Dr. Samina Pervez', 'donor', 3, 'Dr. Samina Pervez', 3);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (7, 4, 1, 2, 150000.00, 0.00, 'Funds deposited (Orphan Education)', '', NULL, '', 2);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (8, 4, 2, 12, 0.00, 150000.00, 'Donation from Engr. Usman Ghani', 'donor', 4, 'Engr. Usman Ghani', 2);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (9, 5, 1, 2, 420000.00, 0.00, 'Funds deposited (Maan Ghar (Mother''s Home))', '', NULL, '', 1);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (10, 5, 2, 14, 0.00, 420000.00, 'Donation from Crescent Pharma Foundation', 'donor', 5, 'Crescent Pharma Foundation', 1);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (11, 6, 1, 1, 240000.00, 0.00, 'Funds deposited (Orphan Education)', '', NULL, '', 2);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (12, 6, 2, 12, 0.00, 240000.00, 'Donation from Haji Muhammad Siddique', 'donor', 1, 'Haji Muhammad Siddique', 2);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (13, 7, 1, 15, 180000.00, 0.00, 'Monthly Widow & Ration Stipend Batch', 'donee', 1, 'Amina Bibi', 5);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (14, 7, 2, 2, 0.00, 180000.00, 'Paid via bank for DISB-2026-0001', '', NULL, '', 5);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (15, 8, 1, 16, 405000.00, 0.00, 'Maan Ghar & Medical Relief Disbursement', 'donee', 3, 'Ghulam Rasool', 3);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (16, 8, 2, 3, 0.00, 405000.00, 'Paid via bank for DISB-2026-0002', '', NULL, '', 3);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (17, 9, 1, 5, 35000.00, 0.00, 'Staff advance to Bilal Qureshi', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (18, 9, 2, 1, 0.00, 35000.00, 'Cash paid for staff advance', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (19, 10, 1, 6, 180000.00, 0.00, 'Employee loan to Ayesha Siddiqa', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (20, 10, 2, 2, 0.00, 180000.00, 'Bank disbursement for employee loan', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (21, 11, 1, 20, 560000.00, 0.00, 'Staff salaries gross', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (22, 11, 2, 10, 0.00, 24500.00, 'Income tax withheld', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (23, 11, 3, 6, 0.00, 15000.00, 'Loan installment recovery', '', NULL, '', 7);
INSERT INTO public.voucher_lines (id, voucher_id, line_no, account_id, debit, credit, narration, partner_type, partner_id, partner_name, cost_center_id) VALUES (24, 11, 4, 2, 0.00, 520500.00, 'Net salary bank transfer', '', NULL, '', 7);


--
-- Data for Name: vouchers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (1, 'BRV-2026-0001', 'BRV', '2026-06-12', 'Donation receipt RCP-2026-0001 from Haji Muhammad Siddique', 180000.00, 180000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.084854');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (2, 'BRV-2026-0002', 'BRV', '2026-07-12', 'Donation receipt RCP-2026-0002 from Al-Noor Textiles (Pvt) Ltd', 350000.00, 350000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.098911');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (3, 'BRV-2026-0003', 'BRV', '2026-08-12', 'Donation receipt RCP-2026-0003 from Dr. Samina Pervez', 220000.00, 220000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.109175');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (4, 'BRV-2026-0004', 'BRV', '2026-09-12', 'Donation receipt RCP-2026-0004 from Engr. Usman Ghani', 150000.00, 150000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.11904');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (5, 'BRV-2026-0005', 'BRV', '2026-10-12', 'Donation receipt RCP-2026-0005 from Crescent Pharma Foundation', 420000.00, 420000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.127503');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (6, 'CRV-2026-0006', 'CRV', '2026-11-12', 'Donation receipt RCP-2026-0006 from Haji Muhammad Siddique', 240000.00, 240000.00, 'posted', 'receipts', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.134997');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (7, 'BPV-2026-0001', 'BPV', '2026-09-12', 'Disbursement batch DISB-2026-0001: Monthly Widow & Ration Stipend Batch', 180000.00, 180000.00, 'posted', 'disbursements', NULL, 'Ayesha Siddiqa', '2026-11-09 10:42:48.142821');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (8, 'BPV-2026-0002', 'BPV', '2026-10-12', 'Disbursement batch DISB-2026-0002: Maan Ghar & Medical Relief Disbursement', 405000.00, 405000.00, 'posted', 'disbursements', NULL, 'Ayesha Siddiqa', '2026-11-09 10:42:48.150041');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (9, 'CPV-2026-0001', 'CPV', '2026-11-12', 'Salary advance approved for Bilal Qureshi', 35000.00, 35000.00, 'posted', 'advances', NULL, 'Bilal Qureshi', '2026-11-09 10:42:48.173027');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (10, 'BPV-2026-0003', 'BPV', '2026-10-12', 'Staff loan disbursed to Ayesha Siddiqa', 180000.00, 180000.00, 'posted', 'loans', NULL, 'Tariq Mehmood', '2026-11-09 10:42:48.176016');
INSERT INTO public.vouchers (id, voucher_no, voucher_type, voucher_date, narration, total_debit, total_credit, status, source_module, source_id, created_by, created_at) VALUES (11, 'BPV-2026-0004', 'BPV', '2026-10-12', 'Monthly payroll for 2026-10', 560000.00, 560000.00, 'posted', 'salaries', NULL, 'Ayesha Siddiqa', '2026-11-09 10:42:48.178908');


--
-- Name: accounts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.accounts_id_seq', 21, true);


--
-- Name: areas_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.areas_id_seq', 7, true);


--
-- Name: attendance_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.attendance_logs_id_seq', 5, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 5, true);


--
-- Name: campaigns_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.campaigns_id_seq', 8, true);


--
-- Name: cities_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cities_id_seq', 4, true);


--
-- Name: companies_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.companies_id_seq', 1, true);


--
-- Name: contact_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.contact_messages_id_seq', 1, false);


--
-- Name: cost_centers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cost_centers_id_seq', 7, true);


--
-- Name: countries_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.countries_id_seq', 1, true);


--
-- Name: disbursement_batches_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.disbursement_batches_id_seq', 3, true);


--
-- Name: disbursement_lines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.disbursement_lines_id_seq', 6, true);


--
-- Name: districts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.districts_id_seq', 4, true);


--
-- Name: donation_distributions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donation_distributions_id_seq', 18, true);


--
-- Name: donation_receipt_lines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donation_receipt_lines_id_seq', 6, true);


--
-- Name: donation_receipts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donation_receipts_id_seq', 6, true);


--
-- Name: donees_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donees_id_seq', 6, true);


--
-- Name: donor_impact_links_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donor_impact_links_id_seq', 3, true);


--
-- Name: donors_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.donors_id_seq', 6, true);


--
-- Name: email_outbox_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.email_outbox_id_seq', 1, false);


--
-- Name: employee_advances_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.employee_advances_id_seq', 1, true);


--
-- Name: employee_loans_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.employee_loans_id_seq', 1, true);


--
-- Name: employees_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.employees_id_seq', 5, true);


--
-- Name: leads_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.leads_id_seq', 5, true);


--
-- Name: leave_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.leave_requests_id_seq', 2, true);


--
-- Name: media_assets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.media_assets_id_seq', 4, true);


--
-- Name: mission_assignments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mission_assignments_id_seq', 3, true);


--
-- Name: mission_results_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mission_results_id_seq', 1, true);


--
-- Name: mission_types_custom_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mission_types_custom_id_seq', 1, false);


--
-- Name: missions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.missions_id_seq', 3, true);


--
-- Name: nadra_records_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.nadra_records_id_seq', 3, true);


--
-- Name: posts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.posts_id_seq', 3, true);


--
-- Name: provinces_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.provinces_id_seq', 3, true);


--
-- Name: remote_work_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.remote_work_requests_id_seq', 1, true);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_seq', 4, true);


--
-- Name: salary_runs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.salary_runs_id_seq', 1, true);


--
-- Name: salary_slips_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.salary_slips_id_seq', 5, true);


--
-- Name: site_pages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.site_pages_id_seq', 1, true);


--
-- Name: tax_slabs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tax_slabs_id_seq', 6, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 4, true);


--
-- Name: vendors_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.vendors_id_seq', 3, true);


--
-- Name: volunteers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.volunteers_id_seq', 3, true);


--
-- Name: voucher_analytical_lines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.voucher_analytical_lines_id_seq', 16, true);


--
-- Name: voucher_lines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.voucher_lines_id_seq', 24, true);


--
-- Name: vouchers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.vouchers_id_seq', 11, true);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: areas areas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_pkey PRIMARY KEY (id);


--
-- Name: attendance_logs attendance_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_logs
    ADD CONSTRAINT attendance_logs_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: case_coordinators case_coordinators_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_coordinators
    ADD CONSTRAINT case_coordinators_pkey PRIMARY KEY (id);


--
-- Name: cities cities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_pkey PRIMARY KEY (id);


--
-- Name: companies companies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);


--
-- Name: contact_messages contact_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_messages
    ADD CONSTRAINT contact_messages_pkey PRIMARY KEY (id);


--
-- Name: cost_centers cost_centers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cost_centers
    ADD CONSTRAINT cost_centers_pkey PRIMARY KEY (id);


--
-- Name: countries countries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.countries
    ADD CONSTRAINT countries_pkey PRIMARY KEY (id);


--
-- Name: disbursement_batches disbursement_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_batches
    ADD CONSTRAINT disbursement_batches_pkey PRIMARY KEY (id);


--
-- Name: disbursement_lines disbursement_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_pkey PRIMARY KEY (id);


--
-- Name: districts districts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.districts
    ADD CONSTRAINT districts_pkey PRIMARY KEY (id);


--
-- Name: donation_distributions donation_distributions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_pkey PRIMARY KEY (id);


--
-- Name: donation_receipt_lines donation_receipt_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipt_lines
    ADD CONSTRAINT donation_receipt_lines_pkey PRIMARY KEY (id);


--
-- Name: donation_receipts donation_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipts
    ADD CONSTRAINT donation_receipts_pkey PRIMARY KEY (id);


--
-- Name: donees donees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_pkey PRIMARY KEY (id);


--
-- Name: donor_impact_links donor_impact_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links
    ADD CONSTRAINT donor_impact_links_pkey PRIMARY KEY (id);


--
-- Name: donors donors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_pkey PRIMARY KEY (id);


--
-- Name: email_outbox email_outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_outbox
    ADD CONSTRAINT email_outbox_pkey PRIMARY KEY (id);


--
-- Name: employee_advances employee_advances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_pkey PRIMARY KEY (id);


--
-- Name: employee_loans employee_loans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_loans
    ADD CONSTRAINT employee_loans_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: leave_requests leave_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_pkey PRIMARY KEY (id);


--
-- Name: media_assets media_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);


--
-- Name: mission_assignments mission_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_assignments
    ADD CONSTRAINT mission_assignments_pkey PRIMARY KEY (id);


--
-- Name: mission_results mission_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_results
    ADD CONSTRAINT mission_results_pkey PRIMARY KEY (id);


--
-- Name: mission_types_custom mission_types_custom_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_types_custom
    ADD CONSTRAINT mission_types_custom_pkey PRIMARY KEY (id);


--
-- Name: missions missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_pkey PRIMARY KEY (id);


--
-- Name: nadra_records nadra_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nadra_records
    ADD CONSTRAINT nadra_records_pkey PRIMARY KEY (id);


--
-- Name: posts posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_pkey PRIMARY KEY (id);


--
-- Name: provinces provinces_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.provinces
    ADD CONSTRAINT provinces_pkey PRIMARY KEY (id);


--
-- Name: remote_work_requests remote_work_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_work_requests
    ADD CONSTRAINT remote_work_requests_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: salary_runs salary_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_runs
    ADD CONSTRAINT salary_runs_pkey PRIMARY KEY (id);


--
-- Name: salary_slips salary_slips_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_slips
    ADD CONSTRAINT salary_slips_pkey PRIMARY KEY (id);


--
-- Name: site_pages site_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_pages
    ADD CONSTRAINT site_pages_pkey PRIMARY KEY (id);


--
-- Name: tax_slabs tax_slabs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tax_slabs
    ADD CONSTRAINT tax_slabs_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: volunteers volunteers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.volunteers
    ADD CONSTRAINT volunteers_pkey PRIMARY KEY (id);


--
-- Name: voucher_analytical_lines voucher_analytical_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_analytical_lines
    ADD CONSTRAINT voucher_analytical_lines_pkey PRIMARY KEY (id);


--
-- Name: voucher_lines voucher_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_lines
    ADD CONSTRAINT voucher_lines_pkey PRIMARY KEY (id);


--
-- Name: vouchers vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_pkey PRIMARY KEY (id);


--
-- Name: idx_accounts_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_accounts_code ON public.accounts USING btree (code);


--
-- Name: idx_accounts_partner_class; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_partner_class ON public.accounts USING btree (partner_class);


--
-- Name: idx_accounts_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_type ON public.accounts USING btree (type);


--
-- Name: idx_advances_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_advances_emp ON public.employee_advances USING btree (employee_id);


--
-- Name: idx_advances_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_advances_status ON public.employee_advances USING btree (status);


--
-- Name: idx_areas_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_areas_city ON public.areas USING btree (city_id);


--
-- Name: idx_areas_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_areas_name ON public.areas USING btree (name);


--
-- Name: idx_attendance_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_date ON public.attendance_logs USING btree (date);


--
-- Name: idx_attendance_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_emp ON public.attendance_logs USING btree (employee_id);


--
-- Name: idx_audit_action; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_action ON public.audit_logs USING btree (action);


--
-- Name: idx_audit_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_created ON public.audit_logs USING btree (created_at);


--
-- Name: idx_audit_module; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_module ON public.audit_logs USING btree (module);


--
-- Name: idx_audit_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_user ON public.audit_logs USING btree (user_id);


--
-- Name: idx_campaigns_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_campaigns_slug ON public.campaigns USING btree (slug);


--
-- Name: idx_campaigns_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_status ON public.campaigns USING btree (status);


--
-- Name: idx_cities_district; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cities_district ON public.cities USING btree (district_id);


--
-- Name: idx_cities_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cities_name ON public.cities USING btree (name);


--
-- Name: idx_companies_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_companies_name ON public.companies USING btree (name);


--
-- Name: idx_contacts_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_status ON public.contact_messages USING btree (status);


--
-- Name: idx_cost_centers_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cost_centers_active ON public.cost_centers USING btree (active);


--
-- Name: idx_cost_centers_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_cost_centers_code ON public.cost_centers USING btree (code);


--
-- Name: idx_countries_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_countries_name ON public.countries USING btree (name);


--
-- Name: idx_disb_batch_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_disb_batch_no ON public.disbursement_batches USING btree (batch_no);


--
-- Name: idx_disb_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disb_date ON public.disbursement_batches USING btree (batch_date);


--
-- Name: idx_disb_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disb_status ON public.disbursement_batches USING btree (status);


--
-- Name: idx_dist_donee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dist_donee ON public.donation_distributions USING btree (donee_id);


--
-- Name: idx_dist_donor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dist_donor ON public.donation_distributions USING btree (donor_id);


--
-- Name: idx_dist_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dist_month ON public.donation_distributions USING btree (month_key);


--
-- Name: idx_dist_receipt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dist_receipt ON public.donation_distributions USING btree (receipt_id);


--
-- Name: idx_districts_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_districts_name ON public.districts USING btree (name);


--
-- Name: idx_districts_province; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_districts_province ON public.districts USING btree (province_id);


--
-- Name: idx_dlines_batch; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dlines_batch ON public.disbursement_lines USING btree (batch_id);


--
-- Name: idx_dlines_donee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dlines_donee ON public.disbursement_lines USING btree (donee_id);


--
-- Name: idx_dlines_donor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dlines_donor ON public.disbursement_lines USING btree (donor_id);


--
-- Name: idx_dlines_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dlines_month ON public.disbursement_lines USING btree (month_key);


--
-- Name: idx_donees_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donees_category ON public.donees USING btree (category);


--
-- Name: idx_donees_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donees_city ON public.donees USING btree (city_id);


--
-- Name: idx_case_coordinators_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_case_coordinators_active ON public.case_coordinators USING btree (active);


--
-- Name: idx_case_coordinators_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_case_coordinators_name ON public.case_coordinators USING btree (name);


--
-- Name: idx_donees_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donees_name ON public.donees USING btree (name);


--
-- Name: idx_donees_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donees_status ON public.donees USING btree (status);


--
-- Name: idx_donors_area; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donors_area ON public.donors USING btree (area_id);


--
-- Name: idx_donors_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donors_city ON public.donors USING btree (city_id);


--
-- Name: idx_donors_membership; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donors_membership ON public.donors USING btree (membership_no);


--
-- Name: idx_donors_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donors_name ON public.donors USING btree (name);


--
-- Name: idx_donors_portal_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_donors_portal_email ON public.donors USING btree (portal_email);


--
-- Name: idx_employees_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_employees_code ON public.employees USING btree (code);


--
-- Name: idx_employees_dept; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_dept ON public.employees USING btree (department);


--
-- Name: idx_employees_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_status ON public.employees USING btree (status);


--
-- Name: idx_impact_donee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_impact_donee ON public.donor_impact_links USING btree (donee_id);


--
-- Name: idx_impact_donor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_impact_donor ON public.donor_impact_links USING btree (donor_id);


--
-- Name: idx_leads_assigned; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_assigned ON public.leads USING btree (assigned_to);


--
-- Name: idx_leads_campaign; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_campaign ON public.leads USING btree (campaign_id);


--
-- Name: idx_leads_stage; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_stage ON public.leads USING btree (stage);


--
-- Name: idx_leaves_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leaves_emp ON public.leave_requests USING btree (employee_id);


--
-- Name: idx_leaves_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leaves_status ON public.leave_requests USING btree (status);


--
-- Name: idx_loans_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_emp ON public.employee_loans USING btree (employee_id);


--
-- Name: idx_loans_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_status ON public.employee_loans USING btree (status);


--
-- Name: idx_massign_mission; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_massign_mission ON public.mission_assignments USING btree (mission_id);


--
-- Name: idx_massign_vol; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_massign_vol ON public.mission_assignments USING btree (volunteer_id);


--
-- Name: idx_media_link; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_link ON public.media_assets USING btree (link_type, link_id);


--
-- Name: idx_media_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_type ON public.media_assets USING btree (media_type);


--
-- Name: idx_missions_share; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_share ON public.missions USING btree (share_on_website);


--
-- Name: idx_missions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_status ON public.missions USING btree (status);


--
-- Name: idx_missions_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_type ON public.missions USING btree (mission_type);


--
-- Name: idx_mres_mission; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mres_mission ON public.mission_results USING btree (mission_id);


--
-- Name: idx_mres_vol; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mres_vol ON public.mission_results USING btree (volunteer_id);


--
-- Name: idx_mtypes_custom_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_mtypes_custom_name ON public.mission_types_custom USING btree (name);


--
-- Name: idx_nadra_cnic; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_nadra_cnic ON public.nadra_records USING btree (cnic);


--
-- Name: idx_outbox_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_outbox_email ON public.email_outbox USING btree (to_email);


--
-- Name: idx_posts_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_posts_category ON public.posts USING btree (category);


--
-- Name: idx_posts_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_posts_published ON public.posts USING btree (published);


--
-- Name: idx_posts_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_posts_slug ON public.posts USING btree (slug);


--
-- Name: idx_provinces_country; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_provinces_country ON public.provinces USING btree (country_id);


--
-- Name: idx_provinces_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_provinces_name ON public.provinces USING btree (name);


--
-- Name: idx_receipts_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receipts_date ON public.donation_receipts USING btree (receipt_date);


--
-- Name: idx_receipts_donor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receipts_donor ON public.donation_receipts USING btree (donor_id);


--
-- Name: idx_receipts_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_receipts_no ON public.donation_receipts USING btree (receipt_no);


--
-- Name: idx_receipts_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receipts_status ON public.donation_receipts USING btree (status);


--
-- Name: idx_remote_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_remote_emp ON public.remote_work_requests USING btree (employee_id);


--
-- Name: idx_remote_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_remote_status ON public.remote_work_requests USING btree (status);


--
-- Name: idx_rlines_cc; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rlines_cc ON public.donation_receipt_lines USING btree (cost_center_id);


--
-- Name: idx_rlines_donee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rlines_donee ON public.donation_receipt_lines USING btree (donee_id);


--
-- Name: idx_rlines_receipt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rlines_receipt ON public.donation_receipt_lines USING btree (receipt_id);


--
-- Name: idx_roles_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_roles_name ON public.roles USING btree (name);


--
-- Name: idx_salary_runs_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_salary_runs_month ON public.salary_runs USING btree (month_key);


--
-- Name: idx_site_pages_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_site_pages_slug ON public.site_pages USING btree (slug);


--
-- Name: idx_slips_emp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_slips_emp ON public.salary_slips USING btree (employee_id);


--
-- Name: idx_slips_run; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_slips_run ON public.salary_slips USING btree (run_id);


--
-- Name: idx_tax_slabs_fy; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tax_slabs_fy ON public.tax_slabs USING btree (fiscal_year);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role_id);


--
-- Name: idx_vanal_cc; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vanal_cc ON public.voucher_analytical_lines USING btree (cost_center_id);


--
-- Name: idx_vanal_vline; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vanal_vline ON public.voucher_analytical_lines USING btree (voucher_line_id);


--
-- Name: idx_vendors_city; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vendors_city ON public.vendors USING btree (city_id);


--
-- Name: idx_vendors_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vendors_name ON public.vendors USING btree (name);


--
-- Name: idx_vlines_account; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vlines_account ON public.voucher_lines USING btree (account_id);


--
-- Name: idx_vlines_cost_center; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vlines_cost_center ON public.voucher_lines USING btree (cost_center_id);


--
-- Name: idx_vlines_partner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vlines_partner ON public.voucher_lines USING btree (partner_type, partner_id);


--
-- Name: idx_vlines_voucher; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vlines_voucher ON public.voucher_lines USING btree (voucher_id);


--
-- Name: idx_volunteers_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_volunteers_email ON public.volunteers USING btree (email);


--
-- Name: idx_volunteers_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_volunteers_type ON public.volunteers USING btree (volunteer_type);


--
-- Name: idx_vouchers_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vouchers_date ON public.vouchers USING btree (voucher_date);


--
-- Name: idx_vouchers_no; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_vouchers_no ON public.vouchers USING btree (voucher_no);


--
-- Name: idx_vouchers_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vouchers_status ON public.vouchers USING btree (status);


--
-- Name: idx_vouchers_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_vouchers_type ON public.vouchers USING btree (voucher_type);


--
-- Name: areas areas_city_id_cities_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE CASCADE;


--
-- Name: attendance_logs attendance_logs_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_logs
    ADD CONSTRAINT attendance_logs_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: cities cities_district_id_districts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_coordinators
    ADD CONSTRAINT case_coordinators_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_district_id_districts_id_fk FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE CASCADE;


--
-- Name: disbursement_batches disbursement_batches_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_batches
    ADD CONSTRAINT disbursement_batches_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: disbursement_batches disbursement_batches_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_batches
    ADD CONSTRAINT disbursement_batches_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE SET NULL;


--
-- Name: disbursement_lines disbursement_lines_batch_id_disbursement_batches_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_batch_id_disbursement_batches_id_fk FOREIGN KEY (batch_id) REFERENCES public.disbursement_batches(id) ON DELETE CASCADE;


--
-- Name: disbursement_lines disbursement_lines_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: disbursement_lines disbursement_lines_donee_id_donees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_donee_id_donees_id_fk FOREIGN KEY (donee_id) REFERENCES public.donees(id) ON DELETE SET NULL;


--
-- Name: disbursement_lines disbursement_lines_donor_id_donors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_donor_id_donors_id_fk FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE SET NULL;


--
-- Name: disbursement_lines disbursement_lines_receipt_id_donation_receipts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_receipt_id_donation_receipts_id_fk FOREIGN KEY (receipt_id) REFERENCES public.donation_receipts(id) ON DELETE SET NULL;


--
-- Name: disbursement_lines disbursement_lines_receipt_line_id_donation_receipt_lines_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disbursement_lines
    ADD CONSTRAINT disbursement_lines_receipt_line_id_donation_receipt_lines_id_fk FOREIGN KEY (receipt_line_id) REFERENCES public.donation_receipt_lines(id) ON DELETE SET NULL;


--
-- Name: districts districts_province_id_provinces_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.districts
    ADD CONSTRAINT districts_province_id_provinces_id_fk FOREIGN KEY (province_id) REFERENCES public.provinces(id) ON DELETE CASCADE;


--
-- Name: donation_distributions donation_distributions_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: donation_distributions donation_distributions_donee_id_donees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_donee_id_donees_id_fk FOREIGN KEY (donee_id) REFERENCES public.donees(id) ON DELETE SET NULL;


--
-- Name: donation_distributions donation_distributions_donor_id_donors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_donor_id_donors_id_fk FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE;


--
-- Name: donation_distributions donation_distributions_receipt_id_donation_receipts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_receipt_id_donation_receipts_id_fk FOREIGN KEY (receipt_id) REFERENCES public.donation_receipts(id) ON DELETE CASCADE;


--
-- Name: donation_distributions donation_distributions_receipt_line_id_donation_receipt_lines_i; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_distributions
    ADD CONSTRAINT donation_distributions_receipt_line_id_donation_receipt_lines_i FOREIGN KEY (receipt_line_id) REFERENCES public.donation_receipt_lines(id) ON DELETE CASCADE;


--
-- Name: donation_receipt_lines donation_receipt_lines_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipt_lines
    ADD CONSTRAINT donation_receipt_lines_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: donation_receipt_lines donation_receipt_lines_donee_id_donees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipt_lines
    ADD CONSTRAINT donation_receipt_lines_donee_id_donees_id_fk FOREIGN KEY (donee_id) REFERENCES public.donees(id) ON DELETE SET NULL;


--
-- Name: donation_receipt_lines donation_receipt_lines_receipt_id_donation_receipts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipt_lines
    ADD CONSTRAINT donation_receipt_lines_receipt_id_donation_receipts_id_fk FOREIGN KEY (receipt_id) REFERENCES public.donation_receipts(id) ON DELETE CASCADE;


--
-- Name: donation_receipts donation_receipts_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipts
    ADD CONSTRAINT donation_receipts_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: donation_receipts donation_receipts_donor_id_donors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipts
    ADD CONSTRAINT donation_receipts_donor_id_donors_id_fk FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE RESTRICT;


--
-- Name: donation_receipts donation_receipts_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donation_receipts
    ADD CONSTRAINT donation_receipts_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE SET NULL;


--
-- Name: donees donees_area_id_areas_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_area_id_areas_id_fk FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE SET NULL;


--
-- Name: donees donees_city_id_cities_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


--
-- Name: donees donees_country_id_countries_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_country_id_countries_id_fk FOREIGN KEY (country_id) REFERENCES public.countries(id) ON DELETE SET NULL;


--
-- Name: donees donees_district_id_districts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_district_id_districts_id_fk FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;


--
-- Name: donees donees_province_id_provinces_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donees
    ADD CONSTRAINT donees_province_id_provinces_id_fk FOREIGN KEY (province_id) REFERENCES public.provinces(id) ON DELETE SET NULL;


--
-- Name: donor_impact_links donor_impact_links_donee_id_donees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links
    ADD CONSTRAINT donor_impact_links_donee_id_donees_id_fk FOREIGN KEY (donee_id) REFERENCES public.donees(id) ON DELETE CASCADE;


--
-- Name: donor_impact_links donor_impact_links_donor_id_donors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links
    ADD CONSTRAINT donor_impact_links_donor_id_donors_id_fk FOREIGN KEY (donor_id) REFERENCES public.donors(id) ON DELETE CASCADE;


--
-- Name: donor_impact_links donor_impact_links_media_asset_id_media_assets_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links
    ADD CONSTRAINT donor_impact_links_media_asset_id_media_assets_id_fk FOREIGN KEY (media_asset_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;


--
-- Name: donor_impact_links donor_impact_links_receipt_id_donation_receipts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donor_impact_links
    ADD CONSTRAINT donor_impact_links_receipt_id_donation_receipts_id_fk FOREIGN KEY (receipt_id) REFERENCES public.donation_receipts(id) ON DELETE SET NULL;


--
-- Name: donors donors_area_id_areas_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_area_id_areas_id_fk FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE SET NULL;


--
-- Name: donors donors_city_id_cities_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


--
-- Name: donors donors_country_id_countries_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_country_id_countries_id_fk FOREIGN KEY (country_id) REFERENCES public.countries(id) ON DELETE SET NULL;


--
-- Name: donors donors_district_id_districts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_district_id_districts_id_fk FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;


--
-- Name: donors donors_province_id_provinces_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.donors
    ADD CONSTRAINT donors_province_id_provinces_id_fk FOREIGN KEY (province_id) REFERENCES public.provinces(id) ON DELETE SET NULL;


--
-- Name: employee_advances employee_advances_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_advances employee_advances_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE SET NULL;


--
-- Name: employee_loans employee_loans_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_loans
    ADD CONSTRAINT employee_loans_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_loans employee_loans_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_loans
    ADD CONSTRAINT employee_loans_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE SET NULL;


--
-- Name: leads leads_assigned_to_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_assigned_to_users_id_fk FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: leads leads_campaign_id_campaigns_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_campaign_id_campaigns_id_fk FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE SET NULL;


--
-- Name: leave_requests leave_requests_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: mission_assignments mission_assignments_mission_id_missions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_assignments
    ADD CONSTRAINT mission_assignments_mission_id_missions_id_fk FOREIGN KEY (mission_id) REFERENCES public.missions(id) ON DELETE CASCADE;


--
-- Name: mission_assignments mission_assignments_volunteer_id_volunteers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_assignments
    ADD CONSTRAINT mission_assignments_volunteer_id_volunteers_id_fk FOREIGN KEY (volunteer_id) REFERENCES public.volunteers(id) ON DELETE CASCADE;


--
-- Name: mission_results mission_results_mission_id_missions_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_results
    ADD CONSTRAINT mission_results_mission_id_missions_id_fk FOREIGN KEY (mission_id) REFERENCES public.missions(id) ON DELETE CASCADE;


--
-- Name: mission_results mission_results_volunteer_id_volunteers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mission_results
    ADD CONSTRAINT mission_results_volunteer_id_volunteers_id_fk FOREIGN KEY (volunteer_id) REFERENCES public.volunteers(id) ON DELETE CASCADE;


--
-- Name: missions missions_city_id_cities_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


--
-- Name: missions missions_country_id_countries_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_country_id_countries_id_fk FOREIGN KEY (country_id) REFERENCES public.countries(id) ON DELETE SET NULL;


--
-- Name: missions missions_district_id_districts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_district_id_districts_id_fk FOREIGN KEY (district_id) REFERENCES public.districts(id) ON DELETE SET NULL;


--
-- Name: missions missions_province_id_provinces_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_province_id_provinces_id_fk FOREIGN KEY (province_id) REFERENCES public.provinces(id) ON DELETE SET NULL;


--
-- Name: provinces provinces_country_id_countries_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.provinces
    ADD CONSTRAINT provinces_country_id_countries_id_fk FOREIGN KEY (country_id) REFERENCES public.countries(id) ON DELETE CASCADE;


--
-- Name: remote_work_requests remote_work_requests_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_work_requests
    ADD CONSTRAINT remote_work_requests_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: salary_runs salary_runs_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_runs
    ADD CONSTRAINT salary_runs_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE SET NULL;


--
-- Name: salary_slips salary_slips_employee_id_employees_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_slips
    ADD CONSTRAINT salary_slips_employee_id_employees_id_fk FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: salary_slips salary_slips_run_id_salary_runs_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salary_slips
    ADD CONSTRAINT salary_slips_run_id_salary_runs_id_fk FOREIGN KEY (run_id) REFERENCES public.salary_runs(id) ON DELETE CASCADE;


--
-- Name: users users_role_id_roles_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_id_roles_id_fk FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE SET NULL;


--
-- Name: vendors vendors_city_id_cities_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_city_id_cities_id_fk FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


--
-- Name: voucher_analytical_lines voucher_analytical_lines_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_analytical_lines
    ADD CONSTRAINT voucher_analytical_lines_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE CASCADE;


--
-- Name: voucher_analytical_lines voucher_analytical_lines_voucher_line_id_voucher_lines_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_analytical_lines
    ADD CONSTRAINT voucher_analytical_lines_voucher_line_id_voucher_lines_id_fk FOREIGN KEY (voucher_line_id) REFERENCES public.voucher_lines(id) ON DELETE CASCADE;


--
-- Name: voucher_lines voucher_lines_account_id_accounts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_lines
    ADD CONSTRAINT voucher_lines_account_id_accounts_id_fk FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;


--
-- Name: voucher_lines voucher_lines_cost_center_id_cost_centers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_lines
    ADD CONSTRAINT voucher_lines_cost_center_id_cost_centers_id_fk FOREIGN KEY (cost_center_id) REFERENCES public.cost_centers(id) ON DELETE SET NULL;


--
-- Name: voucher_lines voucher_lines_voucher_id_vouchers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_lines
    ADD CONSTRAINT voucher_lines_voucher_id_vouchers_id_fk FOREIGN KEY (voucher_id) REFERENCES public.vouchers(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--



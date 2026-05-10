// Per-table UI schemas for the polished Feature Browser used inside UserWorkspace.
// Each schema lists visible/editable fields with Bangla labels and field types.
// Tables not listed here fall back to a generic key/value layout.

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "boolean"
  | "select"
  | "readonly";

export interface FieldSchema {
  key: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  placeholder?: string;
  /** Show this column in the table list */
  inList?: boolean;
  /** Show this field in create form */
  inCreate?: boolean;
  /** Show this field in edit form */
  inEdit?: boolean;
  /** Mark as currency for nicer formatting in list */
  currency?: boolean;
  /** Column width hint */
  width?: string;
}

export interface TableSchema {
  title: string;
  icon?: string;
  /** Searchable keys (client-side fuzzy match) */
  searchKeys: string[];
  fields: FieldSchema[];
}

const all = { inList: true, inCreate: true, inEdit: true } as const;

export const FEATURE_SCHEMAS: Record<string, TableSchema> = {
  applications: {
    title: "আবেদন ট্র্যাকিং",
    searchKeys: ["applicant_name", "applicant_phone", "applicant_nid", "tracking_no", "app_type"],
    fields: [
      { key: "tracking_no", label: "ট্র্যাকিং নং", type: "text", ...all },
      { key: "applicant_name", label: "আবেদনকারীর নাম", type: "text", ...all },
      { key: "applicant_phone", label: "মোবাইল", type: "text", ...all },
      { key: "applicant_nid", label: "এনআইডি", type: "text", ...all },
      { key: "app_type", label: "ধরন", type: "text", ...all },
      { key: "custom_type", label: "কাস্টম ধরন", type: "text", inList: false, inCreate: true, inEdit: true },
      {
        key: "status", label: "অবস্থা", type: "select", ...all,
        options: [
          { value: "new", label: "নতুন" },
          { value: "processing", label: "প্রসেসিং" },
          { value: "completed", label: "সম্পন্ন" },
          { value: "cancelled", label: "বাতিল" },
        ],
      },
      { key: "govt_fee", label: "সরকারি ফি", type: "number", currency: true, ...all },
      { key: "customer_fee", label: "গ্রাহক ফি", type: "number", currency: true, ...all },
      { key: "paid", label: "পরিশোধিত", type: "boolean", ...all },
      { key: "expected_date", label: "প্রত্যাশিত তারিখ", type: "date", inList: false, inCreate: true, inEdit: true },
      { key: "notes", label: "মন্তব্য", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  ledger_entries: {
    title: "দৈনিক হিসাব",
    searchKeys: ["customer_name", "customer_phone", "label", "kind"],
    fields: [
      { key: "entry_date", label: "তারিখ", type: "date", ...all },
      {
        key: "kind", label: "ধরন", type: "select", ...all,
        options: [
          { value: "income", label: "আয়" },
          { value: "expense", label: "খরচ" },
          { value: "due", label: "বকেয়া" },
          { value: "payment", label: "পেমেন্ট" },
        ],
      },
      { key: "label", label: "বিবরণ", type: "text", ...all },
      { key: "customer_name", label: "গ্রাহক", type: "text", ...all },
      { key: "customer_phone", label: "মোবাইল", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "quantity", label: "পরিমাণ", type: "number", inList: false, inCreate: true, inEdit: true },
      { key: "govt_fee", label: "সরকারি ফি", type: "number", currency: true, ...all },
      { key: "customer_fee", label: "গ্রাহক ফি", type: "number", currency: true, ...all },
      { key: "expense_amount", label: "খরচ", type: "number", currency: true, ...all },
      { key: "due_amount", label: "বকেয়া", type: "number", currency: true, ...all },
      { key: "paid", label: "পরিশোধিত", type: "boolean", ...all },
      { key: "notes", label: "মন্তব্য", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  customers: {
    title: "গ্রাহক CRM",
    searchKeys: ["name", "phone", "nid"],
    fields: [
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "phone", label: "মোবাইল", type: "text", ...all },
      { key: "nid", label: "এনআইডি", type: "text", ...all },
      { key: "active", label: "সক্রিয়", type: "boolean", ...all },
      { key: "notes", label: "মন্তব্য", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  birth_records: {
    title: "জন্ম নিবন্ধন",
    searchKeys: ["name", "brn", "father_name", "mother_name", "ward"],
    fields: [
      { key: "serial", label: "ক্রমিক", type: "number", ...all },
      { key: "brn", label: "BRN", type: "text", ...all },
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "father_name", label: "পিতা", type: "text", ...all },
      { key: "mother_name", label: "মাতা", type: "text", ...all },
      { key: "date_of_birth", label: "জন্ম তারিখ", type: "text", ...all },
      { key: "gender", label: "লিঙ্গ", type: "text", ...all },
      { key: "ward", label: "ওয়ার্ড", type: "text", ...all },
      { key: "registration_date", label: "নিবন্ধন তারিখ", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "certificate_date", label: "সনদ তারিখ", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "address", label: "ঠিকানা", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  voter_records: {
    title: "ভোটার তালিকা",
    searchKeys: ["name", "nid", "father_name", "mother_name", "area"],
    fields: [
      { key: "serial", label: "ক্রমিক", type: "text", ...all },
      { key: "nid", label: "NID", type: "text", ...all },
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "father_name", label: "পিতা", type: "text", ...all },
      { key: "mother_name", label: "মাতা", type: "text", ...all },
      { key: "date_of_birth", label: "জন্ম তারিখ", type: "text", ...all },
      { key: "occupation", label: "পেশা", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "area", label: "এলাকা", type: "text", ...all },
      { key: "address", label: "ঠিকানা", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  tax_records: {
    title: "ট্যাক্স / কর",
    searchKeys: ["taxpayer_name", "holding_no", "nid", "mobile", "ward"],
    fields: [
      { key: "serial_no", label: "ক্রমিক", type: "number", ...all },
      { key: "holding_no", label: "হোল্ডিং নং", type: "text", ...all },
      { key: "taxpayer_name", label: "করদাতা", type: "text", ...all },
      { key: "father_name", label: "পিতা", type: "text", ...all },
      { key: "nid", label: "NID", type: "text", ...all },
      { key: "mobile", label: "মোবাইল", type: "text", ...all },
      { key: "ward", label: "ওয়ার্ড", type: "text", ...all },
      { key: "year", label: "বছর", type: "text", ...all },
      { key: "total_tax", label: "মোট কর", type: "number", currency: true, ...all },
      { key: "paid_amount", label: "পরিশোধিত", type: "number", currency: true, ...all },
      { key: "due_amount", label: "বকেয়া", type: "number", currency: true, ...all },
      { key: "address", label: "ঠিকানা", type: "textarea", inList: false, inCreate: true, inEdit: true },
      { key: "notes", label: "মন্তব্য", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  vgf_programs: {
    title: "ভিজিএফ প্রোগ্রাম",
    searchKeys: ["name", "fiscal_year", "status"],
    fields: [
      { key: "name", label: "প্রোগ্রাম নাম", type: "text", ...all },
      { key: "fiscal_year", label: "অর্থবছর", type: "text", ...all },
      {
        key: "status", label: "অবস্থা", type: "select", ...all,
        options: [
          { value: "draft", label: "খসড়া" },
          { value: "active", label: "চলমান" },
          { value: "closed", label: "সমাপ্ত" },
        ],
      },
      { key: "description", label: "বিবরণ", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  vgf_beneficiaries: {
    title: "ভিজিএফ উপকারভোগী",
    searchKeys: ["name", "nid", "ward", "village", "parent_name"],
    fields: [
      { key: "token_no", label: "টোকেন নং", type: "number", ...all },
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "parent_name", label: "পিতা/স্বামী", type: "text", ...all },
      { key: "nid", label: "NID", type: "text", ...all },
      { key: "date_of_birth", label: "জন্ম তারিখ", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "ward", label: "ওয়ার্ড", type: "text", ...all },
      { key: "village", label: "গ্রাম", type: "text", ...all },
      { key: "distributed", label: "বিতরণ হয়েছে", type: "boolean", ...all },
    ],
  },

  custom_lists: {
    title: "কাস্টম তালিকা",
    searchKeys: ["name", "category"],
    fields: [
      { key: "name", label: "তালিকার নাম", type: "text", ...all },
      { key: "category", label: "শ্রেণী", type: "text", ...all },
      { key: "description", label: "বিবরণ", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  custom_list_members: {
    title: "তালিকা সদস্য",
    searchKeys: ["name", "mobile", "nid", "parent_name", "ward"],
    fields: [
      { key: "serial_no", label: "ক্রমিক", type: "number", ...all },
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "parent_name", label: "পিতা/স্বামী", type: "text", ...all },
      { key: "mobile", label: "মোবাইল", type: "text", ...all },
      { key: "nid", label: "NID", type: "text", ...all },
      { key: "date_of_birth", label: "জন্ম তারিখ", type: "text", inList: false, inCreate: true, inEdit: true },
      { key: "ward", label: "ওয়ার্ড", type: "text", ...all },
      { key: "address", label: "ঠিকানা", type: "textarea", inList: false, inCreate: true, inEdit: true },
      { key: "notes", label: "মন্তব্য", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  nid_scans: {
    title: "NID স্ক্যান",
    searchKeys: ["name", "nid", "parent_name"],
    fields: [
      { key: "name", label: "নাম", type: "text", ...all },
      { key: "parent_name", label: "পিতা/মাতা", type: "text", ...all },
      { key: "nid", label: "NID", type: "text", ...all },
      { key: "date_of_birth", label: "জন্ম তারিখ", type: "text", ...all },
      { key: "source", label: "উৎস", type: "text", ...all },
      { key: "address", label: "ঠিকানা", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  uploads: {
    title: "আপলোড",
    searchKeys: ["file_name", "kind", "area"],
    fields: [
      { key: "file_name", label: "ফাইলের নাম", type: "text", ...all },
      { key: "kind", label: "ধরন", type: "text", ...all },
      { key: "area", label: "এলাকা", type: "text", ...all },
      { key: "record_count", label: "রেকর্ড সংখ্যা", type: "number", ...all },
    ],
  },

  user_wallets: {
    title: "ওয়ালেট",
    searchKeys: [],
    fields: [
      { key: "balance", label: "ব্যালেন্স", type: "number", currency: true, inList: true, inCreate: false, inEdit: true },
      { key: "last_charged_on", label: "শেষ চার্জ তারিখ", type: "date", inList: true, inCreate: false, inEdit: true },
    ],
  },

  wallet_transactions: {
    title: "ওয়ালেট লেনদেন",
    searchKeys: ["kind", "note"],
    fields: [
      { key: "kind", label: "ধরন", type: "readonly", inList: true, inCreate: false, inEdit: false },
      { key: "amount", label: "পরিমাণ", type: "readonly", currency: true, inList: true, inCreate: false, inEdit: false },
      { key: "balance_after", label: "পরবর্তী ব্যালেন্স", type: "readonly", currency: true, inList: true, inCreate: false, inEdit: false },
      { key: "note", label: "নোট", type: "readonly", inList: true, inCreate: false, inEdit: false },
    ],
  },

  recharge_requests: {
    title: "রিচার্জ অনুরোধ",
    searchKeys: ["method", "reference"],
    fields: [
      { key: "amount", label: "পরিমাণ", type: "number", currency: true, ...all },
      { key: "method", label: "মাধ্যম", type: "text", ...all },
      { key: "reference", label: "রেফারেন্স", type: "text", ...all },
      {
        key: "status", label: "অবস্থা", type: "select", ...all,
        options: [
          { value: "pending", label: "অপেক্ষমাণ" },
          { value: "approved", label: "অনুমোদিত" },
          { value: "rejected", label: "বাতিল" },
        ],
      },
      { key: "admin_notes", label: "এডমিন নোট", type: "textarea", inList: false, inCreate: true, inEdit: true },
    ],
  },

  audit_logs: {
    title: "অডিট লগ",
    searchKeys: ["action", "table_name", "summary"],
    fields: [
      { key: "action", label: "অ্যাকশন", type: "readonly", inList: true, inCreate: false, inEdit: false },
      { key: "table_name", label: "টেবিল", type: "readonly", inList: true, inCreate: false, inEdit: false },
      { key: "summary", label: "সারাংশ", type: "readonly", inList: true, inCreate: false, inEdit: false },
    ],
  },
};

export function getSchema(table: string): TableSchema | undefined {
  return FEATURE_SCHEMAS[table];
}

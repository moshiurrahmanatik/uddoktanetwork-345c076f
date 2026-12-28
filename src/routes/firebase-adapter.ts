import { auth, db, storage } from "@/lib/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile as fbUpdateProfile,
  User as FbUser,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  QueryConstraint,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";

// Short-TTL in-memory caches + in-flight deduplication to keep the UI instant
const profileCache = new Map<string, { data: any; ts: number }>();
const inflightProfiles = new Map<string, Promise<any>>();
const rolesCache = new Map<string, { data: any[]; ts: number }>();
const inflightRoles = new Map<string, Promise<any[]>>();
const CACHE_TTL_MS = 30_000;

export function invalidateProfileCache(uid?: string) {
  if (uid) {
    profileCache.delete(uid);
    inflightProfiles.delete(uid);
    rolesCache.delete(uid);
    inflightRoles.delete(uid);
  } else {
    profileCache.clear();
    inflightProfiles.clear();
    rolesCache.clear();
    inflightRoles.clear();
  }
}

const SUPER_ADMIN_UIDS = new Set(["erzNe0XzKlhTxraJdFovh6Km85h1"]);
const SUPER_ADMIN_EMAILS = new Set([
  "moshiuratik@gmail.com",
  "admin@uddoktanetwork.com",
  "admin@uddoktanetwork.local",
]);

function isSuperAdminIdentity(uid?: string | null, u: FbUser | null = auth.currentUser): boolean {
  if (uid && SUPER_ADMIN_UIDS.has(uid)) return true;
  if (u && uid && u.uid !== uid) return false;
  const email = (u?.email || "").trim().toLowerCase();
  if (!email) return false;
  if (SUPER_ADMIN_EMAILS.has(email)) return true;
  if (email === "moshiurrahmanatik@gmail.com" && u?.emailVerified) return true;
  return false;
}

async function fetchProfileCached(uid: string): Promise<any> {
  const cached = profileCache.get(uid);
  if (cached && cached.data && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const existing = inflightProfiles.get(uid);
  if (existing) return existing;
  const p = (async () => {
    const refDoc = doc(db, "users", uid);
    try {
      let snap = await getDoc(refDoc);
      if (!snap.exists()) {
        try {
          snap = await getDocFromServer(refDoc);
        } catch {
          // keep snap
        }
      }
      const isSuper = isSuperAdminIdentity(uid);
      let val = snap.exists() ? { id: snap.id, user_id: snap.id, ...snap.data() } : null;
      if (isSuper) {
        val = {
          id: uid,
          user_id: uid,
          email: auth.currentUser?.email || "moshiuratik@gmail.com",
          full_name: auth.currentUser?.displayName || "Super Admin",
          ...(val || {}),
          account_type: (val as any)?.account_type || "admin",
          status: (val as any)?.status || "approved",
          profile_completed_at: (val as any)?.profile_completed_at || (val as any)?.submitted_at || new Date().toISOString(),
        };
      }
      if (val) {
        profileCache.set(uid, { data: val, ts: Date.now() });
      }
      return val;
    } catch {
      if (isSuperAdminIdentity(uid)) {
        return {
          id: uid,
          user_id: uid,
          email: auth.currentUser?.email || "moshiuratik@gmail.com",
          full_name: auth.currentUser?.displayName || "Super Admin",
          account_type: "admin",
          status: "approved",
          profile_completed_at: new Date().toISOString(),
        };
      }
      return null;
    } finally {
      inflightProfiles.delete(uid);
    }
  })();
  inflightProfiles.set(uid, p);
  return p;
}

async function fetchRolesCached(uid: string): Promise<any[]> {
  const cached = rolesCache.get(uid);
  if (cached && cached.data.length > 0 && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const existing = inflightRoles.get(uid);
  if (existing) return existing;
  const p = (async () => {
    const colRef = collection(db, "users", uid, "user_roles");
    const items: any[] = [];
    try {
      let snap;
      try {
        snap = await getDocsFromServer(colRef);
      } catch {
        snap = await getDocs(colRef);
      }
      snap.forEach((d) => {
        const data = d.data() || {};
        items.push({
          id: d.id,
          ...data,
          user_id: uid,
          role: typeof data.role === "string" ? data.role.trim().toLowerCase() : data.role,
        });
      });
    } catch {
      // Fallback to direct admin doc lookup if list failed
    }
    if (items.length === 0) {
      try {
        const adminRef = doc(db, "users", uid, "user_roles", "admin");
        let adminSnap;
        try {
          adminSnap = await getDocFromServer(adminRef);
        } catch {
          adminSnap = await getDoc(adminRef);
        }
        if (adminSnap.exists()) {
          const data = adminSnap.data() || {};
          items.push({
            id: adminSnap.id,
            ...data,
            user_id: uid,
            role: typeof data.role === "string" ? data.role.trim().toLowerCase() : "admin",
          });
        }
      } catch {
        // ignore
      }
    }
    if (isSuperAdminIdentity(uid) && !items.some((r) => r.role === "admin")) {
      items.push({ id: "admin", user_id: uid, role: "admin" });
    }
    if (items.length > 0) {
      rolesCache.set(uid, { data: items, ts: Date.now() });
    }
    inflightRoles.delete(uid);
    return items;
  })();
  inflightRoles.set(uid, p);
  return p;
}

function normalizeBdPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) return digits.slice(2);
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  return null;
}

// Fire-and-forget lookup sync so writes/logins never block on a second round-trip
function syncPhoneLookupAsync(user: FbUser | null, rawPhone: unknown) {
  const phone = normalizeBdPhone(rawPhone);
  if (!user || !user.email || !phone) return;
  void setDoc(
    doc(db, "phone_lookup", phone),
    {
      uid: user.uid,
      email: user.email,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  ).catch(() => {
    // Non-blocking best-effort lookup sync
  });
}

function mapUser(u: FbUser | null) {
  if (!u) return null;
  return {
    id: u.uid,
    aud: "authenticated",
    role: "authenticated",
    email: u.email || "",
    phone: u.phoneNumber || "",
    app_metadata: { provider: "email" },
    user_metadata: {
      full_name: u.displayName || "",
      name: u.displayName || "",
      avatar_url: u.photoURL || "",
    },
    created_at: u.metadata.creationTime || new Date().toISOString(),
    updated_at: u.metadata.lastSignInTime || new Date().toISOString(),
  };
}

function mapSession(u: FbUser | null) {
  if (!u) return null;
  const mappedUser = mapUser(u)!;
  return {
    access_token: "firebase-token",
    token_type: "bearer",
    expires_in: 3600,
    refresh_token: "firebase-refresh",
    user: mappedUser,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
  };
}

class QueryBuilder {
  private tableName: string;
  private constraints: QueryConstraint[] = [];
  private eqValues: Record<string, any> = {};
  private inMemoryFilters: Array<(doc: any) => boolean> = [];
  private isSingle = false;
  private isMaybeSingle = false;
  private headMode = false;
  private limitCount: number | null = null;
  private orderField: string | null = null;
  private orderAscending = true;
  private operation: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: any = null;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  private isProfileTable() {
    return this.tableName === "profiles" || this.tableName === "users";
  }

  private isRolesTable() {
    return this.tableName === "user_roles";
  }

  private getTargetUid(): string | null {
    const fromFilter = this.eqValues.user_id || this.eqValues.id;
    if (typeof fromFilter === "string" && fromFilter.trim()) return fromFilter.trim();
    return auth.currentUser?.uid || null;
  }

  select(_columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    this.operation = "select";
    if (options?.head) this.headMode = options.head;
    return this;
  }

  insert(data: any) {
    this.operation = "insert";
    this.payload = data;
    return this;
  }

  update(data: any) {
    this.operation = "update";
    this.payload = data;
    return this;
  }

  upsert(data: any, _options?: any) {
    this.operation = "upsert";
    this.payload = data;
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  eq(column: string, value: any) {
    if (value !== undefined) {
      this.eqValues[column] = value;
      this.constraints.push(where(column, "==", value));
      this.inMemoryFilters.push((d) => d[column] === value);
    }
    return this;
  }

  neq(column: string, value: any) {
    if (value !== undefined) {
      this.inMemoryFilters.push((d) => d[column] !== value);
    }
    return this;
  }

  gt(column: string, value: any) {
    this.inMemoryFilters.push((d) => d[column] > value);
    return this;
  }

  gte(column: string, value: any) {
    this.inMemoryFilters.push((d) => d[column] >= value);
    return this;
  }

  lt(column: string, value: any) {
    this.inMemoryFilters.push((d) => d[column] < value);
    return this;
  }

  lte(column: string, value: any) {
    this.inMemoryFilters.push((d) => d[column] <= value);
    return this;
  }

  in(column: string, values: any[]) {
    if (values && values.length > 0) {
      this.inMemoryFilters.push((d) => values.includes(d[column]));
    }
    return this;
  }

  is(column: string, value: any) {
    this.inMemoryFilters.push((d) => d[column] === value);
    return this;
  }

  like(column: string, pattern: string) {
    const raw = pattern.replace(/%/g, "").toLowerCase();
    this.inMemoryFilters.push((d) => String(d[column] || "").toLowerCase().includes(raw));
    return this;
  }

  ilike(column: string, pattern: string) {
    return this.like(column, pattern);
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderField = column;
    this.orderAscending = options?.ascending ?? true;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  range(from: number, to: number) {
    this.limitCount = to - from + 1;
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  maybeSingle() {
    this.isMaybeSingle = true;
    return this;
  }

  private getCollectionRef() {
    const user = auth.currentUser;
    if (this.isProfileTable()) {
      return collection(db, "users");
    }
    const sharedCollections = [
      "admin_config",
      "gov_services",
      "app_settings",
      "doc_templates",
      "print_templates",
      "audit_logs",
    ];
    if (sharedCollections.includes(this.tableName) || !user) {
      return collection(db, this.tableName);
    }
    return collection(db, "users", user.uid, this.tableName);
  }

  async then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any; count?: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    _onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      const colRef = this.getCollectionRef();

      if (this.operation === "insert" || this.operation === "upsert") {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload];
        const insertedData: any[] = [];
        for (const item of items) {
          const docId =
            item.id ||
            (this.isProfileTable()
              ? item.user_id || auth.currentUser?.uid || doc(colRef).id
              : doc(colRef).id);
          const cleanItem = {
            ...item,
            id: docId,
            updated_at: item.updated_at || new Date().toISOString(),
            created_at: item.created_at || new Date().toISOString(),
          };
          await setDoc(doc(colRef, docId), cleanItem, { merge: true });
          if (this.isProfileTable()) {
            const prev = profileCache.get(docId)?.data || {};
            profileCache.set(docId, { data: { ...prev, ...cleanItem }, ts: Date.now() });
            if (cleanItem.phone) syncPhoneLookupAsync(auth.currentUser, cleanItem.phone);
          }
          insertedData.push(cleanItem);
        }
        const res = {
          data: Array.isArray(this.payload) ? insertedData : (this.isSingle ? insertedData[0] : insertedData),
          error: null,
          count: insertedData.length,
        };
        return (onfulfilled ? onfulfilled(res) : res) as any;
      }

      if (this.operation === "update") {
        if (this.isProfileTable()) {
          const targetUid = this.getTargetUid();
          if (targetUid) {
            const payload = { ...this.payload, updated_at: new Date().toISOString() };
            await setDoc(doc(db, "users", targetUid), payload, { merge: true });
            const prev = profileCache.get(targetUid)?.data || { id: targetUid, user_id: targetUid };
            profileCache.set(targetUid, { data: { ...prev, ...payload }, ts: Date.now() });
            if (payload.phone) syncPhoneLookupAsync(auth.currentUser, payload.phone);
            const res = { data: null, error: null, count: 1 };
            return (onfulfilled ? onfulfilled(res) : res) as any;
          }
        }
        const idFilter = this.eqValues.id;
        if (typeof idFilter === "string" && idFilter.trim()) {
          await setDoc(
            doc(colRef, idFilter.trim()),
            { ...this.payload, updated_at: new Date().toISOString() },
            { merge: true }
          );
          const res = { data: null, error: null, count: 1 };
          return (onfulfilled ? onfulfilled(res) : res) as any;
        }
        const snap = await getDocs(colRef);
        let updatedCount = 0;
        for (const d of snap.docs) {
          const data = d.data();
          if (this.inMemoryFilters.every((fn) => fn(data))) {
            await updateDoc(d.ref, { ...this.payload, updated_at: new Date().toISOString() });
            updatedCount++;
          }
        }
        const res = { data: null, error: null, count: updatedCount };
        return (onfulfilled ? onfulfilled(res) : res) as any;
      }

      if (this.operation === "delete") {
        const idFilter = this.eqValues.id;
        if (typeof idFilter === "string" && idFilter.trim()) {
          await deleteDoc(doc(colRef, idFilter.trim()));
          const res = { data: null, error: null, count: 1 };
          return (onfulfilled ? onfulfilled(res) : res) as any;
        }
        const snap = await getDocs(colRef);
        let deletedCount = 0;
        for (const d of snap.docs) {
          const data = d.data();
          if (this.inMemoryFilters.every((fn) => fn(data))) {
            await deleteDoc(d.ref);
            deletedCount++;
          }
        }
        const res = { data: null, error: null, count: deletedCount };
        return (onfulfilled ? onfulfilled(res) : res) as any;
      }

      // SELECT — use cached direct doc get for profiles and cached list for user_roles
      let items: any[] = [];
      if (this.isProfileTable()) {
        const hasUidFilter = !!(this.eqValues.user_id || this.eqValues.id);
        if (hasUidFilter) {
          const targetUid = this.getTargetUid();
          if (targetUid) {
            const prof = await fetchProfileCached(targetUid);
            if (prof) items = [prof];
          }
        } else {
          // Admin panel list query: fetch all users (allowed only by Firestore isAdmin() rule)
          try {
            const snap = await getDocs(collection(db, "users"));
            snap.forEach((d) => items.push({ id: d.id, user_id: d.id, ...d.data() }));
          } catch {
            const targetUid = auth.currentUser?.uid;
            if (targetUid) {
              const prof = await fetchProfileCached(targetUid);
              if (prof) items = [prof];
            }
          }
        }
      } else if (this.isRolesTable()) {
        const targetUid = this.getTargetUid();
        if (targetUid) {
          items = [...(await fetchRolesCached(targetUid))];
        }
      } else {
        try {
          const snap = await getDocs(colRef);
          snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        } catch {
          items = [];
        }
      }

      if (!this.isRolesTable() && this.inMemoryFilters.length > 0) {
        items = items.filter((item) => this.inMemoryFilters.every((fn) => fn(item)));
      }

      if (this.orderField) {
        const field = this.orderField;
        const asc = this.orderAscending;
        items.sort((a, b) => {
          const va = a[field] ?? "";
          const vb = b[field] ?? "";
          if (va < vb) return asc ? -1 : 1;
          if (va > vb) return asc ? 1 : -1;
          return 0;
        });
      }

      const totalCount = items.length;
      if (this.limitCount !== null) {
        items = items.slice(0, this.limitCount);
      }

      let resultData: any = items;
      if (this.isSingle || this.isMaybeSingle) {
        resultData = items.length > 0 ? items[0] : null;
      }

      const res = {
        data: this.headMode ? null : resultData,
        error: null,
        count: totalCount,
      };
      return (onfulfilled ? onfulfilled(res) : res) as any;
    } catch (err: any) {
      const res = { data: null, error: { message: err?.message || String(err) }, count: 0 };
      return (onfulfilled ? onfulfilled(res) : res) as any;
    }
  }
}

export const firebaseAdapter = {
  auth: {
    async getUser() {
      await auth.authStateReady();
      const u = auth.currentUser;
      return { data: { user: mapUser(u) }, error: null };
    },
    async getSession() {
      await auth.authStateReady();
      const u = auth.currentUser;
      return { data: { session: mapSession(u) }, error: null };
    },
    async refreshSession() {
      await auth.authStateReady();
      const u = auth.currentUser;
      if (u) await u.getIdToken(true).catch(() => {});
      return { data: { session: mapSession(u) }, error: null };
    },
    async signInWithPassword({ email, password }: any) {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        invalidateProfileCache(cred.user.uid);
        // Non-blocking background sync of phone_lookup
        void fetchProfileCached(cred.user.uid).then((prof) => {
          if (prof?.phone) syncPhoneLookupAsync(cred.user, prof.phone);
        });
        return { data: { user: mapUser(cred.user), session: mapSession(cred.user) }, error: null };
      } catch (err: any) {
        return { data: { user: null, session: null }, error: { message: err?.message || "লগইন ব্যর্থ হয়েছে" } };
      }
    },
    async signUp({ email, password, options }: any) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const user = cred.user;
        const extraData = options?.data || {};

        if (extraData.full_name) {
          void fbUpdateProfile(user, { displayName: extraData.full_name }).catch(() => {});
        }

        const normalizedPhone = normalizeBdPhone(extraData.phone) || extraData.phone || "";
        const accountType = extraData.account_type || "udyokta";
        const initialStatus = accountType === "shop" || accountType === "freelancer" ? "approved" : "pending";

        const docData = {
          id: user.uid,
          user_id: user.uid,
          email: user.email,
          phone: normalizedPhone,
          full_name: extraData.full_name || "",
          account_type: accountType,
          status: initialStatus,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...extraData,
        };
        await setDoc(doc(db, "users", user.uid), docData, { merge: true });
        profileCache.set(user.uid, { data: docData, ts: Date.now() });
        syncPhoneLookupAsync(user, normalizedPhone);

        return { data: { user: mapUser(user), session: mapSession(user) }, error: null };
      } catch (err: any) {
        return { data: { user: null, session: null }, error: { message: err?.message || "রেজিস্ট্রেশন ব্যর্থ হয়েছে" } };
      }
    },
    async signOut() {
      invalidateProfileCache();
      await fbSignOut(auth);
      return { error: null };
    },
    onAuthStateChange(callback: (event: string, session: any) => void) {
      const unsub = onAuthStateChanged(auth, (u) => {
        if (!u) invalidateProfileCache();
        callback(u ? "SIGNED_IN" : "SIGNED_OUT", mapSession(u));
      });
      return {
        data: {
          subscription: {
            unsubscribe: () => unsub(),
          },
        },
      };
    },
    async resetPasswordForEmail(email: string) {
      try {
        await sendPasswordResetEmail(auth, email);
        return { data: {}, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err?.message || "পাসওয়ার্ড রিসেট লিংক পাঠাতে ব্যর্থ" } };
      }
    },
    async updateUser({ data }: any) {
      const u = auth.currentUser;
      if (!u) return { data: null, error: { message: "নট অথেনটিকেটেড" } };
      try {
        if (data?.full_name) {
          void fbUpdateProfile(u, { displayName: data.full_name }).catch(() => {});
        }
        if (data) {
          const patch = { ...data, updated_at: new Date().toISOString() };
          await setDoc(doc(db, "users", u.uid), patch, { merge: true });
          const prev = profileCache.get(u.uid)?.data || { id: u.uid, user_id: u.uid };
          profileCache.set(u.uid, { data: { ...prev, ...patch }, ts: Date.now() });
          if (data.phone) syncPhoneLookupAsync(u, data.phone);
        }
        return { data: { user: mapUser(u) }, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err?.message } };
      }
    },
  },
  from(tableName: string) {
    return new QueryBuilder(tableName);
  },
  storage: {
    from(bucket: string) {
      return {
        async upload(path: string, file: any, _options?: any) {
          try {
            const storageRef = ref(storage, `${bucket}/${path}`);
            await uploadBytes(storageRef, file);
            const url = await getDownloadURL(storageRef);
            return { data: { path, fullPath: `${bucket}/${path}`, url }, error: null };
          } catch (err: any) {
            return { data: null, error: { message: err?.message } };
          }
        },
        getPublicUrl(path: string) {
          return {
            data: {
              publicUrl: `https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0646579877.firebasestorage.app/o/${encodeURIComponent(
                `${bucket}/${path}`
              )}?alt=media`,
            },
          };
        },
        async download(path: string) {
          try {
            const storageRef = ref(storage, `${bucket}/${path}`);
            const url = await getDownloadURL(storageRef);
            const res = await fetch(url);
            const blob = await res.blob();
            return { data: blob, error: null };
          } catch (err: any) {
            return { data: null, error: { message: err?.message } };
          }
        },
        async createSignedUrl(path: string, _expiry: number) {
          try {
            const storageRef = ref(storage, `${bucket}/${path}`);
            const signedUrl = await getDownloadURL(storageRef);
            return { data: { signedUrl }, error: null };
          } catch (err: any) {
            return { data: null, error: { message: err?.message } };
          }
        },
        async remove(paths: string[]) {
          try {
            for (const p of paths) {
              const storageRef = ref(storage, `${bucket}/${p}`);
              await deleteObject(storageRef).catch(() => {});
            }
            return { data: paths, error: null };
          } catch (err: any) {
            return { data: null, error: { message: err?.message } };
          }
        },
      };
    },
  },
  channel(_channelName: string) {
    return {
      on: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }),
      subscribe: () => ({ unsubscribe: () => {} }),
    };
  },
  async rpc(fnName: string, args?: any) {
    if (fnName === "auth_email_for_phone") {
      const normalized = normalizeBdPhone(args?.p_phone ?? args?.phone);
      if (!normalized) return { data: null, error: null };
      try {
        const snap = await getDoc(doc(db, "phone_lookup", normalized));
        const foundEmail = snap.exists() ? snap.data()?.email : null;
        return { data: typeof foundEmail === "string" && foundEmail ? foundEmail : null, error: null };
      } catch {
        return { data: null, error: null };
      }
    }
    if (fnName === "has_role") {
      const uid = args?._user_id || auth.currentUser?.uid;
      const role = typeof args?._role === "string" ? args._role.trim().toLowerCase() : args?._role;
      if (!uid || !role) return { data: false, error: null };
      if (role === "admin" && isSuperAdminIdentity(uid)) return { data: true, error: null };
      const roles = await fetchRolesCached(uid);
      if (roles.some((r) => r.role === role)) return { data: true, error: null };
      const data = await fetchProfileCached(uid);
      const isMatch = data?.role === role || data?.account_type === role;
      return { data: !!isMatch, error: null };
    }
    if (fnName === "get_storage_status") {
      return { data: { used_bytes: 1024, limit_bytes: 52428800 }, error: null };
    }
    return { data: null, error: null };
  },
  functions: {
    async invoke(_name: string, _options?: any) {
      return { data: null, error: null };
    },
  },
};

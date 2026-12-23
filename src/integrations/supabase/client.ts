import { firebaseAdapter } from "./firebase-adapter";

// Export the Firebase-powered adapter matching the Supabase interface
// so that all existing hooks, routes, and components seamlessly use Google Firebase!
export const supabase: any = firebaseAdapter;

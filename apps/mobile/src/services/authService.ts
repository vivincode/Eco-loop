import { AccountType, PickupPreference, Profile } from "@/types/domain";
import { requireSupabase } from "@/services/supabase";
import { readLocalFileAsArrayBuffer } from "@/utils/readLocalFileBytes";
import { snapToApproximateGrid } from "@/utils/privacy";

export async function signUpWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
  accountType: AccountType;
  neighborhoodLabel: string;
}) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: {
        full_name: params.fullName,
        requested_account_type: params.accountType,
        neighborhood_label: params.neighborhoodLabel,
      },
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function sendPasswordReset(email: string) {
  const supabase = requireSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

export async function signOutUser() {
  const supabase = requireSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function fetchCurrentProfile(): Promise<Profile | null> {
  const supabase = requireSupabase();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function updateCurrentProfile(params: {
  fullName?: string;
  neighborhoodLabel?: string;
  municipalityCode?: string;
  preferredPickupOptions?: PickupPreference[];
  approxLat?: number;
  approxLng?: number;
  locationPermissionGranted?: boolean;
  expoPushToken?: string | null;
  avatarPath?: string | null;
}) {
  const supabase = requireSupabase();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw authError ?? new Error("Not authenticated");

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (params.fullName !== undefined) patch.full_name = params.fullName;
  if (params.neighborhoodLabel !== undefined) {
    patch.neighborhood_label = params.neighborhoodLabel;
  }
  if (params.municipalityCode !== undefined) {
    patch.municipality_code = params.municipalityCode;
  }
  if (params.preferredPickupOptions !== undefined) {
    patch.preferred_pickup_options = params.preferredPickupOptions;
  }
  if (params.locationPermissionGranted !== undefined) {
    patch.location_permission_granted = params.locationPermissionGranted;
  }
  if (params.expoPushToken !== undefined) {
    patch.expo_push_token = params.expoPushToken;
  }
  if (params.avatarPath !== undefined) {
    patch.avatar_path = params.avatarPath;
  }
  if (
    params.approxLat !== undefined &&
    params.approxLng !== undefined
  ) {
    const snapped = snapToApproximateGrid(params.approxLat, params.approxLng);
    patch.approx_location = `POINT(${snapped.longitude} ${snapped.latitude})`;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", user.id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function uploadProfileAvatar(
  userId: string,
  uri: string,
  mimeType = "image/jpeg"
): Promise<string> {
  const supabase = requireSupabase();
  const ext = mimeType.includes("png") ? "png" : "jpg";
  const path = `${userId}/avatar-${Date.now()}.${ext}`;

  const fileBytes = await readLocalFileAsArrayBuffer(uri, {
    maxBytes: 5 * 1024 * 1024,
    fileLabel: "Profile image",
  });

  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, fileBytes, { contentType: mimeType, upsert: true });
  if (error) throw error;
  return path;
}

export async function requestAccountDeletion() {
  const supabase = requireSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("profiles")
    .update({
      is_deleted: true,
      full_name: "Deleted EcoLoop User",
      neighborhood_label: null,
      expo_push_token: null,
      approx_location: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  if (error) throw error;
  await supabase.auth.signOut();
}

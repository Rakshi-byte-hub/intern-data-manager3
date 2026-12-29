import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://rzfesfsxrepzjecizkhs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_z6U66Uuj0PkzYsM711wfQA_H7q3Tq6y';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function signInStaff(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function signOutStaff() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => data.subscription.unsubscribe();
}

export async function getCurrentStaffProfile() {
  const { data: authData, error: authErr } = await supabase.auth.getUser();
  if (authErr) throw authErr;
  const user = authData.user;
  if (!user) return null;

  const { data, error } = await supabase
    .from('staff')
    .select('id, hotel_id, user_id, full_name, role, active')
    .eq('user_id', user.id)
    .eq('active', true)
    .single();

  if (error) throw error;
  return data;
}

export async function loadHotelSnapshot(hotelId) {
  const [hotelRes, roomTypesRes, roomsRes, guestsRes, bookingsRes] = await Promise.all([
    supabase.from('hotels').select('*').eq('id', hotelId).single(),
    supabase.from('room_types').select('*').eq('hotel_id', hotelId).order('name'),
    supabase.from('rooms').select('*').eq('hotel_id', hotelId).order('number'),
    supabase.from('guests').select('*').eq('hotel_id', hotelId).order('created_at', { ascending: false }),
    supabase.from('bookings').select('*').eq('hotel_id', hotelId).order('check_in', { ascending: false }),
  ]);

  for (const res of [hotelRes, roomTypesRes, roomsRes, guestsRes, bookingsRes]) {
    if (res.error) throw res.error;
  }

  return {
    hotel: hotelRes.data,
    roomTypes: roomTypesRes.data,
    rooms: roomsRes.data,
    guests: guestsRes.data,
    bookings: bookingsRes.data,
  };
}

export async function uploadGuestId(hotelId, bookingId, file) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${hotelId}/${bookingId}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from('guest-ids')
    .upload(path, file, { upsert: false });

  if (uploadErr) throw uploadErr;
  return path;
}

export async function getGuestIdSignedUrl(path, expiresInSeconds = 300) {
  const { data, error } = await supabase.storage
    .from('guest-ids')
    .createSignedUrl(path, expiresInSeconds);

  if (error) throw error;
  return data.signedUrl;
}

/**
 * Calls to the Koolboks CRM (not the shared Kool backend): the driver's
 * attendance. A clock-in here is the same record as one made on the CRM
 * website, so it shows on the CRM's Logistics → Attendance with the selfie.
 *
 * The CRM token comes from the Clock in tab's CRM sign-in (lib/crm-session).
 * A 401 or 419 (the CRM's "invalid or expired token") means it expired (7 days)
 * or was revoked: it's cleared and the tab asks the driver to sign in again.
 */
import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import { CRM_API_BASE_URL } from '@/lib/api-config';
import { clearCrmSession, readCrmSession, writeCrmSession, type CrmSession } from '@/lib/crm-session';

const raw = fetchBaseQuery({
  baseUrl: CRM_API_BASE_URL,
  timeout: 30000,
  prepareHeaders: (headers) => {
    const token = readCrmSession()?.token;
    if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

/** The CRM's answers for a missing, expired or unknown sign-in. */
const signedOut = (status: unknown) => status === 401 || status === 419;

const crmBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const res = await raw(args, api, extra);
  const url = typeof args === 'string' ? args : args.url;
  if (signedOut(res.error?.status) && !url.includes('/team-members/login')) clearCrmSession();
  return res;
};

export type AttendanceTiming = 'early' | 'on_time' | 'late' | 'off_day';

export type AttendanceRecord = {
  id: string;
  date: string;
  checkInTime: string;
  photoUrl: string;
  address?: string | null;
  status: 'present' | 'late' | 'excused' | 'clocked_out';
  clockOutTime?: string | null;
  autoClockedOut?: boolean;
  clockOutAddress?: string | null;
  minutesLate?: number | null;
  minutesEarly?: number | null;
  shiftName?: string | null;
  isClockedOut?: boolean;
  timing?: AttendanceTiming;
  timingMessage?: string | null;
};

export type TodayAttendance = {
  hasCheckedIn: boolean;
  isClockedOut?: boolean;
  date: string;
  checkin: AttendanceRecord | null;
  shift?: { name: string; startTime: string; endTime: string; open: boolean } | null;
};

type Place = { lat?: number | null; lng?: number | null; address?: string | null };

export const crmApi = createApi({
  reducerPath: 'crmApi',
  baseQuery: crmBaseQuery,
  tagTypes: ['Attendance'],
  endpoints: (build) => ({
    /** CRM sign-in: their CRM User ID or email and password. Saves the CRM token. */
    crmLogin: build.mutation<CrmSession, { login: string; password: string }>({
      query: ({ login, password }) => ({
        url: '/team-members/login',
        method: 'POST',
        body: login.includes('@') ? { email: login.trim(), password } : { userId: login.trim(), password },
      }),
      transformResponse: (r: { teamMember?: { _id?: string; id?: string; name?: string; email?: string; token?: string; role?: { roleName?: string } } }) => {
        const m = r.teamMember ?? {};
        return { token: String(m.token ?? ''), memberId: String(m._id ?? m.id ?? ''), name: m.name || m.email || '', role: m.role?.roleName ?? '' };
      },
      async onQueryStarted(_arg, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (data.token) {
            writeCrmSession(data);
            dispatch(crmApi.util.invalidateTags(['Attendance']));
          }
        } catch {
          // The screen shows the error.
        }
      },
    }),
    attendanceToday: build.query<TodayAttendance, void>({
      query: () => '/attendance/today',
      transformResponse: (r: { data: TodayAttendance }) => r.data,
      providesTags: ['Attendance'],
    }),
    myAttendance: build.query<AttendanceRecord[], number | void>({
      query: (days) => ({ url: '/attendance/mine', params: { days: days ?? 30 } }),
      transformResponse: (r: { data: AttendanceRecord[] }) => r.data ?? [],
      providesTags: ['Attendance'],
    }),
    /** The selfie, as multipart `photo`; returns its stored link. */
    uploadAttendancePhoto: build.mutation<string, FormData>({
      query: (body) => ({ url: '/attendance/upload-photo', method: 'POST', body }),
      transformResponse: (r: { data: { url: string } }) => r.data.url,
    }),
    clockIn: build.mutation<AttendanceRecord, Place & { photoUrl: string }>({
      query: (body) => ({ url: '/attendance/check-in', method: 'POST', body }),
      transformResponse: (r: { data: AttendanceRecord }) => r.data,
      invalidatesTags: ['Attendance'],
    }),
    clockOut: build.mutation<AttendanceRecord, Place>({
      query: (body) => ({ url: '/attendance/clock-out', method: 'POST', body }),
      transformResponse: (r: { data: AttendanceRecord }) => r.data,
      invalidatesTags: ['Attendance'],
    }),
  }),
});

export const {
  useCrmLoginMutation,
  useAttendanceTodayQuery,
  useMyAttendanceQuery,
  useUploadAttendancePhotoMutation,
  useClockInMutation,
  useClockOutMutation,
} = crmApi;

/** The CRM's message for a failed call ("Invalid credentials", "You're on the … shift", …). */
export function crmErrorMessage(err: unknown, fallback: string): string {
  const e = err as { status?: number | string; data?: { message?: string } } | undefined;
  if (e?.status === 'FETCH_ERROR' || e?.status === 'TIMEOUT_ERROR') return "Can't reach the CRM. Check your connection and try again.";
  if (signedOut(e?.status)) return 'Your CRM sign-in has expired. Sign in again.';
  return e?.data?.message || fallback;
}

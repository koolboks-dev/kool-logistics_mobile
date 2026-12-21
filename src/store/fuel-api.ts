import { baseApi } from '@/store/base-api';

/**
 * The fuel log: a rider logs each fill-up for the vehicle they drive (their
 * usual one, or one on a delivery now) with a photo of the pump receipt;
 * logistics approves or flags it (the rider is emailed either way).
 */
export type FuelStatus = 'pending' | 'approved' | 'flagged';
export type FuelType = 'petrol' | 'diesel' | 'gas';

export type FuelVehicle = {
  id: string;
  registration: string;
  vehicle_type: string;
  label: string;
  make: string;
  model: string;
  /** The highest odometer reading logged for it (null: none yet). */
  last_odometer_km: number | null;
};

export type FuelFill = {
  id: string;
  vehicle: { id: string; registration: string; label: string };
  filled_at: string;
  fuel_type: FuelType;
  /** Decimals as strings, as the API sends them. */
  litres: string;
  amount: string;
  price_per_litre: string | null;
  odometer_km: number | null;
  station: string;
  receipt_urls: string[];
  note: string;
  status: FuelStatus;
  review_note: string;
  reviewed_at: string | null;
};

export type FuelBody = {
  vehicle_id: string;
  fuel_type: FuelType;
  litres: number;
  amount: number;
  odometer_km?: number | null;
  station?: string;
  receipt_urls: string[];
  note?: string;
};

export const fuelApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    fuelVehicles: build.query<{ items: FuelVehicle[] }, void>({
      query: () => '/logistics/rider/fuel/vehicles/',
      providesTags: ['Fuel'],
    }),
    myFuel: build.query<{ items: FuelFill[]; month: { fills: number; litres: string; amount: string } }, void>({
      query: () => '/logistics/rider/fuel/?page_size=50',
      providesTags: ['Fuel'],
    }),
    logFuel: build.mutation<{ fuel: FuelFill }, FuelBody>({
      query: (body) => ({ url: '/logistics/rider/fuel/', method: 'POST', body }),
      invalidatesTags: ['Fuel'],
    }),
  }),
});

export const { useFuelVehiclesQuery, useMyFuelQuery, useLogFuelMutation } = fuelApi;

export const FUEL_STATUS_LABEL: Record<FuelStatus, string> = { pending: 'Waiting for review', approved: 'Approved', flagged: 'Flagged' };
export const FUEL_TYPE_LABEL: Record<FuelType, string> = { petrol: 'Petrol', diesel: 'Diesel', gas: 'Gas' };

export const naira = (v: string | number) => `₦${Number(v).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

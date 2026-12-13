import { AddressType } from '../services/location.service';

export interface AddressModalData {
  id?: string;
  type: AddressType;
  alias: string;
  addressLine: string;
  latitude?: number;
  longitude?: number;
  useCurrentLocation: boolean;
}

export const ADDRESS_TYPE_LABELS: Record<AddressType, { icon: string; label: string }> = {
  HOME: { icon: 'home', label: 'Casa' },
  WORK: { icon: 'work', label: 'Trabajo' },
  FAVORITE: { icon: 'favorite', label: 'Favorito' },
  OTHER: { icon: 'location_on', label: 'Otro' },
};

export interface DriverDocCard {
  type: string;
  label: string;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

/** An account, as returned by the collective picker (`id` is the numeric legacy id, as in the v1 search) */
export type PickerAccount = {
  id?: number | string;
  legacyId?: number;
  slug?: string;
  name?: string;
  type?: string;
  imageUrl?: string;
  isIncognito?: boolean;
};

/** An option of the collective picker */
export type PickerOption = { value?: PickerAccount | null };

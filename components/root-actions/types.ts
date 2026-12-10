/** An account, as returned by the collective picker (v1 search: `id` is the numeric legacy id) */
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

import { throttle } from 'lodash-es';

import { getFromLocalStorage, removeFromLocalStorage, setLocalStorage } from './local-storage';

export default class FormPersister {
  formId: string | null;

  constructor(formId: string | null = null, throttlePeriod = 1000) {
    this.formId = formId;
    this.saveValues = throttle(this.saveValues, throttlePeriod);
  }

  setFormId(formId: string | number) {
    this.formId = `formState-${formId}`;
  }

  saveValues(values: unknown) {
    if (this.formId) {
      setLocalStorage(this.formId, JSON.stringify(values));
    }
  }

  loadValues() {
    if (this.formId) {
      const itemFromStorage = getFromLocalStorage(this.formId);
      if (itemFromStorage) {
        return JSON.parse(itemFromStorage);
      }
    }
    return null;
  }

  clearValues() {
    if (this.formId) {
      removeFromLocalStorage(this.formId);
    }
  }
}

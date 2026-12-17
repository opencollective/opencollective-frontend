import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { Form, Formik } from 'formik';

import { captureMessage } from '../../server/sentry';

import { FocusFirstFormikError } from '../FocusFirstFormikError';

jest.mock('../../server/sentry', () => ({ captureMessage: jest.fn() }));

const values = {
  taxId: 'tax-id-value',
  email: 'payee@example.com',
  location: { address: '12 Main Street', country: 'US' },
  items: [{ amount: 10 }],
};

const renderForm = (errors: Record<string, unknown>) =>
  render(
    <Formik initialValues={values} validate={() => errors} onSubmit={jest.fn()}>
      <Form>
        <FocusFirstFormikError>
          <button type="submit">Submit</button>
        </FocusFirstFormikError>
      </Form>
    </Formik>,
  );

describe('FocusFirstFormikError', () => {
  beforeEach(() => jest.mocked(captureMessage).mockClear());

  it('reports only the paths of the errors that no field displays', async () => {
    const { getByText } = renderForm({
      taxIdType: 'Required',
      location: { state: 'Required' },
      items: [{ amount: 'Too low' }],
    });
    await act(async () => {
      fireEvent.click(getByText('Submit'));
    });
    await act(async () => {
      fireEvent.click(getByText('Submit'));
    });

    await waitFor(() => expect(captureMessage).toHaveBeenCalled());
    const reports = jest.mocked(captureMessage).mock.calls;
    reports.forEach(([message, options]) => {
      expect(message).toBe('FocusFirstFormikError: No error field found');
      const serialized = JSON.stringify(options);
      expect(serialized).not.toContain('tax-id-value');
      expect(serialized).not.toContain('payee@example.com');
      expect(serialized).not.toContain('12 Main Street');
      expect(serialized).not.toContain('Too low');
    });
    expect(reports[reports.length - 1][1]).toEqual({
      extra: { errorPaths: ['taxIdType', 'location.state', 'items.0.amount'], submitCount: 2 },
    });
  });

  it('does not report a valid form', async () => {
    const { getByText } = renderForm({});
    await act(async () => {
      fireEvent.click(getByText('Submit'));
    });
    expect(captureMessage).not.toHaveBeenCalled();
  });
});

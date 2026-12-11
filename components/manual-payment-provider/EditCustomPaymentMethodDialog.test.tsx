import '@testing-library/jest-dom';

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { ManualPaymentProvider } from '@/lib/graphql/types/v2/graphql';
import { ManualPaymentProviderType } from '@/lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../test/providers';

import { EditCustomPaymentMethodDialog } from './EditCustomPaymentMethodDialog';

// Mock RichTextEditor
jest.mock('../RichTextEditor', () => ({
  __esModule: true,
  default: ({
    defaultValue,
    onChange,
    placeholder,
    'data-cy': dataCy,
  }: {
    defaultValue: string;
    onChange: (e: { target: { value: string } }) => void;
    placeholder?: string;
    'data-cy'?: string;
  }) => (
    <textarea
      data-testid="rich-text-editor-mock"
      data-cy={dataCy}
      defaultValue={defaultValue}
      placeholder={placeholder}
      onChange={e => onChange({ target: { value: e.target.value } })}
    />
  ),
}));

const mockProvider: ManualPaymentProvider = {
  publicId: '1234567890',
  id: 'provider-1',
  type: ManualPaymentProviderType.OTHER,
  name: 'Test Provider',
  instructions: '<p>Test instructions</p>',
  icon: 'Wallet',
  createdAt: new Date(),
  isArchived: false,
  updatedAt: new Date(),
};

const getReferencePreview = () => document.querySelector('[data-cy="payment-reference-template-preview"]');

describe('EditCustomPaymentMethodDialog', () => {
  describe('Rendering - Add Mode', () => {
    it('renders dialog with "Add" title when provider is null', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Add Custom Payment Method')).toBeInTheDocument();
    });

    it('renders empty form fields when adding new provider', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      expect(nameInput).toHaveValue('');
    });

    it('renders Save button as disabled initially for new provider', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const saveButton = screen.getByRole('button', { name: /save/i });
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Rendering - Edit Mode', () => {
    it('renders dialog with "Edit" title when provider is provided', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      expect(screen.getByText('Edit Custom Payment Method')).toBeInTheDocument();
    });

    it('populates form with provider data', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      expect(nameInput).toHaveValue('Test Provider');

      const editor = screen.getByTestId('rich-text-editor-mock');
      expect(editor).toHaveValue('<p>Test instructions</p>');
    });
  });

  describe('Form Interactions', () => {
    it('updates name field on input', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.type(nameInput, 'Venmo');

      expect(nameInput).toHaveValue('Venmo');
    });

    it('updates instructions field on input', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const editor = screen.getByTestId('rich-text-editor-mock');
      await user.type(editor, 'Send payment to...');

      expect(editor).toHaveValue('Send payment to...');
    });

    it('enables Save button when form is dirty and valid', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.type(nameInput, 'Venmo');

      const editor = screen.getByTestId('rich-text-editor-mock');
      await user.type(editor, 'Instructions');

      const saveButton = screen.getByRole('button', { name: /save/i });
      expect(saveButton).not.toBeDisabled();
    });
  });

  describe('Validation', () => {
    it('shows error when name is empty on blur', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.click(nameInput);
      await user.tab(); // blur

      await waitFor(() => {
        expect(screen.getByText(/Name is required/i)).toBeInTheDocument();
      });
    });

    it('keeps Save button disabled when name is empty but instructions are filled', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const editor = screen.getByTestId('rich-text-editor-mock');
      await user.type(editor, 'Instructions');

      const saveButton = screen.getByRole('button', { name: /save/i });
      expect(saveButton).toBeDisabled();
    });

    it('keeps Save button disabled when instructions are empty but name is filled', async () => {
      const user = userEvent.setup();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.type(nameInput, 'Venmo');

      // Don't fill instructions

      const saveButton = screen.getByRole('button', { name: /save/i });
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Form Submission', () => {
    it('calls onSave with form values when submitting new provider', async () => {
      const user = userEvent.setup();
      const onSave = jest.fn().mockResolvedValue(undefined);

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog provider={null} onSave={onSave} onClose={jest.fn()} defaultCurrency="USD" />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.type(nameInput, 'Venmo');

      const editor = screen.getByTestId('rich-text-editor-mock');
      await user.type(editor, 'Send to @username');

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Venmo',
            instructions: 'Send to @username',
            icon: '',
          }),
          undefined,
        );
      });
    });

    it('calls onSave with provider when editing existing provider', async () => {
      const user = userEvent.setup();
      const onSave = jest.fn().mockResolvedValue(undefined);

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={onSave}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Provider');

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Updated Provider',
          }),
          mockProvider,
        );
      });
    });

    it('shows loading state while submitting', async () => {
      const user = userEvent.setup();
      const onSave = jest.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog provider={null} onSave={onSave} onClose={jest.fn()} defaultCurrency="USD" />,
        ),
      );

      const nameInput = screen.getByLabelText(/Payment Processor Name/i);
      await user.type(nameInput, 'Venmo');

      const editor = screen.getByTestId('rich-text-editor-mock');
      await user.type(editor, 'Instructions');

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      // Button should be disabled during submission
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Dialog Close', () => {
    it('calls onClose when Cancel button is clicked', async () => {
      const user = userEvent.setup();
      const onClose = jest.fn();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog provider={null} onSave={jest.fn()} onClose={onClose} defaultCurrency="USD" />,
        ),
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(onClose).toHaveBeenCalled();
    });

    it('calls onClose when dialog is closed via overlay', async () => {
      const user = userEvent.setup();
      const onClose = jest.fn();

      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog provider={null} onSave={jest.fn()} onClose={onClose} defaultCurrency="USD" />,
        ),
      );

      // Press Escape to close dialog
      await user.keyboard('{Escape}');

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Icon Selection', () => {
    it('renders icon selector component', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      // Check for icon label and the select button using data-cy
      expect(screen.getByText('Icon')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /select icon/i })).toBeInTheDocument();
    });

    it('displays current icon when provider has one', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      // The icon name should be displayed (startCase format)
      expect(screen.getByText('Wallet')).toBeInTheDocument();
    });
  });

  describe('Payment reference template', () => {
    it('defaults to {contributionId} and previews the resolved reference', async () => {
      const user = userEvent.setup();
      const onSave = jest.fn().mockResolvedValue(undefined);
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog provider={null} onSave={onSave} onClose={jest.fn()} defaultCurrency="USD" />,
        ),
      );

      const referenceInput = screen.getByLabelText(/^Payment reference$/i);
      expect(referenceInput).toHaveValue('{contributionId}');
      expect(getReferencePreview()).toHaveTextContent('76400');

      await user.clear(referenceInput);
      await user.type(referenceInput, '{{collective} donation {{contributionId}');
      expect(getReferencePreview()).toHaveTextContent('acme donation 76400');

      await user.type(screen.getByLabelText(/Payment Processor Name/i), 'Venmo');
      await user.type(screen.getByTestId('rich-text-editor-mock'), 'Send to @username');
      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith(
          expect.objectContaining({ referenceTemplate: '{collective} donation {contributionId}' }),
          undefined,
        );
      });
    });

    it('populates the template from the provider', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={{ ...mockProvider, referenceTemplate: 'OC-{contributionId}' }}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      expect(screen.getByLabelText(/^Payment reference$/i)).toHaveValue('OC-{contributionId}');
      expect(getReferencePreview()).toHaveTextContent('OC-76400');
    });

    it('warns about characters outside the SEPA character set without blocking save', async () => {
      const user = userEvent.setup();
      const getWarning = () => document.querySelector('[data-cy="payment-reference-template-charset-warning"]');
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      expect(getWarning()).toBeNull();
      const referenceInput = screen.getByLabelText(/^Payment reference$/i);
      await user.clear(referenceInput);
      await user.type(referenceInput, 'Don #{{contributionId} & co');

      expect(getWarning()).toHaveTextContent('# &');
      expect(screen.getByRole('button', { name: /save/i })).toBeEnabled();
    });

    it('does not warn about currency symbols, including those produced by {amount}', async () => {
      const user = userEvent.setup();
      const getWarning = () => document.querySelector('[data-cy="payment-reference-template-charset-warning"]');
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="EUR"
          />,
        ),
      );

      const referenceInput = screen.getByLabelText(/^Payment reference$/i);
      await user.clear(referenceInput);
      await user.type(referenceInput, '{{amount} € £ $ {{contributionId}');

      expect(document.querySelector('[data-cy="payment-reference-template-preview"]')).toHaveTextContent('€');
      expect(getWarning()).toBeNull();
    });

    it('requires a template', async () => {
      const user = userEvent.setup();
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={mockProvider}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      const referenceInput = screen.getByLabelText(/^Payment reference$/i);
      await user.clear(referenceInput);
      await user.tab();

      expect(await screen.findByText('Payment reference template is required')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    });
  });

  describe('Template Variables Help', () => {
    it('renders variables help section', () => {
      render(
        withRequiredProviders(
          <EditCustomPaymentMethodDialog
            provider={null}
            onSave={jest.fn()}
            onClose={jest.fn()}
            defaultCurrency="USD"
          />,
        ),
      );

      // The variables list is expanded by default
      expect(screen.getByRole('button', { name: /Available template variables/i })).toHaveAttribute(
        'aria-expanded',
        'true',
      );

      // Check that common variables are mentioned (inside expanded collapsible)
      expect(screen.getAllByText(/{amount}/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/{collective}/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/{reference}/).length).toBeGreaterThan(0);
    });
  });
});

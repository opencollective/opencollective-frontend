/**
 * Load data-URL images so the QR SVG can be rasterized and decoded with jsQR.
 * @jest-environment-options {"resources": "usable"}
 */
import '@testing-library/jest-dom';

import React from 'react';
import { render, screen } from '@testing-library/react';
import jsQR from 'jsqr';
import { createIntl, createIntlCache } from 'react-intl';

import { Currency } from '@/lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../test/providers';

import {
  CustomPaymentMethodInstructions,
  resolvePaymentReferenceFromTemplate,
} from './CustomPaymentMethodInstructions';

/** Rasterizes the rendered QR SVG and decodes its payload with jsQR (validates pixels match the encoded string). */
async function decodeQrPayloadFromSvg(svg: SVGSVGElement): Promise<string> {
  let serialized = new XMLSerializer().serializeToString(svg);
  if (!serialized.includes('xmlns=')) {
    serialized = serialized.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const scale = 4;
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable'));
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' });
      if (!result?.data) {
        reject(new Error('jsQR could not read QR from rendered SVG'));
        return;
      }
      resolve(result.data);
    };
    img.onerror = () => reject(new Error('Failed to load QR SVG as image'));
    img.src = dataUrl;
  });
}

describe('CustomPaymentMethodInstructions', () => {
  const defaultValues = {
    amount: { valueInCents: 10000, currency: Currency.USD },
    collectiveSlug: 'test-collective',
    OrderId: 789,
    accountDetails: { accountNumber: 'AC123456' },
  };

  describe('Rendering', () => {
    it('renders nothing for empty string', () => {
      const { container } = render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions="" values={defaultValues} />),
      );
      expect(container.firstChild).toBeNull();
    });

    it('renders nothing for null/undefined instructions', () => {
      const { container: container1 } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions instructions={null as unknown as string} values={defaultValues} />,
        ),
      );
      expect(container1.firstChild).toBeNull();

      const { container: container2 } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions instructions={undefined as unknown as string} values={defaultValues} />,
        ),
      );
      expect(container2.firstChild).toBeNull();
    });

    it('renders simple text without variables', () => {
      const instructions = 'Please send the payment to our account.';
      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      expect(screen.getByText('Please send the payment to our account.')).toBeInTheDocument();
    });

    it('renders text with all variables replaced', () => {
      const instructions = 'Send {amount} for {collective}. Reference: {reference}. Order ID: {OrderId}.';
      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      expect(screen.getByText(/Send \$100\.00 for test-collective/)).toBeInTheDocument();
      expect(screen.getByText(/Reference: 789/)).toBeInTheDocument();
      expect(screen.getByText(/Order ID: 789/)).toBeInTheDocument();
    });

    it('renders HTML content with variables', () => {
      const instructions = '<p>Send <strong>{amount}</strong> for <em>{collective}</em></p>';
      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      const strongElement = screen.getByText('$100.00');
      expect(strongElement.tagName).toBe('STRONG');

      const emElement = screen.getByText('test-collective');
      expect(emElement.tagName).toBe('EM');
    });

    it('ignores unknown variables and keeps them as-is', () => {
      const instructions = 'Known: {collective}, Unknown: {unknownVar}, Another: {anotherUnknown}';
      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      expect(screen.getByText(/Known: test-collective/)).toBeInTheDocument();
      expect(screen.getByText(/Unknown: \{unknownVar\}/)).toBeInTheDocument();
      expect(screen.getByText(/Another: \{anotherUnknown\}/)).toBeInTheDocument();
    });

    it('handles unknown variables gracefully', () => {
      const instructions = 'Collective: {collective}, Missing: {missingVar}, Amount: {amount}';

      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      expect(screen.getByText(/Collective: test-collective/)).toBeInTheDocument();
      expect(screen.getByText(/Missing: \{missingVar\}/)).toBeInTheDocument();
      expect(screen.getByText(/Amount: \$100\.00/)).toBeInTheDocument();
    });

    it('does not crash on broken template with unclosed braces', () => {
      const instructions = 'Text with {unclosed brace and {collective}';
      expect(() => {
        render(
          withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
        );
      }).not.toThrow();
    });

    it('does not crash on nested braces', () => {
      const instructions = 'Text with {{nested}} and {collective}';
      expect(() => {
        render(
          withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
        );
      }).not.toThrow();

      // Should still replace the valid variable
      expect(screen.getByText(/test-collective/)).toBeInTheDocument();
    });

    it('does not crash on empty braces', () => {
      const instructions = 'Text with {} and {collective}';
      expect(() => {
        render(
          withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
        );
      }).not.toThrow();

      // Should still replace the valid variable
      expect(screen.getByText(/test-collective/)).toBeInTheDocument();
    });

    it('formats currency amounts correctly', () => {
      const instructions = 'Amount: {amount}, Reference: {reference}';
      const valuesWithLargeAmount = {
        ...defaultValues,
        amount: { valueInCents: 123456, currency: Currency.USD },
      };

      render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions instructions={instructions} values={valuesWithLargeAmount} />,
        ),
      );

      expect(screen.getByText(/Amount: \$1,234\.56/)).toBeInTheDocument();
      expect(screen.getByText(/Reference: 789/)).toBeInTheDocument();
    });

    it('resolves {reference} from referenceTemplate', () => {
      const instructions = 'Reference: {reference}';
      render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions={instructions}
            referenceTemplate="OC-{contributionId}"
            values={defaultValues}
          />,
        ),
      );
      expect(screen.getByText(/Reference: OC-789/)).toBeInTheDocument();
    });

    it('uses the payment reference stored on the contribution over the template', () => {
      render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions="Reference: {reference}"
            referenceTemplate="OC-{contributionId}"
            paymentReference="STORED-REF"
            values={defaultValues}
          />,
        ),
      );
      expect(screen.getByText(/Reference: STORED-REF/)).toBeInTheDocument();
    });

    it('escapes the resolved reference in the instructions HTML', () => {
      const { container } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions="<p>Reference: {reference}</p>"
            referenceTemplate="<b>A&B</b> {contributionId}"
            values={defaultValues}
          />,
        ),
      );
      expect(container.querySelector('b')).toBeNull();
      expect(screen.getByText('Reference: <b>A&B</b> 789')).toBeInTheDocument();
    });

    it('uses the collective name in the instructions and its slug in the payment reference', () => {
      render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions="<p>Pay {collective}</p><p>Reference: {reference}</p>"
            referenceTemplate="{collective}-{contributionId}"
            values={{ ...defaultValues, collectiveName: 'Test Collective' }}
          />,
        ),
      );
      expect(screen.getByText('Pay Test Collective')).toBeInTheDocument();
      expect(screen.getByText('Reference: test-collective-789')).toBeInTheDocument();
    });

    it('escapes the collective name in the instructions HTML', () => {
      const { container } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions="<p>Pay {collective}</p>"
            values={{ ...defaultValues, collectiveName: '<i>Bits & Bytes</i>' }}
          />,
        ),
      );
      expect(container.querySelector('i')).toBeNull();
      expect(screen.getByText('Pay <i>Bits & Bytes</i>')).toBeInTheDocument();
    });

    it('handles list formatting with variables', () => {
      const instructions = '<ul><li>Send {amount}</li><li>For {collective}</li></ul>';
      render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      const list = screen.getByRole('list');
      expect(list).toBeInTheDocument();
      expect(list).toHaveClass('list-disc');

      const listItems = screen.getAllByRole('listitem');
      expect(listItems).toHaveLength(2);
      expect(listItems[0]).toHaveTextContent('Send $100.00');
      expect(listItems[1]).toHaveTextContent('For test-collective');
    });

    it('handles multiple occurrences of the same variable', () => {
      const instructions = '{collective} is the collective. Donate to {collective}.';
      const { container } = render(
        withRequiredProviders(<CustomPaymentMethodInstructions instructions={instructions} values={defaultValues} />),
      );

      // Verify the text content contains the replaced value multiple times
      const textContent = container.textContent || '';
      const matches = textContent.match(/test-collective/g);
      expect(matches).not.toBeNull();
      expect(matches?.length).toBe(2);

      // Verify the full text is rendered correctly
      expect(screen.getByText(/test-collective is the collective/)).toBeInTheDocument();
      expect(screen.getByText(/Donate to test-collective/)).toBeInTheDocument();
    });

    it('renders EPC QR section with title, Wikipedia link, and QR for EUR + IBAN', async () => {
      const eurValues = {
        amount: { valueInCents: 2420, currency: Currency.EUR },
        collectiveSlug: 'test-collective',
        OrderId: 51431,
        accountDetails: {
          accountHolderName: 'A Valid Collective',
          details: {
            IBAN: 'BE69967102423878',
            BIC: 'TRWIBEB1XXX',
          },
        },
      };
      const { container } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions instructions="Please pay {amount}." values={eurValues} />,
        ),
      );
      expect(screen.getByText(/Scan to pay/)).toBeInTheDocument();
      expect(
        screen.getByText(
          /This QR code carries the data for a SEPA credit transfer\. Many banking apps in Europe let you scan it to fill in the payee, amount, and reference\./,
        ),
      ).toBeInTheDocument();
      const link = screen.getByRole('link', { name: /Learn more about EPC QR/i });
      expect(link).toHaveAttribute('href', 'https://wikipedia.org/wiki/EPC_QR_code');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      const qrSvg = container.querySelector('[data-cy="qr-code"]');
      expect(qrSvg).toBeInTheDocument();
      expect(qrSvg?.tagName.toLowerCase()).toBe('svg');
      const decoded = await decodeQrPayloadFromSvg(qrSvg as SVGSVGElement);
      // EPC QR payload for the values above (service tag BCD, SEPA credit transfer, EUR 24.20, ref 51431).
      const expectedEpcQrPayload = [
        'BCD',
        '002',
        '1',
        'SCT',
        'TRWIBEB1XXX',
        'A Valid Collective',
        'BE69967102423878',
        'EUR24.20',
        '',
        '',
        '51431',
        '',
      ].join('\n');
      expect(decoded).toBe(expectedEpcQrPayload);
    });

    it('uses resolved reference from referenceTemplate in EPC QR payload', async () => {
      const eurValues = {
        amount: { valueInCents: 2420, currency: Currency.EUR },
        collectiveSlug: 'test-collective',
        OrderId: 51431,
        accountDetails: {
          accountHolderName: 'A Valid Collective',
          details: {
            IBAN: 'BE69967102423878',
            BIC: 'TRWIBEB1XXX',
          },
        },
      };
      const { container } = render(
        withRequiredProviders(
          <CustomPaymentMethodInstructions
            instructions="Please pay {amount}."
            referenceTemplate="REF-{contributionId}"
            values={eurValues}
          />,
        ),
      );
      const qrSvg = container.querySelector('[data-cy="qr-code"]');
      expect(qrSvg).toBeInTheDocument();
      const decoded = await decodeQrPayloadFromSvg(qrSvg as SVGSVGElement);
      const lines = decoded.split('\n');
      // Remittance field is the 11th line (index 10) in the EPC payload.
      expect(lines[10]).toBe('REF-51431');
    });

    describe('when the resolved reference exceeds the EPC limit', () => {
      const eurValues = {
        amount: { valueInCents: 2420, currency: Currency.EUR },
        collectiveSlug: 'a-collective-with-a-rather-long-slug',
        OrderId: 51431,
        accountDetails: {
          accountHolderName: 'A Valid Collective',
          details: { IBAN: 'BE69967102423878', BIC: 'TRWIBEB1XXX' },
        },
      };
      // A 128-character template (under the 140 limit) that resolves to more than 140 characters
      const referenceTemplate = `${'x'.repeat(116)}{collective}`;
      const expectedReference = `${'x'.repeat(116)}a-collective-with-a-rather-long-slug`;

      it('omits the QR code, explains why and keeps the full reference in the instructions', () => {
        expect(referenceTemplate).toHaveLength(128);
        const { container } = render(
          withRequiredProviders(
            <CustomPaymentMethodInstructions
              instructions="Reference: {reference}"
              referenceTemplate={referenceTemplate}
              values={eurValues}
            />,
          ),
        );
        expect(container.querySelector('[data-cy="qr-code"]')).toBeNull();
        expect(screen.queryByText(/Scan to pay/)).toBeNull();
        expect(container.querySelector('[data-cy="qr-code-reference-too-long"]')).toHaveTextContent(
          'longer than the 140 characters',
        );
        expect(screen.getByText(`Reference: ${expectedReference}`)).toBeInTheDocument();
      });

      it('does the same for a long reference stored on the contribution', () => {
        const storedReference = 'R'.repeat(141);
        const { container } = render(
          withRequiredProviders(
            <CustomPaymentMethodInstructions
              instructions="Reference: {reference}"
              paymentReference={storedReference}
              values={eurValues}
            />,
          ),
        );
        expect(container.querySelector('[data-cy="qr-code"]')).toBeNull();
        expect(container.querySelector('[data-cy="qr-code-reference-too-long"]')).toBeInTheDocument();
        expect(screen.getByText(`Reference: ${storedReference}`)).toBeInTheDocument();
      });

      it('still renders the QR code for a reference of exactly 140 characters', () => {
        const { container } = render(
          withRequiredProviders(
            <CustomPaymentMethodInstructions
              instructions="Reference: {reference}"
              paymentReference={'R'.repeat(140)}
              values={eurValues}
            />,
          ),
        );
        expect(container.querySelector('[data-cy="qr-code"]')).toBeInTheDocument();
        expect(container.querySelector('[data-cy="qr-code-reference-too-long"]')).toBeNull();
      });
    });
  });
});

describe('resolvePaymentReferenceFromTemplate', () => {
  const intl = createIntl({ locale: 'en', messages: {} }, createIntlCache());
  const values = {
    amount: { valueInCents: 10000, currency: Currency.USD },
    collectiveSlug: 'slug',
    OrderId: 42,
  };

  it('defaults to {contributionId}', () => {
    expect(resolvePaymentReferenceFromTemplate(undefined, values, intl)).toBe('42');
  });

  it('leaves unknown placeholders in place', () => {
    expect(resolvePaymentReferenceFromTemplate('{unknown}', values, intl)).toBe('{unknown}');
  });

  it('does not resolve {account} or {reference} in the reference', () => {
    const withAccount = { ...values, accountDetails: { accountHolderName: 'Holder', details: { IBAN: 'BE69' } } };
    expect(resolvePaymentReferenceFromTemplate('{reference} {account} {contributionId}', withAccount, intl)).toBe(
      '{reference} {account} 42',
    );
  });

  it('resolves {collective} and {OrderId}', () => {
    expect(resolvePaymentReferenceFromTemplate('{collective} donation {OrderId}', values, intl)).toBe(
      'slug donation 42',
    );
  });

  it('uses the collective slug, not its name', () => {
    expect(
      resolvePaymentReferenceFromTemplate('{collective}', { ...values, collectiveName: 'My Collective' }, intl),
    ).toBe('slug');
  });
});

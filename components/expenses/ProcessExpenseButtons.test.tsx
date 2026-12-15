import React from 'react';
import { render, screen } from '@testing-library/react';

import { ExpenseStatus } from '../../lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../test/providers';

import ProcessExpenseButtons from './ProcessExpenseButtons';

jest.mock('../../lib/hooks/useLoggedInUser', () => ({
  __esModule: true,
  default: () => ({ LoggedInUser: { CollectiveId: 1 } }),
}));

type Props = React.ComponentProps<typeof ProcessExpenseButtons>;

const renderButtons = (props: { expense?: Partial<Props['expense']>; permissions: Props['permissions'] }) =>
  render(
    withRequiredProviders(
      <ProcessExpenseButtons
        expense={
          {
            id: 'expense-1',
            legacyId: 1,
            status: ExpenseStatus.PENDING,
            createdByAccount: { legacyId: 2 },
            ...props.expense,
          } as Partial<Props['expense']> as Props['expense']
        }
        collective={{ slug: 'collective' } as Props['collective']}
        host={{ slug: 'host' } as Props['host']}
        permissions={props.permissions}
      />,
    ),
  );

describe('ProcessExpenseButtons', () => {
  describe('approve button', () => {
    it('is displayed when the approve permission is allowed', () => {
      renderButtons({ permissions: { approve: { allowed: true } } });
      expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    });

    it('is not displayed, and does not crash, when the approve permission is missing', () => {
      renderButtons({ permissions: { canReject: true } });
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    });
  });

  describe('spam button', () => {
    it('is enabled when the submitter is known', () => {
      renderButtons({ permissions: { approve: { allowed: true }, canMarkAsSpam: true } });
      expect(screen.getByRole('button', { name: 'Mark as Spam' })).toBeEnabled();
    });

    it('is disabled, and does not crash, when the submitter is missing', () => {
      renderButtons({
        expense: { createdByAccount: null },
        permissions: { approve: { allowed: true }, canMarkAsSpam: true },
      });
      expect(screen.getByRole('button', { name: 'Mark as Spam' })).toBeDisabled();
    });
  });
});

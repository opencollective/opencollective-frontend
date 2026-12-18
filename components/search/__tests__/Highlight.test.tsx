import React from 'react';
import { render } from '@testing-library/react';

import { withRequiredProviders } from '../../../test/providers';

import { Highlight } from '../Highlight';
import { AccountResult } from '../result/AccountResult';

const markupName = '<mark style="color:red" class="name" id="name">Hello</mark> & co';

describe('Highlight', () => {
  it('renders the matched text of a highlight in a plain `<mark>`', () => {
    const { container } = render(
      <Highlight content={'Open <mark class="fixed" style="color:red" id="x">Source</mark>'} className="name" />,
    );
    const mark = container.querySelector('mark');
    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe('Source');
    expect(mark?.attributes).toHaveLength(0);
    expect(container.textContent).toBe('Open Source');
  });

  it('renders the fallback as plain text', () => {
    const { container } = render(<Highlight content={null} fallback={markupName} className="name" />);
    expect(container.querySelector('mark')).toBeNull();
    expect(container.querySelector('span.name')?.textContent).toBe(markupName);
  });
});

describe('AccountResult', () => {
  const account = {
    id: '1',
    slug: 'hello',
    name: markupName,
    type: 'COLLECTIVE',
    imageUrl: null,
  } as React.ComponentProps<typeof AccountResult>['account'];

  it('renders the name as text when there is no highlight', () => {
    const { container, getByText } = render(withRequiredProviders(<AccountResult account={account} />));
    expect(container.querySelector('mark')).toBeNull();
    expect(getByText(markupName)).toBeTruthy();
  });

  it('renders the highlights of the name and slug', () => {
    const highlights = { score: 1, fields: { name: ['<mark>Hello</mark> & co'], slug: ['<mark>hello</mark>'] } };
    const { container } = render(withRequiredProviders(<AccountResult account={account} highlights={highlights} />));
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    marks.forEach(mark => expect(mark.attributes).toHaveLength(0));
  });
});

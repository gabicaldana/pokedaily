// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SkinContext } from '@/theme/skins';
import { GiftCodeSection } from './GiftCodeSection';

vi.mock('./queries', () => ({
  giftErrorText: () => 'erro',
  useIsModerator: () => ({ data: false }),
  useEnrollModerator: () => ({
    reset: () => {},
    mutate: () => {},
    isPending: false,
    isError: false,
    isSuccess: false,
  }),
}));

// The offer talks to the server: here it only shows which code it was opened with.
vi.mock('./GiftOffer', () => ({
  GiftOffer: ({ code }: { code: string }) => <p>Oferta {code}</p>,
}));

function setup() {
  render(
    <SkinContext.Provider value={{ skin: 'pixel', setSkin: () => {} }}>
      <GiftCodeSection />
    </SkinContext.Provider>,
  );
  const input = screen.getByLabelText('Código');
  const submit = (text: string) => {
    fireEvent.change(input, { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver presente' }));
  };
  return { submit };
}

afterEach(cleanup);

describe('GiftCodeSection', () => {
  it('opens the offer for a valid code', () => {
    const { submit } = setup();
    submit('pres ab23 cd45');
    expect(screen.getByText('Oferta PRES-AB23-CD45')).toBeTruthy();
  });

  it('closes the gift shown before when the next code is invalid', () => {
    const { submit } = setup();
    submit('PRES-AB23-CD45');
    submit('xyz');
    expect(screen.getByText(/Código inválido/)).toBeTruthy();
    expect(screen.queryByText(/Oferta/)).toBeNull();
  });
});

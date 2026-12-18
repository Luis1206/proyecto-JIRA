import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BlockReasonModal } from './BlockReasonModal';

describe('BlockReasonModal', () => {
  it('disables confirm button when reason is empty and populates preset on click', () => {
    const onReasonChange = vi.fn();
    render(
      <BlockReasonModal
        areaCode="FTS"
        ticketNumber="TKT-2042"
        subject="Fallo AVL patio Sur"
        reason=""
        isPending={false}
        onReasonChange={onReasonChange}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'Confirmar bloqueo' })).toBeDisabled();
    fireEvent.click(screen.getByText(/\+ Esperando insumo del cliente/));
    expect(onReasonChange).toHaveBeenCalledWith('Esperando insumo del cliente / operador');
  });

  it('enables confirm button when reason is provided', () => {
    const onConfirm = vi.fn();
    render(
      <BlockReasonModal
        areaCode="FTS"
        ticketNumber="TKT-2042"
        subject="Fallo AVL patio Sur"
        reason="Pendiente ventana de pruebas"
        isPending={false}
        onReasonChange={vi.fn()}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />
    );

    const btn = screen.getByRole('button', { name: 'Confirmar bloqueo' });
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

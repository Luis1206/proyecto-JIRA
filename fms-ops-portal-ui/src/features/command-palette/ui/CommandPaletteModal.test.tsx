import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CommandPaletteModal } from './CommandPaletteModal';

describe('CommandPaletteModal', () => {
  it('renders items and triggers onSelect when clicked', () => {
    const onSelect = vi.fn();
    render(
      <CommandPaletteModal
        open={true}
        query=""
        items={[
          { label: 'Ir a área FTS', category: 'Área', to: '/areas/FTS' },
          { label: 'Abrir Mi espacio', category: 'Vista', to: '/my-workspace' },
        ]}
        onQueryChange={vi.fn()}
        onSelect={onSelect}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Ir a área FTS'));
    expect(onSelect).toHaveBeenCalledWith('/areas/FTS');
  });

  it('shows empty state when no results match', () => {
    render(
      <CommandPaletteModal
        open={true}
        query="inexistente"
        items={[]}
        onQueryChange={vi.fn()}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/Sin resultados para "inexistente"/)).toBeInTheDocument();
  });
});

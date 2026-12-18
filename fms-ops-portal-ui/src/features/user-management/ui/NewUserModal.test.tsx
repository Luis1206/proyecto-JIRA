import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NewUserModal } from './NewUserModal';

const AREAS = [
  { code: 'FTS', name: 'FTS', active: true },
  { code: 'PSDS', name: 'PSDS', active: true },
];

describe('NewUserModal', () => {
  it('hides ADMIN role option and disables area chips when actor is LEADER', () => {
    render(
      <NewUserModal
        open={true}
        isLeader={true}
        leaderAreaCode="FTS"
        areas={AREAS}
        username=""
        displayName=""
        role="MEMBER"
        selectedAreaCodes={['FTS']}
        password="Fms-Ab12-Cd34"
        error={null}
        isPending={false}
        onUsernameChange={vi.fn()}
        onDisplayNameChange={vi.fn()}
        onRoleChange={vi.fn()}
        onToggleArea={vi.fn()}
        onToggleAllAreas={vi.fn()}
        onPasswordChange={vi.fn()}
        onRegeneratePassword={vi.fn()}
        onCopyPassword={vi.fn()}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByRole('option', { name: 'ADMIN' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PSDS/ })).toBeDisabled();
  });

  it('allows ADMIN to toggle multiple areas and select all', () => {
    const onToggleArea = vi.fn();
    const onToggleAllAreas = vi.fn();
    render(
      <NewUserModal
        open={true}
        isLeader={false}
        areas={AREAS}
        username="ana"
        displayName="Ana Torres"
        role="MEMBER"
        selectedAreaCodes={['FTS']}
        password="Fms-Ab12-Cd34"
        error={null}
        isPending={false}
        onUsernameChange={vi.fn()}
        onDisplayNameChange={vi.fn()}
        onRoleChange={vi.fn()}
        onToggleArea={onToggleArea}
        onToggleAllAreas={onToggleAllAreas}
        onPasswordChange={vi.fn()}
        onRegeneratePassword={vi.fn()}
        onCopyPassword={vi.fn()}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('option', { name: 'ADMIN' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'PSDS' }));
    expect(onToggleArea).toHaveBeenCalledWith('PSDS');
    fireEvent.click(screen.getByText('Seleccionar todas'));
    expect(onToggleAllAreas).toHaveBeenCalledTimes(1);
  });
});

import '@testing-library/jest-dom/vitest';
import '../shared/i18n/config';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

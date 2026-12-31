import { test } from '@playwright/test'
import { assertAccessibility } from './shared';

test('station setup should be accessible', ({ page }) => assertAccessibility(page, '/station'));

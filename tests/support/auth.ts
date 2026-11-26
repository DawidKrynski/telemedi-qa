import { expect, Page } from '@playwright/test';

export function credentials() {
  const login = process.env.TELEMEDI_LOGIN;
  const password = process.env.TELEMEDI_PASSWORD;
  return login && password ? { login, password } : null;
}

export function ownCredentials() {
  const login = process.env.TELEMEDI_OWN_LOGIN;
  const password = process.env.TELEMEDI_OWN_PASSWORD;
  return login && password ? { login, password } : null;
}

export async function acceptCookies(page: Page) {
  const consent = page.getByRole('button', { name: 'Akceptuję' });
  if (await consent.isVisible().catch(() => false)) await consent.click();
}

export async function login(page: Page, login: string, password: string) {
  await page.goto('/pl/login');
  await acceptCookies(page);
  await page.locator('#username').fill(login);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Zaloguj się', exact: true }).click();
}

export async function expectLoginRejected(page: Page) {
  await expect(page.getByText('Nieprawidłowe dane logowania', { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
}

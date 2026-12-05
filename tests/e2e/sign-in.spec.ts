import { expect, test } from "@playwright/test";

test("development demo user signs in and sees project overview", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("form", { name: "Sign in" }).getByLabel("Email").fill(process.env.DEMO_EMAIL ?? "demo@wilz.local");
  await page.getByRole("form", { name: "Sign in" }).getByLabel("Password").fill(process.env.DEMO_PASSWORD ?? "ChangeMe123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Project overview" })).toBeVisible();
  await expect(page.getByText("Demo prices are examples only")).toBeVisible();
});

import { expect, test } from "@playwright/test";

test("a project lights its tools, and a tool lights its projects", async ({ page }) => {
  await page.goto("/skills");
  const arsenal = page.getByRole("main");
  const chat = arsenal.getByRole("button", { name: "Example chat assistant" });
  const labelling = arsenal.getByRole("button", { name: "Example image labelling" });
  const tool = (name: string) => arsenal.getByRole("button", { name, exact: true });
  await expect(chat).toHaveAttribute("aria-pressed", "true");
  await expect(tool("PyTorch")).toHaveAttribute("aria-pressed", "true");

  await labelling.click();
  await expect(tool("Scikit-learn")).toHaveAttribute("aria-pressed", "true");
  await expect(tool("PyTorch")).toHaveAttribute("aria-pressed", "false");

  await tool("Python").click();
  await expect(chat).toHaveAttribute("aria-pressed", "true");
  await expect(labelling).toHaveAttribute("aria-pressed", "true");
  // No published project uses it, so there is nothing to press.
  await expect(tool("Git")).toHaveCount(0);

  await arsenal.getByRole("link", { name: "Projects with Python" }).click();
  await expect(page).toHaveURL("/projects?skill=python");
});

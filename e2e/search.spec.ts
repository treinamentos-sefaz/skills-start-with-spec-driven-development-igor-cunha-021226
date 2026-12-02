import { type Page, expect, test } from "@playwright/test";

const location = {
  id: 1,
  name: "São Paulo",
  latitude: -23.55,
  longitude: -46.63,
  country: "Brasil",
  country_code: "BR",
  admin1: "São Paulo",
};

const dailyForecast = {
  time: [
    "2026-01-05",
    "2026-01-06",
    "2026-01-07",
    "2026-01-08",
    "2026-01-09",
    "2026-01-10",
    "2026-01-11",
  ],
  temperature_2m_max: [31, 30, 29, 28, 27, 26, 25],
  temperature_2m_min: [20, 19, 18, 17, 16, 15, 14],
  weather_code: [0, 1, 2, 3, 61, 80, 95],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/v1/search?**", (route) =>
    route.fulfill({ json: { results: [location] } }),
  );
  await page.route("**/v1/forecast?**", (route) => {
    const isDailyRequest = new URL(route.request().url()).searchParams.has(
      "daily",
    );
    return route.fulfill({
      json: isDailyRequest
        ? { daily: dailyForecast }
        : {
            current: {
              temperature_2m: 24,
              apparent_temperature: 25,
              weather_code: 1,
              wind_speed_10m: 10,
              relative_humidity_2m: 62,
            },
          },
    });
  });
  await page.goto("/");
});

async function searchAndSelectCity(page: Page) {
  await page
    .getByRole("searchbox", { name: "Nome da cidade" })
    .fill("São Paulo");
  await page.getByRole("button", { name: "Buscar" }).click();
  await page
    .getByRole("button", { name: "Selecionar São Paulo, Brasil" })
    .click();
}

test("baseline: busca uma cidade e apresenta o clima atual", async ({
  page,
}) => {
  await searchAndSelectCity(page);

  const card = page.getByLabel("Clima atual para São Paulo");
  await expect(card).toBeVisible();
  await expect(card).toContainText("24°C");
  await expect(card).toContainText("Principalmente limpo");
  await expect(card).toContainText("Vento: 10 km/h");
  await expect(card).toContainText("Umidade: 62%");
});

test("CA1.4: apresenta erro quando a busca de cidades falha", async ({
  page,
}) => {
  await page.unroute("**/v1/search?**");
  await page.route("**/v1/search?**", (route) =>
    route.fulfill({ status: 500 }),
  );

  await page
    .getByRole("searchbox", { name: "Nome da cidade" })
    .fill("São Paulo");
  await page.getByRole("button", { name: "Buscar" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "Erro ao buscar localização: 500",
  );
});

test("CA5.1–CA5.3: apresenta sete dias com máxima, mínima e condição WMO após selecionar a cidade", async ({
  page,
}) => {
  await searchAndSelectCity(page);

  const forecast = page.getByRole("region", {
    name: "Previsão de 7 dias para São Paulo",
  });
  await expect(forecast).toBeVisible();

  const days = forecast.getByRole("listitem");
  await expect(days).toHaveCount(7);

  const expected = [
    { date: "05/01", max: "31°C", min: "20°C", condition: "Céu limpo" },
    { date: "06/01", max: "30°C", min: "19°C", condition: "Principalmente limpo" },
    { date: "07/01", max: "29°C", min: "18°C", condition: "Parcialmente nublado" },
    { date: "08/01", max: "28°C", min: "17°C", condition: "Encoberto" },
    { date: "09/01", max: "27°C", min: "16°C", condition: "Chuva fraca" },
    { date: "10/01", max: "26°C", min: "15°C", condition: "Pancadas leves" },
    { date: "11/01", max: "25°C", min: "14°C", condition: "Tempestade" },
  ];
  for (const [index, day] of expected.entries()) {
    const entry = days.nth(index);
    await expect(entry).toContainText(day.date);
    await expect(entry).toContainText(`Máx: ${day.max}`);
    await expect(entry).toContainText(`Mín: ${day.min}`);
    await expect(entry.getByRole("img", { name: day.condition })).toBeVisible();
    await expect(entry).toContainText(day.condition);
  }
});

test("CA2.5: apresenta loading enquanto consulta o clima", async ({ page }) => {
  await page.unroute("**/v1/forecast?**");
  let releaseForecast: () => void = () => {};
  const forecastRelease = new Promise<void>((resolve) => {
    releaseForecast = resolve;
  });
  await page.route("**/v1/forecast?**", async (route) => {
    await forecastRelease;
    await route.fulfill({
      json: {
        current: {
          temperature_2m: 24,
          apparent_temperature: 25,
          weather_code: 1,
          wind_speed_10m: 10,
          relative_humidity_2m: 62,
        },
      },
    });
  });

  const selection = searchAndSelectCity(page);
  await expect(page.getByText("Carregando clima...")).toBeVisible();
  releaseForecast();
  await selection;
  await expect(page.getByLabel("Clima atual para São Paulo")).toBeVisible();
});

test("CA2.6: apresenta erro quando a consulta do clima falha", async ({
  page,
}) => {
  await page.unroute("**/v1/forecast?**");
  await page.route("**/v1/forecast?**", (route) =>
    route.fulfill({ status: 503 }),
  );

  await searchAndSelectCity(page);

  await expect(page.getByRole("alert")).toHaveText("Erro ao buscar clima: 503");
});

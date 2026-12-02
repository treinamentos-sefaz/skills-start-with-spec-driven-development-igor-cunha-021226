import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { WeatherData } from "../types/weather";
import { WeatherCard } from "./WeatherCard";

const weather: WeatherData = {
  location: {
    id: 1,
    name: "São Paulo",
    latitude: -23.55,
    longitude: -46.63,
    country: "Brasil",
    country_code: "BR",
    admin1: "São Paulo",
  },
  current: {
    temperature_2m: 24,
    apparent_temperature: 25,
    weather_code: 1,
    wind_speed_10m: 10,
    relative_humidity_2m: 62,
  },
};

describe("WeatherCard", () => {
  it("CA2.1-CA2.4: apresenta os dados observáveis do clima atual", () => {
    render(<WeatherCard data={weather} />);

    const card = screen.getByLabelText("Clima atual para São Paulo");
    expect(card).toHaveTextContent("24°C");
    expect(card).toHaveTextContent("Sensação: 25°C");
    expect(card).toHaveTextContent("Principalmente limpo");
    expect(card).toHaveTextContent("Vento: 10 km/h");
    expect(card).toHaveTextContent("Umidade: 62%");
  });

  it("CA5.1-CA5.3: apresenta sete dias com máxima, mínima e condição WMO por entrada", () => {
    const forecastWeather: WeatherData = {
      ...weather,
      daily: {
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
      },
    };
    render(<WeatherCard data={forecastWeather} />);

    const forecast = screen.getByRole("region", {
      name: "Previsão de 7 dias para São Paulo",
    });
    const days = within(forecast).getAllByRole("listitem");
    expect(days).toHaveLength(7);

    const expected = [
      { max: "31°C", min: "20°C", condition: "Céu limpo" },
      { max: "30°C", min: "19°C", condition: "Principalmente limpo" },
      { max: "29°C", min: "18°C", condition: "Parcialmente nublado" },
      { max: "28°C", min: "17°C", condition: "Encoberto" },
      { max: "27°C", min: "16°C", condition: "Chuva fraca" },
      { max: "26°C", min: "15°C", condition: "Pancadas leves" },
      { max: "25°C", min: "14°C", condition: "Tempestade" },
    ];
    days.forEach((day, index) => {
      expect(day).toHaveTextContent(`Máx: ${expected[index].max}`);
      expect(day).toHaveTextContent(`Mín: ${expected[index].min}`);
      expect(within(day).getByRole("img", { name: expected[index].condition })).toBeInTheDocument();
      expect(day).toHaveTextContent(expected[index].condition);
    });
  });

  it("CA2.1-CA2.4: mantém o clima atual junto da previsão", () => {
    const forecastWeather: WeatherData = {
      ...weather,
      daily: {
        time: ["2026-01-05"],
        temperature_2m_max: [31],
        temperature_2m_min: [20],
        weather_code: [0],
      },
    };
    render(<WeatherCard data={forecastWeather} />);

    expect(screen.getByLabelText("Clima atual para São Paulo")).toHaveTextContent("Umidade: 62%");
  });
});

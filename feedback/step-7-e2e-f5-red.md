# Feedback: Step 7 (E2E F5) vermelho

- **Commit:** `0b5beeb` (step 7: verify seven-day forecast end to end)
- **Workflow:** Step 7, run 46909842617, job "Run E2E tests"
- **Resultado:** 4 testes baseline passaram; 1 falhou (CA5.1–CA5.3).

## Sintoma

```
Locator: getByRole('region', { name: 'Previsão de 7 dias para São Paulo' })
Expected: visible
Error: element(s) not found
> 102 |   await expect(forecast).toBeVisible();
```

Repetido nas 3 tentativas do Playwright (retry 0, 1 e 2).

## Causa provável

`src/hooks/useWeather.ts` só chama `fetchWeather` e não guarda estado de previsão.
`src/App.tsx` renderiza `WeatherCard` sem repassar dados de `daily`. Assim a região
de F5 nunca chega à página, embora o componente (`WeatherCard.tsx`) já a renderize
quando `data.daily` existe.

## Pendências que exigem decisão de planejamento

- Como o hook buscará a previsão: chamada separada com estado independente (decisão
  já registrada no plano, "Falha isolada").
- CA5.5 (estado de carregamento da previsão) e CA5.6 (erro isolado com `role="alert"`)
  ainda não têm implementação nem teste de hook.
- Atualizar `plans/weather-app-plan.md` e `tasks/weather-app-tasks.md` antes de
  alterar `useWeather` e `App.tsx`.

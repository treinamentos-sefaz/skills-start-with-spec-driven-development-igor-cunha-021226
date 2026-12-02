# Plano Técnico: Weather App

## Baseline

Este plano implementa a versão 1.1 da spec. Mudanças futuras devem atualizar
este documento por análise de impacto antes de alterar tasks ou código.

## Arquitetura

```mermaid
flowchart LR
    App --> SearchBar
    App --> useWeather
    useWeather --> WeatherService
    WeatherService --> GeocodingAPI[Open-Meteo Geocoding]
    WeatherService --> ForecastAPI[Open-Meteo Forecast]
    App --> WeatherCard
    WeatherCard --> TemperatureLib
    WeatherCard --> WmoLib
```

## Modelo de dados

- `Location`: identidade, nome, coordenadas, país e região opcional.
- `WeatherData.location`: localização selecionada.
- `WeatherData.current`: temperatura, sensação, código WMO, vento e umidade.
- `AsyncState<T>`: estados `idle`, `loading`, `success` e `error`.

O modelo da baseline não contém dados diários.

## Integrações

| Operação | Endpoint | Parâmetros relevantes |
|---|---|---|
| Buscar cidades | `geocoding-api.open-meteo.com/v1/search` | `name`, `count=5`, `language=pt`, `format=json` |
| Consultar clima | `api.open-meteo.com/v1/forecast` | `latitude`, `longitude`, `current`, `timezone=auto` |

## Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Estado assíncrono | Hook local com union type | O fluxo é pequeno e não exige store global |
| Acesso externo | Serviço isolado | Mantém fetch e parâmetros fora da UI |
| Condições | Funções puras WMO | Facilita teste e fallback |
| E2E | Rotas interceptadas | Elimina dependência da rede real |

## Estratégia de testes

| Critérios | Nível | Evidência |
|---|---|---|
| CA1.1–CA1.4 | Serviço, hook, componente e E2E | `src/services/weather.test.ts`, `src/hooks/useWeather.test.ts`, `src/components/SearchBar.test.tsx`, `e2e/search.spec.ts` |
| CA2.1–CA2.6 | Serviço, hook, componente e E2E | `src/services/weather.test.ts`, `src/hooks/useWeather.test.ts`, `src/components/WeatherCard.test.tsx`, `e2e/search.spec.ts` |
| CA3.1–CA3.4 | Unitário | `src/lib/temperature.test.ts` |
| CA4.1–CA4.3 | Unitário e componente | `src/lib/wmo.test.ts`, `src/components/WeatherCard.test.tsx` |

## Regra de replanejamento

Validação vermelha produz feedback para o planning agent. O agente atualiza
primeiro este plano e coordena os deltas derivados antes de nova implementação.

## Delta F5: previsão diária de 7 dias

### Análise de impacto

| Superfície | Impacto mínimo |
|---|---|
| `WeatherData` | Acrescentar `daily` com arrays de data, máxima, mínima e código WMO |
| Open-Meteo Forecast | Chamada de previsão separada da chamada de clima atual, solicitando `daily=temperature_2m_max,temperature_2m_min,weather_code`, `timezone=auto` e `forecast_days=7` |
| `WeatherCard` | Preservar a região de clima atual e acrescentar uma região acessível com sete entradas diárias |
| `useWeather` | Manter estados assíncronos separados para clima atual e previsão, para que a falha da previsão não oculte o clima atual (CA5.6) |
| Testes | Usar fixtures com valores distintos e provar serviço, componente e jornada E2E |

Os arrays de `daily` são relacionados pelo mesmo índice: `time[i]`,
`temperature_2m_max[i]`, `temperature_2m_min[i]` e `weather_code[i]`
representam o mesmo dia.

### Decisões do delta

| Decisão | Escolha | Alternativa descartada | Motivo |
|---|---|---|---|
| Modelo Diário | `DailyForecast` (arrays por índice) retornado por `fetchForecast`; `WeatherData` mantém apenas `location` e `current` | Estender `WeatherData` com `daily` preenchido por chamada combinada | A previsão vem de outra chamada; o isolamento de falha fica no estado assíncrono do hook |
| Falha isolada | Duas chamadas com estados independentes | Uma chamada com falha conjunta | Cumpre CA5.6: o clima atual continua visível quando só a previsão falha |
| Período | `forecast_days=7` | Cortar um retorno maior na UI | O contrato é aplicado na fronteira externa |
| Campos | Solicitar apenas máxima, mínima e `weather_code` | Solicitar todos os campos diários | Evita dados sem requisito |
| Apresentação | Estender `WeatherCard` | Criar outro fluxo de seleção | Preserva a jornada existente |

### Estratégia de testes do delta

| Critério | Serviço | Componente | E2E |
|---|---|---|---|
| CA5.1 | Prova `forecast_days=7` e sete datas retornadas | Prova exatamente sete entradas | Prova sete entradas após busca e seleção |
| CA5.2 | Prova os arrays `temperature_2m_max` e `temperature_2m_min` | Prova máxima e mínima associadas a cada dia | Prova máxima e mínima na jornada |
| CA5.3 | Prova o array `weather_code` | Prova descrição e representação WMO por dia | Prova a condição na jornada |
| CA5.4 | Prova que `time` gera datas distintas em ordem crescente | Prova data em "dia da semana e dia/mês" por entrada | Prova datas na jornada |
| CA5.5 | Prova estado de carregamento separado do clima atual | Prova carregamento na região de previsão | Prova carregamento da previsão na jornada |
| CA5.6 | Prova falha isolada da previsão no hook | Prova `role="alert"` na região de previsão com clima atual visível | Prova falha simulada por rota interceptada |

### Fiação de estado e apresentação (replanejamento após Step 7 vermelho)

O E2E de F5 falhou porque nenhuma camada até a tela recebe a previsão. A
correção é explícita e fica nesta ordem:

| Camada | Responsabilidade |
|---|---|
| `useWeather` | Estados `weatherState` (clima atual) e `forecastState` (`AsyncState<DailyForecast>`), disparados em `selectLocation` por chamadas independentes |
| `App.tsx` | Passa `weatherState.data` e `forecastState` ao `WeatherCard`; continua renderizando o clima atual mesmo com erro ou carregamento da previsão |
| `WeatherCard` | Recebe a previsão como prop opcional; mostra carregamento (CA5.5) e `role="alert"` (CA5.6) dentro da região de previsão |

Sem `daily` em `WeatherData`, a prop de previsão é a fonte da região F5.

A cobertura de F2 permanece nos testes existentes de serviço, componente e
E2E para detectar regressão do clima atual.
Não delegue essa edição ao Copilot. Esse delta é a decisão técnica canônica
para o restante do hands-on.
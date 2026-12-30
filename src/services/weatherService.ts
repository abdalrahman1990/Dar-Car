import type { PackageId } from '../types/models.ts';

export type WeatherUnits = 'IMPERIAL' | 'METRIC';
export type WashVerdictLevel = 'great' | 'fair' | 'wait';

export interface WeatherPresetLocation {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
}

export const WEATHER_PRESET_LOCATIONS: WeatherPresetLocation[] = [
  { id: 'damascus', label: 'دمشق، سوريا', latitude: 33.5138, longitude: 36.2765 },
  { id: 'aleppo', label: 'حلب، سوريا', latitude: 36.2021, longitude: 37.1343 },
  { id: 'homs', label: 'حمص، سوريا', latitude: 34.7324, longitude: 36.7137 },
  { id: 'latakia', label: 'اللاذقية، سوريا', latitude: 35.5317, longitude: 35.7918 },
  { id: 'hama', label: 'حماة، سوريا', latitude: 35.1318, longitude: 36.7578 },
  { id: 'tartus', label: 'طرطوس، سوريا', latitude: 34.889, longitude: 35.8866 },
];

export interface ForecastDaySummary {
  isoDate: string;
  label: string;
  conditionText: string;
  conditionType: string;
  iconUri: string;
  highTemp: number;
  lowTemp: number;
  rainChance: number;
  verdict: WashVerdictLevel;
}

export interface WashWeatherReport {
  locationLabel: string;
  isLiveGps: boolean;
  units: WeatherUnits;
  observedAt: string;
  timeZoneId: string;
  isDaytime: boolean;
  conditionText: string;
  conditionType: string;
  iconUri: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windUnitLabel: string;
  rainChanceToday: number;
  currentRainChance: number;
  thunderstormChance: number;
  uvIndex: number;
  verdict: WashVerdictLevel;
  verdictTitle: string;
  verdictSummary: string;
  recommendedPackageId: PackageId;
  recommendedPackageLabel: string;
  bestUpcomingDate?: string;
  bestUpcomingLabel?: string;
  forecastDays: ForecastDaySummary[];
  provider: 'google' | 'open_meteo';
}

interface RawWeatherApiError {
  error?: {
    status?: string;
    message?: string;
    code?: number;
  };
}

interface RawCondition {
  iconBaseUri?: string;
  description?: { text?: string };
  type?: string;
}

interface RawTemp {
  degrees?: number;
  unit?: string;
}

interface RawCurrentConditionsResponse extends RawWeatherApiError {
  currentTime?: string;
  timeZone?: { id?: string };
  isDaytime?: boolean;
  weatherCondition?: RawCondition;
  temperature?: RawTemp;
  feelsLikeTemperature?: RawTemp;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
  };
  thunderstormProbability?: number;
  wind?: {
    speed?: { value?: number; unit?: string };
  };
}

interface RawForecastDay {
  displayDate?: { year?: number; month?: number; day?: number };
  daytimeForecast?: {
    weatherCondition?: RawCondition;
    precipitation?: { probability?: { percent?: number; type?: string } };
    thunderstormProbability?: number;
    wind?: { speed?: { value?: number; unit?: string } };
  };
  nighttimeForecast?: {
    precipitation?: { probability?: { percent?: number; type?: string } };
  };
  maxTemperature?: RawTemp;
  minTemperature?: RawTemp;
}

interface RawDailyForecastResponse extends RawWeatherApiError {
  forecastDays?: RawForecastDay[];
  timeZone?: { id?: string };
}

const WEATHER_ATTRIBUTION_HEADER = 'gmp_mcp_codeassist_v1_aistudio';

function notifyQuotaExceeded() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

function isWetConditionType(type: string): boolean {
  const upper = type.toUpperCase();
  return (
    upper.includes('RAIN') ||
    upper.includes('SHOWERS') ||
    upper.includes('DRIZZLE') ||
    upper.includes('STORM') ||
    upper.includes('SNOW') ||
    upper.includes('SLEET') ||
    upper.includes('HAIL')
  );
}

function translateConditionFallback(type: string): string {
  const upper = type.toUpperCase();
  if (upper.includes('THUNDER')) return 'عاصفة رعدية';
  if (upper.includes('SNOW')) return 'ثلوج';
  if (upper.includes('RAIN') || upper.includes('SHOWER')) return 'ممطر';
  if (upper.includes('DRIZZLE')) return 'رذاذ خفيف';
  if (upper.includes('PARTLY')) return 'غائم جزئياً';
  if (upper.includes('OVERCAST') || upper.includes('CLOUD')) return 'غائم';
  if (upper.includes('FOG') || upper.includes('MIST')) return 'ضبابي';
  if (upper.includes('WIND')) return 'عاصف';
  return 'صافي';
}

function cToF(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

function kmhToMph(kmh: number): number {
  return kmh * 0.621371;
}

function normalizeTemp(temp: RawTemp | undefined, targetUnits: WeatherUnits): number {
  const val = temp?.degrees ?? 0;
  if (targetUnits === 'IMPERIAL' && temp?.unit === 'CELSIUS') return Math.round(cToF(val));
  if (targetUnits === 'METRIC' && temp?.unit === 'FAHRENHEIT') return Math.round(((val - 32) * 5) / 9);
  return Math.round(val);
}

function normalizeWind(speed: { value?: number; unit?: string } | undefined, targetUnits: WeatherUnits): number {
  const val = speed?.value ?? 0;
  if (targetUnits === 'IMPERIAL' && speed?.unit === 'KILOMETERS_PER_HOUR') return Math.round(kmhToMph(val));
  if (targetUnits === 'METRIC' && speed?.unit === 'MILES_PER_HOUR') return Math.round(val / 0.621371);
  return Math.round(val);
}

function toIsoDate(d?: { year?: number; month?: number; day?: number }): string {
  if (!d?.year || !d?.month || !d?.day) return '';
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

function formatDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return 'اليوم';
  if (idx === 1) return 'غداً';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return 'التالي';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('ar-u-nu-latn', { weekday: 'short' });
}

function buildDayVerdict(rainChance: number, conditionType: string, stormChance = 0): WashVerdictLevel {
  if (isWetConditionType(conditionType) || rainChance >= 50 || stormChance >= 35) return 'wait';
  if (rainChance >= 25 || stormChance >= 15) return 'fair';
  return 'great';
}

function buildRecommendation(args: {
  conditionType: string;
  currentRainChance: number;
  rainChanceToday: number;
  tomorrowRainChance: number;
  thunderstormChance: number;
  windSpeed: number;
  units: WeatherUnits;
  forecastDays: ForecastDaySummary[];
}): Pick<
  WashWeatherReport,
  | 'verdict'
  | 'verdictTitle'
  | 'verdictSummary'
  | 'recommendedPackageId'
  | 'recommendedPackageLabel'
  | 'bestUpcomingDate'
  | 'bestUpcomingLabel'
> {
  const highWind = args.units === 'IMPERIAL' ? args.windSpeed >= 18 : args.windSpeed >= 29;
  const wetNow = isWetConditionType(args.conditionType) || args.currentRainChance >= 50;
  const rainToday = args.rainChanceToday >= 50 || args.thunderstormChance >= 35;
  const rainTomorrow = args.tomorrowRainChance >= 55;
  const slightRain = args.rainChanceToday >= 25 || args.tomorrowRainChance >= 30;

  const bestClearDay = args.forecastDays.find((d, idx) => idx > 0 && d.verdict === 'great');

  if (wetNow || rainToday) {
    return {
      verdict: 'wait',
      verdictTitle: wetNow ? 'الطقس ممطر — ركّز على الداخل أو أجّل' : 'احتمال مرتفع للأمطار اليوم',
      verdictSummary: bestClearDay
        ? `قد تتكون بقع ماء سريعاً اليوم. احجز تلميعاً داخلياً الآن أو اختر يوم ${bestClearDay.label} عند تحسن الطقس.`
        : 'الأجواء الممطرة تقلل من بقاء اللمعان الخارجي. مساراتنا المغطاة جاهزة للتنظيف الداخلي والشامل.',
      recommendedPackageId: 'detail',
      recommendedPackageLabel: 'تلميع داخلي وخارجي',
      bestUpcomingDate: bestClearDay?.isoDate,
      bestUpcomingLabel: bestClearDay?.label,
    };
  }

  if (rainTomorrow) {
    return {
      verdict: 'fair',
      verdictTitle: 'جاف اليوم، مع أمطار متوقعة غداً',
      verdictSummary:
        'غسيل سريع يكفي لإزالة الغبار اليوم دون إنفاق إضافي قبل أمطار الغد.',
      recommendedPackageId: 'express',
      recommendedPackageLabel: 'غسيل سريع',
      bestUpcomingDate: bestClearDay?.isoDate,
      bestUpcomingLabel: bestClearDay?.label,
    };
  }

  if (slightRain || highWind) {
    return {
      verdict: 'fair',
      verdictTitle: highWind ? 'أجواء عاصفة بعض الشيء' : 'يوم جيد — احتمال خفيف للزخات',
      verdictSummary: highWind
        ? 'السماء صافية لكن الرياح قد تحمل الغبار نحو الطلاء الرطب. التجفيف داخل الاستوديو يحمي اللمعان.'
        : 'الظروف جيدة الآن مع غيوم عابرة. باقة الغسيل اليدوي الفاخر تحافظ على حماية الهيكل.',
      recommendedPackageId: 'signature',
      recommendedPackageLabel: 'غسيل يدوي فاخر',
      bestUpcomingDate: bestClearDay?.isoDate,
      bestUpcomingLabel: bestClearDay?.label,
    };
  }

  return {
    verdict: 'great',
    verdictTitle: 'يوم ممتاز لغسيل السيارة',
    verdictSummary:
      'أجواء صافية وجافة اليوم وغداً — وقت مثالي للحفاظ على اللمعان وتثبيت طبقات الحماية.',
    recommendedPackageId: 'ceramic',
    recommendedPackageLabel: 'درع السيراميك',
  };
}

async function fetchWeatherJson<T extends RawWeatherApiError>(url: string): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': WEATHER_ATTRIBUTION_HEADER,
    },
  });

  if (response.status === 429) {
    notifyQuotaExceeded();
    throw new Error('بيانات الطقس غير متاحة مؤقتاً بسبب حدود الاستخدام.');
  }

  let data: T | null = null;
  try {
    data = (await response.json()) as T;
  } catch {
    data = null;
  }

  if (data?.error?.status === 'RESOURCE_EXHAUSTED') {
    notifyQuotaExceeded();
    throw new Error('بيانات الطقس غير متاحة مؤقتاً بسبب حدود الاستخدام.');
  }

  if (!response.ok || !data) {
    throw new Error(data?.error?.message || `تعذر تحميل بيانات الطقس (${response.status}).`);
  }

  return data;
}

interface RawOpenMeteoResponse {
  timezone?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
}

function mapWmoCode(code: number | undefined): { type: string; text: string } {
  const c = code ?? 0;
  if (c === 0) return { type: 'CLEAR', text: 'صافي' };
  if (c === 1) return { type: 'CLEAR', text: 'غائم بخفة' };
  if (c === 2) return { type: 'PARTLY_CLOUDY', text: 'غائم جزئياً' };
  if (c === 3) return { type: 'CLOUDY', text: 'غائم' };
  if (c === 45 || c === 48) return { type: 'FOG', text: 'ضبابي' };
  if (c >= 51 && c <= 57) return { type: 'DRIZZLE', text: 'رذاذ خفيف' };
  if (c >= 61 && c <= 67) return { type: 'RAIN', text: 'ممطر' };
  if (c >= 71 && c <= 77) return { type: 'SNOW', text: 'ثلوج' };
  if (c >= 80 && c <= 82) return { type: 'SHOWERS', text: 'زخات مطر' };
  if (c === 85 || c === 86) return { type: 'SNOW', text: 'زخات ثلوج' };
  if (c >= 95 && c <= 99) return { type: 'THUNDERSTORM', text: 'عاصفة رعدية' };
  return { type: 'CLEAR', text: 'صافي' };
}

async function fetchOpenMeteoWeather(args: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  isLiveGps: boolean;
  units: WeatherUnits;
}): Promise<WashWeatherReport> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(args.latitude));
  url.searchParams.set('longitude', String(args.longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
  );
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  );
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('temperature_unit', args.units === 'IMPERIAL' ? 'fahrenheit' : 'celsius');
  url.searchParams.set('wind_speed_unit', args.units === 'IMPERIAL' ? 'mph' : 'kmh');

  const response = await fetch(url.toString(), { method: 'GET' });
  if (!response.ok) {
    throw new Error(`تعذر تحميل بيانات الطقس المباشرة (${response.status}).`);
  }
  const data = (await response.json()) as RawOpenMeteoResponse;
  const current = data.current;
  const daily = data.daily;

  const times = daily?.time ?? [];
  const forecastDays: ForecastDaySummary[] = times.slice(0, 3).map((isoDate, idx) => {
    const mapped = mapWmoCode(daily?.weather_code?.[idx]);
    const rainChance = Math.min(100, Math.max(0, Math.round(daily?.precipitation_probability_max?.[idx] ?? 0)));
    const stormChance = mapped.type === 'THUNDERSTORM' ? 60 : 0;
    return {
      isoDate,
      label: formatDayLabel(isoDate, idx),
      conditionText: mapped.text,
      conditionType: mapped.type,
      iconUri: '',
      highTemp: Math.round(daily?.temperature_2m_max?.[idx] ?? 0),
      lowTemp: Math.round(daily?.temperature_2m_min?.[idx] ?? 0),
      rainChance,
      verdict: buildDayVerdict(rainChance, mapped.type, stormChance),
    };
  });

  const currentMapped = mapWmoCode(current?.weather_code);
  const rainChanceToday = forecastDays[0]?.rainChance ?? 0;
  const isPrecipitating = (current?.precipitation ?? 0) > 0.1;
  const currentRainChance = isPrecipitating ? Math.max(60, rainChanceToday) : Math.round(rainChanceToday * 0.6);
  const tomorrowRainChance = forecastDays[1]?.rainChance ?? 0;
  const thunderstormChance = currentMapped.type === 'THUNDERSTORM' ? 60 : 0;
  const windSpeed = Math.round(current?.wind_speed_10m ?? 0);

  const rec = buildRecommendation({
    conditionType: currentMapped.type,
    currentRainChance,
    rainChanceToday,
    tomorrowRainChance,
    thunderstormChance,
    windSpeed,
    units: args.units,
    forecastDays,
  });

  return {
    locationLabel: args.locationLabel,
    isLiveGps: args.isLiveGps,
    units: args.units,
    observedAt: current?.time ?? new Date().toISOString(),
    timeZoneId: data.timezone ?? '',
    isDaytime: (current?.is_day ?? 1) === 1,
    conditionText: currentMapped.text,
    conditionType: currentMapped.type,
    iconUri: '',
    temperature: Math.round(current?.temperature_2m ?? 0),
    feelsLike: Math.round(current?.apparent_temperature ?? current?.temperature_2m ?? 0),
    humidity: Math.round(current?.relative_humidity_2m ?? 0),
    windSpeed,
    windUnitLabel: args.units === 'IMPERIAL' ? 'ميل/س' : 'كم/س',
    rainChanceToday,
    currentRainChance,
    thunderstormChance,
    uvIndex: 0,
    forecastDays,
    provider: 'open_meteo',
    ...rec,
  };
}

async function fetchGoogleWashWeather(
  apiKey: string,
  args: {
    latitude: number;
    longitude: number;
    locationLabel: string;
    isLiveGps: boolean;
    units: WeatherUnits;
  },
): Promise<WashWeatherReport> {
  const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  currentUrl.searchParams.set('key', apiKey);
  currentUrl.searchParams.set('location.latitude', String(args.latitude));
  currentUrl.searchParams.set('location.longitude', String(args.longitude));
  currentUrl.searchParams.set('unitsSystem', args.units);
  currentUrl.searchParams.set('languageCode', 'ar');

  const forecastUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
  forecastUrl.searchParams.set('key', apiKey);
  forecastUrl.searchParams.set('location.latitude', String(args.latitude));
  forecastUrl.searchParams.set('location.longitude', String(args.longitude));
  forecastUrl.searchParams.set('days', '3');
  forecastUrl.searchParams.set('languageCode', 'ar');

  const [current, daily] = await Promise.all([
    fetchWeatherJson<RawCurrentConditionsResponse>(currentUrl.toString()),
    fetchWeatherJson<RawDailyForecastResponse>(forecastUrl.toString()),
  ]);

  const forecastDays: ForecastDaySummary[] = (daily.forecastDays ?? []).slice(0, 3).map((day, idx) => {
    const isoDate = toIsoDate(day.displayDate);
    const cond = day.daytimeForecast?.weatherCondition;
    const condType = cond?.type ?? 'CLEAR';
    const dayRain = day.daytimeForecast?.precipitation?.probability?.percent ?? 0;
    const nightRain = day.nighttimeForecast?.precipitation?.probability?.percent ?? 0;
    const maxRain = Math.max(dayRain, idx === 0 ? current.precipitation?.probability?.percent ?? 0 : 0, Math.round(nightRain * 0.8));
    const stormChance = day.daytimeForecast?.thunderstormProbability ?? 0;

    return {
      isoDate,
      label: formatDayLabel(isoDate, idx),
      conditionText: cond?.description?.text ?? translateConditionFallback(condType),
      conditionType: condType,
      iconUri: cond?.iconBaseUri ? `${cond.iconBaseUri}.svg` : '',
      highTemp: normalizeTemp(day.maxTemperature, args.units),
      lowTemp: normalizeTemp(day.minTemperature, args.units),
      rainChance: Math.min(100, Math.max(0, maxRain)),
      verdict: buildDayVerdict(maxRain, condType, stormChance),
    };
  });

  const conditionType = current.weatherCondition?.type ?? 'CLEAR';
  const conditionText = current.weatherCondition?.description?.text ?? translateConditionFallback(conditionType);
  const currentRainChance = current.precipitation?.probability?.percent ?? 0;
  const rainChanceToday = forecastDays[0]?.rainChance ?? currentRainChance;
  const tomorrowRainChance = forecastDays[1]?.rainChance ?? 0;
  const thunderstormChance = current.thunderstormProbability ?? 0;
  const windSpeed = normalizeWind(current.wind?.speed, args.units);

  const rec = buildRecommendation({
    conditionType,
    currentRainChance,
    rainChanceToday,
    tomorrowRainChance,
    thunderstormChance,
    windSpeed,
    units: args.units,
    forecastDays,
  });

  return {
    locationLabel: args.locationLabel,
    isLiveGps: args.isLiveGps,
    units: args.units,
    observedAt: current.currentTime ?? new Date().toISOString(),
    timeZoneId: current.timeZone?.id ?? daily.timeZone?.id ?? '',
    isDaytime: current.isDaytime ?? true,
    conditionText,
    conditionType,
    iconUri: current.weatherCondition?.iconBaseUri ? `${current.weatherCondition.iconBaseUri}.svg` : '',
    temperature: normalizeTemp(current.temperature, args.units),
    feelsLike: normalizeTemp(current.feelsLikeTemperature, args.units),
    humidity: Math.round(current.relativeHumidity ?? 0),
    windSpeed,
    windUnitLabel: args.units === 'IMPERIAL' ? 'ميل/س' : 'كم/س',
    rainChanceToday,
    currentRainChance,
    thunderstormChance,
    uvIndex: current.uvIndex ?? 0,
    forecastDays,
    provider: 'google',
    ...rec,
  };
}

export async function fetchWashWeather(args: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  isLiveGps: boolean;
  units: WeatherUnits;
}): Promise<WashWeatherReport> {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();

  if (apiKey) {
    try {
      return await fetchGoogleWashWeather(apiKey, args);
    } catch (error) {
      console.warn('Google Maps Weather API unavailable on this client, switching to Open-Meteo live weather:', error);
    }
  }

  return await fetchOpenMeteoWeather(args);
}

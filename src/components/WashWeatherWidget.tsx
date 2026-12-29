import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  RefreshCw,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import {
  fetchWashWeather,
  WEATHER_PRESET_LOCATIONS,
  type WashVerdictLevel,
  type WashWeatherReport,
  type WeatherUnits,
} from '../services/weatherService.ts';
import type { PackageId } from '../types/models.ts';

interface WashWeatherWidgetProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onSelectRecommendedPackage: (pkgId: PackageId) => void;
}

function WeatherGlyph({ conditionType, className = 'w-7 h-7' }: { conditionType: string; className?: string }) {
  const upper = conditionType.toUpperCase();
  if (upper.includes('RAIN') || upper.includes('SHOWER') || upper.includes('DRIZZLE') || upper.includes('STORM')) {
    return <CloudRain className={className} />;
  }
  if (upper.includes('PARTLY')) {
    return <CloudSun className={className} />;
  }
  if (upper.includes('CLOUD') || upper.includes('FOG') || upper.includes('MIST') || upper.includes('OVERCAST')) {
    return <Cloud className={className} />;
  }
  return <Sun className={className} />;
}

function verdictPalette(verdict: WashVerdictLevel): {
  surfaceClass: string;
  accentText: string;
  iconBg: string;
  dotColor: string;
  shortLabel: string;
} {
  switch (verdict) {
    case 'great':
      return {
        surfaceClass: 'from-[#E8F8F3] to-[#D4F0E8]',
        accentText: 'text-[#0B6A53]',
        iconBg: 'bg-[#0E7E63] text-white',
        dotColor: 'bg-[#10B981]',
        shortLabel: 'مثالي',
      };
    case 'fair':
      return {
        surfaceClass: 'from-[#EFF6FC] to-[#DFECF8]',
        accentText: 'text-[#0D5C75]',
        iconBg: 'bg-[#0D5C75] text-white',
        dotColor: 'bg-[#38BDF8]',
        shortLabel: 'مناسب',
      };
    case 'wait':
      return {
        surfaceClass: 'from-[#FFF6EA] to-[#FBE8D0]',
        accentText: 'text-[#9A530B]',
        iconBg: 'bg-[#C46B11] text-white',
        dotColor: 'bg-[#F59E0B]',
        shortLabel: 'ممطر',
      };
  }
}

export function WashWeatherWidget({
  selectedDate,
  onSelectDate,
  onSelectRecommendedPackage,
}: WashWeatherWidgetProps) {
  const [presetId, setPresetId] = useState<string>(WEATHER_PRESET_LOCATIONS[0].id);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [units, setUnits] = useState<WeatherUnits>('METRIC');
  const [report, setReport] = useState<WashWeatherReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [locating, setLocating] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [iconFailed, setIconFailed] = useState<boolean>(false);

  const activePreset =
    WEATHER_PRESET_LOCATIONS.find((item) => item.id === presetId) ?? WEATHER_PRESET_LOCATIONS[0];

  const loadWeather = useCallback(async () => {
    setLoading(true);
    setError('');
    setIconFailed(false);
    try {
      const next = await fetchWashWeather({
        latitude: gpsCoords ? gpsCoords.latitude : activePreset.latitude,
        longitude: gpsCoords ? gpsCoords.longitude : activePreset.longitude,
        locationLabel: gpsCoords ? 'موقعك الحالي' : activePreset.label,
        isLiveGps: Boolean(gpsCoords),
        units,
      });
      setReport(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل حالة الطقس المباشرة حالياً.');
    } finally {
      setLoading(false);
    }
  }, [activePreset.latitude, activePreset.longitude, activePreset.label, gpsCoords, units]);

  useEffect(() => {
    void loadWeather();
  }, [loadWeather]);

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      setError('خدمة تحديد الموقع غير مدعومة في هذا المتصفح.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setGpsCoords({
          latitude: Number(position.coords.latitude.toFixed(4)),
          longitude: Number(position.coords.longitude.toFixed(4)),
        });
      },
      () => {
        setLocating(false);
        setError('تم رفض إذن الموقع. اختر مدينة من القائمة أدناه.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  };

  const palette = verdictPalette(report?.verdict ?? 'fair');

  return (
    <section
      aria-label="توصية الطقس المباشرة لغسيل السيارة"
      className="clay-card rounded-[30px] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-[#0F2130]">
            طقس الغسيل اليوم
          </h2>
          <p className="text-xs sm:text-sm text-[#4B6175] mt-0.5">
            توقعات الطقس المباشرة مع توصية بأفضل وقت لغسيل سيارتك.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gpsCoords ? (
            <button
              type="button"
              onClick={() => setGpsCoords(null)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl clay-card-active text-xs font-medium text-[#0D5C75] cursor-pointer"
              title="إلغاء مشاركة الموقع"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>موقعك الحالي</span>
              <X className="w-3.5 h-3.5 opacity-75" />
            </button>
          ) : (
            <>
              <select
                aria-label="اختر المدينة"
                value={presetId}
                onChange={(e) => setPresetId(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl clay-inset text-xs font-medium text-[#0F2130] focus:outline-none cursor-pointer"
              >
                {WEATHER_PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#0D5C75] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>{locating ? 'جاري التحديد...' : 'موقعي الحالي'}</span>
              </button>
            </>
          )}

          <div className="inline-flex items-center p-0.5 rounded-xl clay-inset">
            <button
              type="button"
              onClick={() => setUnits('METRIC')}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                units === 'METRIC' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
              }`}
            >
              °C
            </button>
            <button
              type="button"
              onClick={() => setUnits('IMPERIAL')}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                units === 'IMPERIAL' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
              }`}
            >
              °F
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadWeather()}
            disabled={loading}
            aria-label="تحديث حالة الطقس"
            className="w-9 h-9 rounded-xl clay-btn-soft flex items-center justify-center text-[#4B6175] hover:text-[#0D5C75] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-[#FEF2F2] text-[#991B1B] px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadWeather()}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {loading && !report ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse">
          <div className="lg:col-span-5 h-32 rounded-[24px] bg-[#E5EEF6]" />
          <div className="lg:col-span-7 h-32 rounded-[24px] bg-[#E5EEF6]" />
        </div>
      ) : report ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-5 clay-inset rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-2xl clay-card-sm flex items-center justify-center shrink-0 text-[#0D5C75]">
                  {report.iconUri && !iconFailed ? (
                    <img
                      src={report.iconUri}
                      alt={report.conditionText}
                      onError={() => setIconFailed(true)}
                      className="w-9 h-9 object-contain"
                    />
                  ) : (
                    <WeatherGlyph conditionType={report.conditionType} className="w-7 h-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span dir="ltr" className="text-3xl font-bold text-[#0F2130] tabular-nums leading-none">
                      {report.temperature}°
                    </span>
                    <span className="text-xs font-medium text-[#4B6175]">
                      الإحساس {report.feelsLike}°
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#0F2130] mt-1 truncate">
                    {report.conditionText}
                  </p>
                  <p className="text-xs text-[#4B6175] truncate">{report.locationLabel}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#D6E3EE]/80 text-xs">
              <div className="flex items-center gap-1.5 text-[#4B6175]">
                <CloudRain className="w-3.5 h-3.5 text-[#0D5C75] shrink-0" />
                <span className="tabular-nums font-medium text-[#0F2130]">{report.rainChanceToday}%</span>
                <span className="hidden sm:inline">مطر</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#4B6175]">
                <Droplets className="w-3.5 h-3.5 text-[#0D5C75] shrink-0" />
                <span className="tabular-nums font-medium text-[#0F2130]">{report.humidity}%</span>
                <span className="hidden sm:inline">رطوبة</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#4B6175]">
                <Wind className="w-3.5 h-3.5 text-[#0D5C75] shrink-0" />
                <span className="tabular-nums font-medium text-[#0F2130] whitespace-nowrap">
                  {report.windSpeed} {report.windUnitLabel}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`lg:col-span-7 rounded-[24px] p-4 sm:p-5 bg-gradient-to-br ${palette.surfaceClass} border border-white/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.85),8px_10px_20px_rgba(15,42,67,0.06)] flex flex-col justify-between gap-4`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${palette.iconBg}`}>
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className={`text-base font-bold leading-snug ${palette.accentText}`}>
                    {report.verdictTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#354B5E] mt-1 leading-relaxed">
                    {report.verdictSummary}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectRecommendedPackage(report.recommendedPackageId)}
                className="shrink-0 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                اختر {report.recommendedPackageLabel}
              </button>
            </div>

            {report.forecastDays.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {report.forecastDays.map((day) => {
                  const dayPal = verdictPalette(day.verdict);
                  const isPicked = Boolean(day.isoDate && selectedDate === day.isoDate);
                  return (
                    <button
                      key={day.isoDate || day.label}
                      type="button"
                      onClick={() => {
                        if (day.isoDate) onSelectDate(day.isoDate);
                      }}
                      className={`text-start rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer ${
                        isPicked
                          ? 'bg-white ring-2 ring-[#0D5C75] shadow-md'
                          : 'bg-white/65 hover:bg-white/95 border border-white/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#0F2130]">{day.label}</span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${dayPal.dotColor}`}
                          title={dayPal.shortLabel}
                        />
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-1">
                        <span dir="ltr" className="text-sm font-bold text-[#0F2130] tabular-nums">
                          {day.highTemp}°
                          <span className="text-xs font-normal text-[#4B6175] ms-1">
                            {day.lowTemp}°
                          </span>
                        </span>
                        <span className="text-[11px] font-medium text-[#4B6175] tabular-nums">
                          {day.rainChance}%
                        </span>
                      </div>
                      <p className={`text-[11px] font-medium mt-0.5 truncate ${dayPal.accentText}`}>
                        {dayPal.shortLabel} · {day.conditionText}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <p className="text-[11px] text-[#647A8F] flex flex-wrap items-center justify-between gap-2">
        <span>اضغط على أي يوم في التوقعات لاختياره كموعد للحجز.</span>
        <span>
          {report?.provider === 'open_meteo'
            ? 'بيانات الطقس المباشرة عبر Open-Meteo'
            : 'بيانات الطقس عبر Google Maps Platform'}
        </span>
      </p>
    </section>
  );
}

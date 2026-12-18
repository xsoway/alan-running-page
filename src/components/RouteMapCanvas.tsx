import { useEffect, useMemo, useRef, useState } from 'react';
import {
  amapKey,
  amapMap,
  cartoMap,
  type Route,
  type Point,
} from './routeMaps';
import * as polyline from '@mapbox/polyline';
import type { Activity } from '../types';
import { hasRoute, routeForActivity } from '../core/routeFallback';
import { useLocale } from '../hooks/useLocale';
import './RouteMap.css';

export interface RouteMapProps {
  activities: Activity[];
  allActivities?: Activity[];
  selectedActivity?: Activity | null;
  dark?: boolean;
  onClearSelection?: () => void;
}

const routeCache = new WeakMap<Activity, Route[]>();
type Provider = 'amap' | 'carto' | 'offline';

function RoutePreview({ routes }: { routes: Route[] }) {
  const drawing = useMemo(() => {
    let west = Infinity,
      east = -Infinity,
      north = -Infinity,
      south = Infinity;
    for (const route of routes)
      for (const [x, y] of route.points) {
        west = Math.min(x, west);
        east = Math.max(x, east);
        north = Math.max(y, north);
        south = Math.min(y, south);
      }
    const scale = Math.cos(((north + south) * Math.PI) / 360);
    const width = Math.max((east - west) * scale, 0.0001),
      height = Math.max(north - south, 0.0001);
    return (
      <svg
        className="h-full w-full p-5"
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
      >
        {routes.map(({ id, points, color }) => (
          <polyline
            key={id}
            points={points
              .map(([x, y]) => `${(x - west) * scale},${north - y}`)
              .join(' ')}
            stroke={color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    );
  }, [routes]);
  return drawing;
}

export function RouteMapCanvas({
  activities,
  allActivities = activities,
  selectedActivity,
  dark,
  onClearSelection,
}: RouteMapProps) {
  const { locale } = useLocale();
  const zh = locale === 'zh';
  const panelRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ fit: () => void } | null>(null);
  const [provider, setProvider] = useState<Provider>(
    amapKey ? 'amap' : 'carto'
  );
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const selected = !!selectedActivity;
  const displayActivity = useMemo(
    () =>
      selectedActivity
        ? routeForActivity(selectedActivity, allActivities)
        : null,
    [selectedActivity, allActivities]
  );
  const fallbackActivity =
    selectedActivity && !hasRoute(selectedActivity) ? displayActivity : null;

  const routes = useMemo(() => {
    const items = selectedActivity
      ? displayActivity
        ? [displayActivity]
        : []
      : activities;
    return items.flatMap((activity) => {
      const cached = routeCache.get(activity);
      if (cached) return cached;
      if (!activity.summary_polyline) return [];
      try {
        const coordinates = polyline
          .decode(activity.summary_polyline)
          .map(([lat, lng]): Point => [lng, lat])
          .filter(
            ([lng, lat]) =>
              Number.isFinite(lng) &&
              Number.isFinite(lat) &&
              Math.abs(lng) <= 180 &&
              Math.abs(lat) <= 90
          );
        if (coordinates.length < 2) return [];
        const features = [
          {
            id: activity.run_id,
            points: coordinates,
            color:
              activity.type === 'Run'
                ? '#f97316'
                : activity.type === 'Ride'
                  ? '#3b82f6'
                  : '#4dd2ff',
          },
        ];
        routeCache.set(activity, features);
        return features;
      } catch {
        return [];
      }
    });
  }, [activities, selectedActivity, displayActivity]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || provider === 'offline') return;
    let active = true;
    const fail = () => {
      if (!active) return;
      active = false;
      setFallback(true);
      setReady(false);
      setProvider(provider === 'amap' ? 'carto' : 'offline');
    };
    const timer = window.setTimeout(fail, 15000);
    const loaded = () => {
      if (!active) return;
      clearTimeout(timer);
      setReady(true);
    };
    let instance: ReturnType<typeof cartoMap> | undefined;
    try {
      const create = provider === 'amap' ? amapMap : cartoMap;
      instance = create({
        container,
        routes,
        dark: dark !== false,
        selected,
        ready: loaded,
        fail,
      });
      mapRef.current = instance;
    } catch {
      queueMicrotask(fail);
    }
    return () => {
      active = false;
      clearTimeout(timer);
      instance?.destroy();
      mapRef.current = null;
      container.replaceChildren();
    };
  }, [provider, routes, dark, selected]);

  return (
    <section
      ref={panelRef}
      className="route-map"
      aria-label={zh ? '路线地图' : 'Route map'}
    >
      <div className="route-map-header">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {zh ? '路线地图' : 'Route map'}
          </h2>
          <p
            className="truncate text-xs text-[var(--color-muted)]"
            title={selectedActivity?.name}
          >
            {selectedActivity
              ? `${selectedActivity.name} · ${(selectedActivity.distance / 1000).toFixed(1)} km`
              : `${routes.length.toLocaleString()} ${zh ? '条轨迹' : 'routes'}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {selectedActivity && onClearSelection && (
            <button className="route-map-action" onClick={onClearSelection}>
              {zh ? '返回总览' : 'Overview'}
            </button>
          )}
          <button
            className="route-map-action"
            disabled={!routes.length || provider === 'offline'}
            onClick={() => mapRef.current?.fit()}
            title={zh ? '将所有当前轨迹完整放入视野' : 'Fit all current routes'}
          >
            {zh ? '定位轨迹' : 'Fit routes'}
          </button>
        </div>
      </div>
      {fallbackActivity && (
        <p
          role="status"
          className="px-4 pb-2 text-xs text-[var(--color-muted)]"
        >
          {zh
            ? `此活动没有可用的 GPS 轨迹，现显示之前最近一次有轨迹的活动：${fallbackActivity.name}（${fallbackActivity.start_date_local}）。`
            : `This activity has no usable GPS route. Showing the most recent earlier mapped activity: ${fallbackActivity.name} (${fallbackActivity.start_date_local}).`}
        </p>
      )}
      <div className="route-map-body">
        {provider === 'offline' ? (
          routes.length > 0 && <RoutePreview routes={routes} />
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}
        {!routes.length && (
          <div className="route-map-empty" role="status">
            {zh
              ? selectedActivity
                ? '这次活动没有 GPS 轨迹'
                : '当前筛选没有 GPS 轨迹'
              : 'No GPS route available'}
          </div>
        )}
      </div>
      <div className="route-map-footer">
        <span role="status" aria-live="polite">
          {fallback && (zh ? '底图不可用，已切换 · ' : 'Fallback · ')}
          {provider === 'offline'
            ? zh
              ? '仅轨迹'
              : 'Routes only'
            : !ready
              ? zh
                ? '正在加载地图…'
                : 'Loading map…'
              : provider === 'carto'
                ? 'CARTO'
                : zh
                  ? '高德地图'
                  : 'AMap'}
        </span>
        {document.fullscreenEnabled && (
          <button
            className="route-map-action ml-auto"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void panelRef.current?.requestFullscreen();
            }}
          >
            {zh ? '切换全屏' : 'Fullscreen'}
          </button>
        )}
        <select
          className="route-map-action"
          aria-label={zh ? '地图来源' : 'Map provider'}
          value={provider}
          onChange={(event) => {
            setReady(false);
            setFallback(false);
            setProvider(event.target.value as Provider);
          }}
        >
          <option value="amap" disabled={!amapKey}>
            {zh ? '高德地图' : 'AMap'}
            {!amapKey && (zh ? '（未配置）' : ' (not configured)')}
          </option>
          <option value="carto">CARTO</option>
          <option value="offline">{zh ? '仅轨迹' : 'Routes only'}</option>
        </select>
      </div>
    </section>
  );
}

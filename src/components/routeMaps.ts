/// <reference types="@amap/amap-jsapi-types" />
/* global AMap */
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import gcoord from 'gcoord';
import { load } from '@amap/amap-jsapi-loader';

export const amapKey = import.meta.env.VITE_AMAP_KEY?.trim();
export type Point = [number, number];
export type Route = { id: number; points: Point[]; color: string };
type Options = {
  container: HTMLDivElement;
  routes: Route[];
  dark: boolean;
  selected: boolean;
  ready: () => void;
  fail: () => void;
};

export function cartoMap({
  container,
  routes,
  dark,
  selected,
  ready,
  fail,
}: Options) {
  const bounds = new maplibregl.LngLatBounds();
  for (const route of routes)
    for (const point of route.points) bounds.extend(point);
  const map = new maplibregl.Map({
    container,
    center: [121.4, 31.2],
    zoom: 10,
    ...(bounds.isEmpty()
      ? {}
      : {
          bounds,
          fitBoundsOptions: { padding: 36, maxZoom: selected ? 16 : 13 },
        }),
    style: {
      version: 8,
      sources: {
        carto: {
          type: 'raster',
          tileSize: 256,
          maxzoom: 19,
          tiles: [
            `https://basemaps.cartocdn.com/${dark ? 'dark_all' : 'light_all'}/{z}/{x}/{y}.png`,
          ],
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        },
        routes: {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: routes.map(({ points, color }) => ({
              type: 'Feature',
              properties: { color },
              geometry: { type: 'LineString', coordinates: points },
            })),
          },
        },
      },
      layers: [
        { id: 'base', type: 'raster', source: 'carto' },
        {
          id: 'routes',
          type: 'line',
          source: 'routes',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': selected ? 3.5 : 2,
            'line-opacity': selected ? 1 : 0.75,
          },
        },
      ],
    },
  });
  let hasTiles = false;
  map.on('sourcedata', (event) => {
    if (event.sourceId === 'carto' && event.tile?.state === 'loaded') {
      hasTiles = true;
      ready();
    }
  });
  // A single cancelled tile during navigation does not mean the whole map failed.
  map.on('error', (event) => {
    if (!('tile' in event)) fail();
  });
  map.on('idle', () => {
    if (!hasTiles) fail();
  });
  map.on('webglcontextlost', fail);
  map.addControl(new maplibregl.NavigationControl());
  map.addControl(new maplibregl.ScaleControl());
  const fit = () => {
    if (!bounds.isEmpty())
      map.fitBounds(bounds, {
        padding: 36,
        maxZoom: selected ? 16 : 13,
        duration: 0,
      });
  };
  const observer = new ResizeObserver(() => {
    map.resize();
    fit();
  });
  observer.observe(container);
  return {
    fit,
    destroy() {
      observer.disconnect();
      map.remove();
    },
  };
}

export function amapMap({
  container,
  routes,
  dark,
  selected,
  ready,
  fail,
}: Options) {
  const serviceHost = import.meta.env.VITE_AMAP_SERVICE_HOST;
  if (serviceHost)
    Object.assign(window, { _AMapSecurityConfig: { serviceHost } });
  let disposed = false;
  let map: AMap.Map | undefined;
  let lines: AMap.Polyline[] = [];
  const fit = () => {
    if (lines.length)
      map?.setFitView(lines, true, [36, 36, 36, 36], selected ? 16 : 13);
  };
  load({
    key: amapKey,
    version: '2.0',
    plugins: ['AMap.ToolBar', 'AMap.Scale'],
  })
    .then(
      (
        api: typeof AMap & {
          ToolBar: new () => AMap.Control;
          Scale: new () => AMap.Control;
        }
      ) => {
        if (disposed) return;
        map = new api.Map(container, {
          mapStyle: dark ? 'amap://styles/dark' : 'amap://styles/normal',
        });
        map.on('complete', ready);
        map.addControl(new api.ToolBar());
        map.addControl(new api.Scale());
        lines = routes.map(
          ({ points, color }) =>
            new api.Polyline({
              path: points.map(
                (point) =>
                  gcoord.transform(
                    [...point] as Point,
                    gcoord.WGS84,
                    gcoord.GCJ02
                  ) as Point
              ),
              strokeColor: color,
              strokeWeight: selected ? 4 : 2,
              strokeOpacity: selected ? 1 : 0.75,
            })
        );
        if (lines.length) map.add(lines);
        fit();
      }
    )
    .catch(() => {
      if (!disposed) fail();
    });
  return {
    fit,
    destroy() {
      disposed = true;
      map?.destroy();
    },
  };
}

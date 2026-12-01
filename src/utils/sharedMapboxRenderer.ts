import * as THREE from 'three';
import type mapboxgl from 'mapbox-gl';

interface SharedRendererEntry {
  renderer: THREE.WebGLRenderer;
  refCount: number;
}

const sharedRenderersByContext = new WeakMap<WebGLRenderingContext, SharedRendererEntry>();

/**
 * Zwraca pojedynczą, współdzieloną instancję THREE.WebGLRenderer dla kontekstu WebGL mapy Mapbox.
 * Eliminuje 8 redundantnych instancji WebGLRenderer (wspólny cache shaderów, mniejszy narzut VRAM i stanu GL).
 */
export function acquireSharedMapboxRenderer(
  canvas: HTMLCanvasElement,
  gl: WebGLRenderingContext
): THREE.WebGLRenderer {
  const existing = sharedRenderersByContext.get(gl);
  if (existing) {
    existing.refCount++;
    return existing.renderer;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.autoClear = false;

  sharedRenderersByContext.set(gl, { renderer, refCount: 1 });
  return renderer;
}

/**
 * Zmniejsza licznik referencji współdzielonego renderera i zwalnia zasoby dopiero przy odmontowaniu ostatniej warstwy.
 */
export function releaseSharedMapboxRenderer(renderer: THREE.WebGLRenderer | null): void {
  if (!renderer) return;
  const gl = renderer.getContext();
  const entry = sharedRenderersByContext.get(gl);
  if (!entry) {
    renderer.dispose();
    return;
  }
  entry.refCount--;
  if (entry.refCount <= 0) {
    sharedRenderersByContext.delete(gl);
    entry.renderer.dispose();
  }
}

/**
 * Bezpieczne wywołanie map.triggerRepaint() z automatyczną pauzą, gdy karta przeglądarki jest ukryta (oszczędność GPU/baterii).
 */
export function requestSafeMapRepaint(map: mapboxgl.Map | null | undefined): void {
  if (!map) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  map.triggerRepaint();
}

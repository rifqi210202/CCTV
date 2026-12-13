import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { isValidGlbBuffer } from '../utils/cctvLogic';

export interface GlbExportResult {
  filename: string;
  byteLength: number;
  meshCount: number;
  triangleCount: number;
  validHeader: boolean;
}

/**
 * Counts total mesh objects and triangles inside a Three.js hierarchy for export telemetry.
 */
export function inspectModelStats(root: THREE.Object3D): {
  meshCount: number;
  triangleCount: number;
} {
  let meshCount = 0;
  let triangleCount = 0;

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount += 1;
      const geo = obj.geometry;
      if (geo.index) {
        triangleCount += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangleCount += Math.floor(geo.attributes.position.count / 3);
      }
    }
  });

  return { meshCount, triangleCount };
}

/**
 * Exports the clean 3D CCTV hardware hierarchy into a binary glTF 2.0 (.glb) file
 * and triggers a browser file download.
 */
export async function exportCctvToGlb(
  root: THREE.Object3D,
  filename = 'cctv-triple-lens-360.glb',
): Promise<GlbExportResult> {
  const exporter = new GLTFExporter();
  const { meshCount, triangleCount } = inspectModelStats(root);

  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter tidak menghasilkan binary ArrayBuffer (.glb).'));
        }
      },
      (err) => {
        reject(err instanceof Error ? err : new Error(String(err)));
      },
      {
        binary: true,
        onlyVisible: true,
        embedImages: true,
      },
    );
  });

  const validHeader = isValidGlbBuffer(buffer);
  if (!validHeader) {
    throw new Error('Header binary GLB tidak valid.');
  }

  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    filename,
    byteLength: buffer.byteLength,
    meshCount,
    triangleCount,
    validHeader,
  };
}

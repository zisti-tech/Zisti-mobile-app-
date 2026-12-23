import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {
  SelectedDocumentFile,
  validateDocumentFile,
} from './onboardingValidation';

export type PickDocumentResult =
  | { ok: true; file: SelectedDocumentFile }
  | { ok: false; cancelled?: boolean; error?: string };

function inferImageMimeType(uri: string, providedMime?: string | null): string {
  if (providedMime) return providedMime;
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export async function pickImageFromLibrary(options?: {
  useCamera?: boolean;
}): Promise<PickDocumentResult> {
  try {
    if (options?.useCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.status !== 'granted') {
        return {
          ok: false,
          error: 'Camera permission is required to take a photograph.',
        };
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: true,
      });
      if (res.canceled || !res.assets?.[0]) {
        return { ok: false, cancelled: true };
      }
      const asset = res.assets[0];
      const file: SelectedDocumentFile = {
        uri: asset.uri,
        name: asset.fileName || `photo_${Date.now()}.jpg`,
        mimeType: inferImageMimeType(asset.uri, asset.mimeType),
        sizeBytes: asset.fileSize ?? 0,
        kind: 'IMAGE',
      };
      const check = validateDocumentFile(file, { allowPdf: false });
      if (!check.valid) return { ok: false, error: check.error };
      return { ok: true, file };
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      return {
        ok: false,
        error: 'Photo library permission is required to select an image.',
      };
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) {
      return { ok: false, cancelled: true };
    }
    const asset = res.assets[0];
    const file: SelectedDocumentFile = {
      uri: asset.uri,
      name: asset.fileName || `image_${Date.now()}.jpg`,
      mimeType: inferImageMimeType(asset.uri, asset.mimeType),
      sizeBytes: asset.fileSize ?? 0,
      kind: 'IMAGE',
    };
    const check = validateDocumentFile(file, { allowPdf: false });
    if (!check.valid) return { ok: false, error: check.error };
    return { ok: true, file };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to select image.',
    };
  }
}

export async function pickDocumentOrImage(options: {
  allowPdf: boolean;
}): Promise<PickDocumentResult> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: options.allowPdf
        ? ['image/*', 'application/pdf']
        : ['image/*'],
      copyToCacheDirectory: false,
      multiple: false,
    });

    if (res.canceled || !res.assets?.[0]) {
      return { ok: false, cancelled: true };
    }

    const asset = res.assets[0];
    const mime = (asset.mimeType || '').toLowerCase();
    const isPdf = mime === 'application/pdf' || asset.name.toLowerCase().endsWith('.pdf');
    const file: SelectedDocumentFile = {
      uri: asset.uri,
      name: asset.name,
      mimeType: mime || (isPdf ? 'application/pdf' : 'image/jpeg'),
      sizeBytes: asset.size ?? 0,
      kind: isPdf ? 'PDF' : 'IMAGE',
    };

    const check = validateDocumentFile(file, { allowPdf: options.allowPdf });
    if (!check.valid) return { ok: false, error: check.error };
    return { ok: true, file };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to select document.',
    };
  }
}

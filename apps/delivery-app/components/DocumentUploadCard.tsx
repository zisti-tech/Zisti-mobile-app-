import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';
import type { SelectedDocumentFile } from '../utils/onboardingValidation';

interface Props {
  title: string;
  subtitle: string;
  required?: boolean;
  file?: SelectedDocumentFile;
  uploadStatus?: 'NOT_SELECTED' | 'PENDING_UPLOAD' | 'UPLOADED' | 'FAILED';
  onSelect: () => void;
  onReplace: () => void;
  onRemove: () => void;
}

export const DocumentUploadCard: React.FC<Props> = ({
  title,
  subtitle,
  required = true,
  file,
  uploadStatus = file ? 'PENDING_UPLOAD' : 'NOT_SELECTED',
  onSelect,
  onReplace,
  onRemove,
}) => {
  const sizeKb = file && file.sizeBytes > 0 ? `${Math.max(1, Math.round(file.sizeBytes / 1024))} KB` : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {title} {required ? <Text style={styles.req}>*</Text> : '(Optional)'}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            uploadStatus === 'UPLOADED'
              ? styles.statusUploaded
              : uploadStatus === 'FAILED'
              ? styles.statusFailed
              : styles.statusPending,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              uploadStatus === 'UPLOADED'
                ? styles.statusTextUploaded
                : uploadStatus === 'FAILED'
                ? styles.statusTextFailed
                : styles.statusTextPending,
            ]}
          >
            {uploadStatus === 'UPLOADED'
              ? 'Uploaded'
              : uploadStatus === 'FAILED'
              ? 'Upload Failed'
              : file
              ? 'Selected'
              : 'Required'}
          </Text>
        </View>
      </View>

      {file ? (
        <View style={styles.previewBox}>
          {file.kind === 'IMAGE' ? (
            <Image source={{ uri: file.uri }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <View style={styles.pdfThumb}>
              <Ionicons name="document-text" size={24} color={COLORS.primary} />
            </View>
          )}
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {file.name}
            </Text>
            <Text style={styles.fileMeta}>
              {file.kind} {sizeKb ? `• ${sizeKb}` : ''}
            </Text>
          </View>
        </View>
      ) : null}

      {file ? (
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.replaceBtn} onPress={onReplace}>
            <Ionicons name="refresh" size={14} color={COLORS.textPrimary} />
            <Text style={styles.replaceText}>Replace</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.removeBtn} onPress={onRemove}>
            <Ionicons name="trash-outline" size={14} color="#DC2626" />
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.selectBtn} onPress={onSelect}>
          <Ionicons name="cloud-upload-outline" size={17} color={COLORS.primary} />
          <Text style={styles.selectBtnText}>Select Document</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  req: { color: COLORS.primary },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPending: { backgroundColor: '#F3F4F6' },
  statusUploaded: { backgroundColor: '#DCFCE7' },
  statusFailed: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 11, fontWeight: '700' },
  statusTextPending: { color: '#4B5563' },
  statusTextUploaded: { color: '#15803D' },
  statusTextFailed: { color: '#B91C1C' },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  thumb: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#E5E7EB' },
  pdfThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  fileMeta: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.primary,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    minHeight: 44,
  },
  selectBtnText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary },
  actionRow: { flexDirection: 'row', gap: 10 },
  replaceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  replaceText: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  removeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  removeText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
});

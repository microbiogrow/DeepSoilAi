import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { SampleCore } from '@/types';

export function CoreCard({
  core,
  index,
  onAddPhoto,
  isUploading,
}: {
  core: SampleCore;
  index: number;
  onAddPhoto: () => void;
  isUploading: boolean;
}) {
  const coords =
    core.latitude != null && core.longitude != null
      ? `${core.latitude.toFixed(5)}, ${core.longitude.toFixed(5)}`
      : 'No GPS';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {core.notes?.trim() || `Sample Core ${index + 1}`}
        </Text>
        <Text style={styles.date}>
          {new Date(core.createdAt).toLocaleString()}
        </Text>
      </View>
      <Text style={styles.coords}>{coords}</Text>
      {core.accuracyM != null && (
        <Text style={styles.meta}>Accuracy: {core.accuracyM.toFixed(1)} m</Text>
      )}
      {core.depthCm != null && (
        <Text style={styles.meta}>Depth: {core.depthCm} cm</Text>
      )}
      {core.coreDiameterCm != null && (
        <Text style={styles.meta}>Diameter: {core.coreDiameterCm} cm</Text>
      )}
      {core.samplePosition && <Text style={styles.meta}>Position: {core.samplePosition}</Text>}
      {core.replicateIndex != null && <Text style={styles.meta}>Replicate: {core.replicateIndex}</Text>}

      {core.media && core.media.length > 0 ? (
        <View style={styles.mediaRow}>
          {core.media.map((media) => (
            <Image
              key={media.id}
              source={{ uri: media.mediaUrl }}
              style={styles.thumb}
              resizeMode="cover"
            />
          ))}
        </View>
      ) : (
        <Text style={styles.emptyMedia}>No core media yet.</Text>
      )}

      <TouchableOpacity
        style={[styles.photoButton, isUploading && styles.disabled]}
        onPress={onAddPhoto}
        disabled={isUploading}
      >
        <Text style={styles.photoButtonText}>
          {isUploading ? 'Uploading...' : 'Add Core Photo'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: { ...typography.bodySmall, color: colors.text, fontWeight: '600', flex: 1 },
  date: { ...typography.caption, color: colors.textMuted },
  coords: { ...typography.bodySmall, color: colors.primaryLight },
  meta: { ...typography.caption, color: colors.textSecondary },
  mediaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  thumb: { width: 72, height: 72, borderRadius: 6, backgroundColor: colors.surfaceVariant },
  emptyMedia: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
  photoButton: {
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  disabled: { opacity: 0.6 },
  photoButtonText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
});

/**
 * AddInventoryItemModal — add a feedstock lot by volume, weight, or pieces.
 * Mirrors the web AddInventoryItemModal but uses RN primitives.
 */

import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useAddInventoryLot } from '@/hooks/useInventory';
import type { InventoryCategory, InventoryMoisture, InventoryReadiness, InventorySource } from '@/types';

interface AddInventoryItemModalProps {
  visible: boolean;
  onClose: () => void;
  onAdded?: () => void;
  defaultCategory?: InventoryCategory;
}

type Mode = 'volume' | 'weight' | 'pieces';

const CATEGORIES: InventoryCategory[] = ['Hi-Nitrogen', 'Greens', 'Woody'];
const SOURCES: InventorySource[] = ['kitchen', 'garden', 'farm', 'purchased', 'other'];
const MOISTURE: InventoryMoisture[] = ['fresh', 'wet', 'dry', 'very_dry'];
const READINESS: InventoryReadiness[] = ['ready', 'needs_dry_down', 'processed'];

const UNIT_OPTIONS: Record<Mode, string[]> = {
  volume: ['bucket', 'L', 'gal'],
  weight: ['kg', 'lb'],
  pieces: ['piece'],
};

const COMMON_MATERIALS: Record<string, InventoryCategory> = {
  'melon rind': 'Greens',
  'salad waste': 'Greens',
  'vegetable scraps': 'Greens',
  'grass clippings': 'Greens',
  'coffee grounds': 'Greens',
  'brown leaves': 'Woody',
  straw: 'Woody',
  'wood chips': 'Woody',
  cardboard: 'Woody',
  'chicken manure': 'Hi-Nitrogen',
  'cow manure': 'Hi-Nitrogen',
  'coffee chaff': 'Hi-Nitrogen',
};

function inferCategory(name: string): InventoryCategory {
  const key = name.trim().toLowerCase();
  return COMMON_MATERIALS[key] ?? 'Greens';
}

export function AddInventoryItemModal({
  visible,
  onClose,
  onAdded,
  defaultCategory,
}: AddInventoryItemModalProps) {
  const addLot = useAddInventoryLot();

  const [mode, setMode] = useState<Mode>('volume');
  const [materialName, setMaterialName] = useState('');
  const [category, setCategory] = useState<InventoryCategory>(defaultCategory ?? 'Greens');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('bucket');
  const [pieceCount, setPieceCount] = useState('');
  const [moisture, setMoisture] = useState<InventoryMoisture>('fresh');
  const [readiness, setReadiness] = useState<InventoryReadiness>('ready');
  const [source, setSource] = useState<InventorySource>('kitchen');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setMode('volume');
    setMaterialName('');
    setCategory(defaultCategory ?? 'Greens');
    setAmount('');
    setUnit('bucket');
    setPieceCount('');
    setMoisture('fresh');
    setReadiness('ready');
    setSource('kitchen');
    setLocation('');
    setNotes('');
    setError(null);
  }

  function changeMode(next: Mode) {
    setMode(next);
    setUnit(UNIT_OPTIONS[next][0]);
    setError(null);
  }

  function handleMaterialNameChange(value: string) {
    setMaterialName(value);
    if (value.trim()) {
      setCategory(inferCategory(value));
    }
  }

  async function handleSubmit() {
    setError(null);

    const trimmedName = materialName.trim();
    if (!trimmedName) {
      setError('Material name is required.');
      return;
    }

    const parsedAmount = Number(amount);
    const parsedPieces = Number(pieceCount);

    if (mode === 'pieces') {
      if (!Number.isFinite(parsedPieces) || parsedPieces <= 0) {
        setError('Enter a positive piece count.');
        return;
      }
    } else {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError('Enter a positive amount.');
        return;
      }
    }

    try {
      const lot = await addLot.mutateAsync({
        material_name: trimmedName,
        material_category: category,
        amount: mode === 'pieces' ? parsedPieces : parsedAmount,
        unit: mode === 'pieces' ? 'piece' : unit.trim(),
        piece_count: mode === 'pieces' ? parsedPieces : null,
        moisture_state: moisture,
        readiness,
        source,
        location: location.trim() || null,
        notes: notes.trim() || null,
      });

      Alert.alert(
        'Added to inventory',
        `${lot.material_name}: ${Number(lot.bucket_equiv ?? 0).toFixed(2)} bucket equivalents.`,
      );
      onAdded?.();
      onClose();
      resetForm();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add inventory item.';
      setError(message);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Add Inventory Item</Text>
            <Text style={styles.subtitle}>
              Enter volume, weight, or piece count. Everything is converted to US 5-gallon bucket equivalents.
            </Text>

            {/* Mode tabs */}
            <View style={styles.modeRow}>
              {(['volume', 'weight', 'pieces'] as Mode[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.modeButton, mode === m && styles.modeButtonActive]}
                  onPress={() => changeMode(m)}
                  disabled={addLot.isPending}
                >
                  <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>
                    {m === 'volume' ? 'Volume' : m === 'weight' ? 'Weight' : 'Pieces'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Material Name *</Text>
              <TextInput
                style={styles.input}
                value={materialName}
                onChangeText={handleMaterialNameChange}
                placeholder="e.g., Melon rind"
                placeholderTextColor={colors.textMuted}
                editable={!addLot.isPending}
                maxLength={100}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Category *</Text>
              <View style={styles.categoryRow}>
                {CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryButton, category === cat && styles.categoryButtonActive]}
                    onPress={() => setCategory(cat)}
                    disabled={addLot.isPending}
                  >
                    <Text style={[styles.categoryText, category === cat && styles.categoryTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>
                {mode === 'pieces' ? 'Piece Count *' : 'Amount *'}
              </Text>
              <TextInput
                style={styles.input}
                value={mode === 'pieces' ? pieceCount : amount}
                onChangeText={mode === 'pieces' ? setPieceCount : setAmount}
                placeholder={mode === 'pieces' ? 'e.g., 3' : 'e.g., 0.25'}
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                editable={!addLot.isPending}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Unit</Text>
              <View style={styles.unitRow}>
                {UNIT_OPTIONS[mode].map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitButton, unit === u && styles.unitButtonActive]}
                    onPress={() => setUnit(u)}
                    disabled={addLot.isPending}
                  >
                    <Text style={[styles.unitText, unit === u && styles.unitTextActive]}>{u}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Source</Text>
              <View style={styles.unitRow}>
                {SOURCES.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.unitButton, source === s && styles.unitButtonActive]}
                    onPress={() => setSource(s)}
                    disabled={addLot.isPending}
                  >
                    <Text style={[styles.unitText, source === s && styles.unitTextActive]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Moisture</Text>
              <View style={styles.unitRow}>
                {MOISTURE.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.unitButton, moisture === m && styles.unitButtonActive]}
                    onPress={() => setMoisture(m)}
                    disabled={addLot.isPending}
                  >
                    <Text style={[styles.unitText, moisture === m && styles.unitTextActive]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Readiness</Text>
              <View style={styles.unitRow}>
                {READINESS.map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.unitButton, readiness === r && styles.unitButtonActive]}
                    onPress={() => setReadiness(r)}
                    disabled={addLot.isPending}
                  >
                    <Text style={[styles.unitText, readiness === r && styles.unitTextActive]}>
                      {r === 'needs_dry_down' ? 'dry-down' : r}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Location</Text>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="e.g., Kitchen bin"
                placeholderTextColor={colors.textMuted}
                editable={!addLot.isPending}
                maxLength={120}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional note"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                editable={!addLot.isPending}
                maxLength={500}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  resetForm();
                  onClose();
                }}
                disabled={addLot.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, addLot.isPending && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={addLot.isPending}
              >
                {addLot.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.saveText}>Add to Inventory</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.black + '55',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '90%',
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  modeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  modeButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modeText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  modeTextActive: {
    color: colors.white,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
    textTransform: 'none',
    letterSpacing: 0,
  },
  input: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    color: colors.text,
  },
  textArea: {
    minHeight: 60,
    paddingTop: spacing.sm + 4,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  categoryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  categoryButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: colors.white,
  },
  unitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  unitButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    backgroundColor: colors.surface,
  },
  unitButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  unitText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  unitTextActive: {
    color: colors.white,
  },
  error: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  cancelText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
});

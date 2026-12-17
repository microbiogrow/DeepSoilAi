/**
 * Compost pile detail screen — full view with charts, turn log, and actions.
 */

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { colors, spacing, typography } from '@/theme';
import {
  usePileDetail,
  usePileRecipe,
  useTemperatureReadings,
  useMoistureReadings,
  useTurns,
  useUpdatePileStage,
  useMarkRecipeComplete,
  useActivatePile,
  useDeletePile,
} from '@/hooks/usePiles';
import {
  AddIngredientModal,
  EditPileModal,
  LogBuildoutModal,
  LogMoistureModal,
  LogTemperatureModal,
  LogTurnModal,
  RecipeSection,
  StageBadge,
  TemperatureChart,
  TurnLogItem,
} from '@/components';
import { PILE_STAGE_LABELS, type PileStage } from '@/types';

const STAGE_ORDER: PileStage[] = [
  'New',
  'Prep',
  'Active',
  'Thermophilic',
  'Mesophilic',
  'Maturation',
  'Finished',
];

function getNextStage(current: PileStage): PileStage | null {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx === -1 || idx >= STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

export default function PileDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showAddIngredient, setShowAddIngredient] = useState(false);
  const [showLogBuildout, setShowLogBuildout] = useState(false);
  const [showLogTemperature, setShowLogTemperature] = useState(false);
  const [showLogMoisture, setShowLogMoisture] = useState(false);
  const [showLogTurn, setShowLogTurn] = useState(false);

  const {
    data: pile,
    isLoading,
    isError,
    error,
    refetch: refetchPile,
  } = usePileDetail(id);

  const recipeQuery = usePileRecipe(id);
  const temperaturesQuery = useTemperatureReadings(id);
  const moisturesQuery = useMoistureReadings(id);
  const turnsQuery = useTurns(id);
  const recipe = recipeQuery.data;
  const recipeLoading = recipeQuery.isLoading;
  const refetchRecipe = recipeQuery.refetch;
  const temperatures = temperaturesQuery.data;
  const moistures = moisturesQuery.data;
  const turns = turnsQuery.data;

  const updateStage = useUpdatePileStage();
  const markRecipeComplete = useMarkRecipeComplete();
  const activatePile = useActivatePile();
  const deletePile = useDeletePile();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchPile(),
        refetchRecipe(),
        temperaturesQuery.refetch(),
        moisturesQuery.refetch(),
        turnsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchPile, refetchRecipe, temperaturesQuery, moisturesQuery, turnsQuery]);

  const handleAdvanceStage = () => {
    if (!pile) return;
    const nextStage = getNextStage(pile.current_stage);
    if (!nextStage) return;

    Alert.alert(
      'Advance Stage',
      `Move pile from "${PILE_STAGE_LABELS[pile.current_stage]}" to "${PILE_STAGE_LABELS[nextStage]}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Advance',
          onPress: () => {
            updateStage.mutate({ id: pile.id, stage: nextStage });
          },
        },
      ],
    );
  };

  const handleActivatePile = () => {
    if (!pile) return;

    if (pile.current_stage !== 'Prep') {
      Alert.alert(
        'Activate Pile',
        `Pile must be in Recipe Prep. Current stage: ${PILE_STAGE_LABELS[pile.current_stage]}.`,
      );
      return;
    }
    if (!pile.is_recipe_complete) {
      Alert.alert('Activate Pile', 'Mark the recipe complete before activating the pile.');
      return;
    }
    if (pile.activation_timestamp) {
      Alert.alert('Activate Pile', 'Pile is already activated.');
      return;
    }

    Alert.alert(
      'Activate Pile',
      'Activate this pile and begin active composting?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Activate',
          onPress: () => {
            activatePile.mutate(pile.id, {
              onSuccess: () => Alert.alert('Pile Activated', 'Active composting has begun.'),
              onError: (err) => {
                Alert.alert(
                  'Error',
                  err instanceof Error ? err.message : 'Failed to activate pile',
                );
              },
            });
          },
        },
      ],
    );
  };

  const handleMarkRecipeComplete = () => {
    if (!pile) return;
    Alert.alert(
      'Mark Recipe Complete',
      'Mark this pile recipe as complete? You can then activate the pile.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Complete',
          onPress: () => {
            markRecipeComplete.mutate(pile.id, {
              onSuccess: () => Alert.alert('Recipe Complete', 'Recipe marked complete.'),
              onError: (err) => {
                Alert.alert(
                  'Error',
                  err instanceof Error ? err.message : 'Failed to mark recipe complete',
                );
              },
            });
          },
        },
      ],
    );
  };

  const handleDelete = () => {
    if (!pile) return;
    Alert.alert(
      'Delete Pile',
      `Are you sure you want to delete "${pile.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deletePile.mutate(pile.id, {
              onSuccess: () => router.back(),
            });
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError || !pile) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load pile</Text>
        <Text style={styles.errorBody}>
          {error instanceof Error ? error.message : 'Pile not found'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetchPile()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const nextStage = getNextStage(pile.current_stage);
  const created = new Date(pile.created_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.name}>{pile.name}</Text>
          <StageBadge stage={pile.current_stage} />
        </View>
        {pile.description ? (
          <Text style={styles.description}>{pile.description}</Text>
        ) : null}
        <Text style={styles.meta}>Created {created}</Text>
        {pile.location ? (
          <Text style={styles.meta}>📍 {pile.location}</Text>
        ) : null}
      </View>

      {/* ── Recipe ─────────────────────────────────────────── */}
      <RecipeSection
        recipe={recipe ?? null}
        isLoading={recipeLoading}
        isRecipeComplete={!!pile.is_recipe_complete}
        onAddIngredient={() => setShowAddIngredient(true)}
        onMarkComplete={handleMarkRecipeComplete}
        isMarkingComplete={markRecipeComplete.isPending}
      />

      {/* ── Actions ───────────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Compost Actions</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionButton} onPress={() => setShowEdit(true)}>
            <Text style={styles.actionText}>Edit Details</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowLogBuildout(true)}
          >
            <Text style={styles.actionText}>Log Buildout</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleActivatePile}
            disabled={activatePile.isPending}
          >
            <Text style={styles.actionText}>Activate</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowLogTemperature(true)}
          >
            <Text style={styles.actionText}>Log Temp</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowLogMoisture(true)}
          >
            <Text style={styles.actionText}>Log Moisture</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowLogTurn(true)}
          >
            <Text style={styles.actionText}>Log Turn</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              const qs = [
                `pileId=${encodeURIComponent(pile.id)}`,
                `pileName=${encodeURIComponent(pile.name)}`,
                'sampleType=compost',
              ].join('&');
              router.push(`/(tabs)/samples/create?${qs}`);
            }}
          >
            <Text style={styles.actionText}>Take Sample</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Recipe & Milestones ─────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recipe &amp; Milestones</Text>
        <View style={styles.milestoneRow}>
          <Text style={styles.milestoneLabel}>Recipe</Text>
          <Text style={styles.milestoneValue}>
            {pile.is_recipe_complete ? 'Complete' : 'In progress'}
          </Text>
        </View>
        <View style={styles.milestoneRow}>
          <Text style={styles.milestoneLabel}>Activated</Text>
          <Text style={styles.milestoneValue}>
            {pile.activation_timestamp
              ? new Date(pile.activation_timestamp).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Not yet activated'}
          </Text>
        </View>
        <View style={styles.milestoneRow}>
          <Text style={styles.milestoneLabel}>Buildout</Text>
          <Text style={styles.milestoneValue}>
            {pile.buildout_timestamp
              ? new Date(pile.buildout_timestamp).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Not yet logged'}
          </Text>
        </View>
      </View>

      {/* ── Stage Progress ─────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Stage Progress</Text>
        <View style={styles.stageFlow}>
          {STAGE_ORDER.map((stage) => {
            const currentIdx = STAGE_ORDER.indexOf(pile.current_stage);
            const stageIdx = STAGE_ORDER.indexOf(stage);
            const isDone = stageIdx < currentIdx;
            const isCurrent = stageIdx === currentIdx;

            return (
              <View key={stage} style={styles.stageDot}>
                <View
                  style={[
                    styles.dot,
                    isDone && styles.dotDone,
                    isCurrent && styles.dotCurrent,
                  ]}
                />
                <Text
                  style={[
                    styles.stageLabel,
                    (isDone || isCurrent) && styles.stageLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {PILE_STAGE_LABELS[stage]}
                </Text>
              </View>
            );
          })}
        </View>

        {nextStage && (
          <TouchableOpacity
            style={styles.advanceButton}
            onPress={handleAdvanceStage}
            disabled={updateStage.isPending}
          >
            {updateStage.isPending ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Text style={styles.advanceButtonText}>
                Advance to {PILE_STAGE_LABELS[nextStage]}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* ── Temperature Chart ──────────────────────────────── */}
      {temperaturesQuery.isError && (
        <Text style={styles.cardBody}>Could not load temperature readings.</Text>
      )}
      {temperatures && temperatures.length > 0 && (
        <TemperatureChart
          readings={temperatures}
          title="Temperature History"
        />
      )}

      {/* ── Moisture Summary ───────────────────────────────── */}
      {moisturesQuery.isError && (
        <Text style={styles.cardBody}>Could not load moisture readings.</Text>
      )}
      {moistures && moistures.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Moisture</Text>
          <Text style={styles.moistureReading}>
            Latest: {moistures[moistures.length - 1].moisture_avg.toFixed(1)}%
          </Text>
          <Text style={styles.cardBody}>{moistures.length} readings total</Text>
        </View>
      )}

      {/* ── Turn Log ───────────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Turn History</Text>
        {turnsQuery.isError ? (
          <Text style={styles.cardBody}>Could not load turn history.</Text>
        ) : turns && turns.length > 0 ? (
          <View style={styles.turnLog}>
            {turns.slice(0, 10).map((turn, idx) => (
              <TurnLogItem key={turn.id} turn={turn} index={idx} />
            ))}
            {turns.length > 10 && (
              <Text style={styles.cardBody}>
                +{turns.length - 10} more turns
              </Text>
            )}
          </View>
        ) : (
          <Text style={styles.cardBody}>No turns recorded yet.</Text>
        )}
      </View>

      {/* ── Turn Coach ──────────────────────────────────────── */}
      {pile.turn_severity && pile.turn_severity !== 'ok' && (
        <View style={styles.coachCard}>
          <Text style={styles.coachTitle}>🔄 Turn Coach</Text>
          <Text style={styles.coachBody}>
            {pile.turn_policy_reason ?? `Turn is ${pile.turn_severity.replace('-', ' ')}`}
          </Text>
          {pile.next_turn_due_at && (
            <Text style={styles.coachMeta}>
              Next turn due:{' '}
              {new Date(pile.next_turn_due_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
          )}
        </View>
      )}

      {/* ── Danger Zone ────────────────────────────────────── */}
      <View style={styles.dangerZone}>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
          disabled={deletePile.isPending}
        >
          <Text style={styles.deleteButtonText}>
            {deletePile.isPending ? 'Deleting...' : 'Delete Pile'}
          </Text>
        </TouchableOpacity>
      </View>

      {showEdit && (
        <EditPileModal pile={pile} onClose={() => setShowEdit(false)} />
      )}

      {showAddIngredient && (
        <AddIngredientModal
          pileId={pile.id}
          recipe={recipe ?? null}
          onClose={() => setShowAddIngredient(false)}
          onSaved={() => {
            refetchRecipe();
            refetchPile();
          }}
        />
      )}

      {showLogBuildout && (
        <LogBuildoutModal
          pileId={pile.id}
          onClose={() => setShowLogBuildout(false)}
          onSaved={() => refetchPile()}
        />
      )}

      {showLogTemperature && (
        <LogTemperatureModal
          pileId={pile.id}
          onClose={() => setShowLogTemperature(false)}
          onSaved={() => refetchPile()}
        />
      )}

      {showLogMoisture && (
        <LogMoistureModal
          pileId={pile.id}
          onClose={() => setShowLogMoisture(false)}
          onSaved={() => refetchPile()}
        />
      )}

      {showLogTurn && (
        <LogTurnModal
          pileId={pile.id}
          onClose={() => setShowLogTurn(false)}
          onSaved={() => refetchPile()}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.error,
  },
  errorBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  retryText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },

  // Header
  header: {
    gap: spacing.xs,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    ...typography.h2,
    color: colors.text,
    flex: 1,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
  },

  // Actions
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  actionText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },

  // Milestones
  milestoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  milestoneLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  milestoneValue: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '600',
  },

  // Card
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    ...typography.label,
    color: colors.textSecondary,
    textTransform: 'none',
    letterSpacing: 0,
    marginBottom: spacing.sm,
  },
  cardBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  moistureReading: {
    ...typography.h3,
    color: colors.text,
  },

  // Stage flow
  stageFlow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  stageDot: {
    alignItems: 'center',
    width: 44,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.border,
  },
  dotDone: {
    backgroundColor: colors.success,
  },
  dotCurrent: {
    backgroundColor: colors.primary,
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  stageLabel: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
    fontSize: 9,
  },
  stageLabelActive: {
    color: colors.text,
    fontWeight: '600',
  },
  advanceButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  advanceButtonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },

  // Turn log
  turnLog: {
    marginTop: spacing.xs,
  },

  // Coach
  coachCard: {
    backgroundColor: colors.secondaryLight + '30',
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  coachTitle: {
    ...typography.label,
    color: colors.text,
    textTransform: 'none',
    letterSpacing: 0,
    marginBottom: spacing.xs,
  },
  coachBody: {
    ...typography.bodySmall,
    color: colors.text,
  },
  coachMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },

  // Danger zone
  dangerZone: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  deleteButtonText: {
    ...typography.body,
    color: colors.error,
    fontWeight: '600',
  },
});

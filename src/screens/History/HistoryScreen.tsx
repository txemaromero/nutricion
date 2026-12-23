import { useNavigation } from '@react-navigation/native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { HistoryRow } from '@/components/HistoryRow';
import { TextField } from '@/components/TextField';
import { ToggleChip } from '@/components/ToggleChip';
import { filterHistory, type HistoryFilter } from '@/domain/history/history';
import { useHistory } from '@/hooks/useHistory';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

const FILTERS: HistoryFilter[] = ['all', 'APTO', 'PRECAUCION', 'NO_RECOMENDADO'];
export const HISTORY_PAGE_SIZE = 20;

/**
 * Historial (RF-4): the user's "portfolio" of safe and not recommended
 * products, filterable by verdict and searchable by name or brand. Pages of
 * 20 are revealed with "Mostrar más" (an explicit button, not only scrolling).
 */
export function HistoryScreen() {
  const navigation = useNavigation();
  const { items, isLoading, isError, showingSavedData, refetch } = useHistory();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(HISTORY_PAGE_SIZE);

  const filtered = useMemo(() => filterHistory(items, filter, query), [items, filter, query]);
  const page = filtered.slice(0, visible);

  const changeFilter = (next: HistoryFilter) => {
    setFilter(next);
    setVisible(HISTORY_PAGE_SIZE);
  };

  const header = (
    <View style={styles.header}>
      <AppText variant="title">{t('history.title')}</AppText>
      {showingSavedData ? <Banner tone="info" message={t('home.savedData')} /> : null}
      <TextField
        label={t('history.search')}
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setVisible(HISTORY_PAGE_SIZE);
        }}
        returnKeyType="search"
        testID="input-history-search"
      />
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <ToggleChip
            key={f}
            label={t(`history.filters.${f}`)}
            selected={filter === f}
            onToggle={() => changeFilter(f)}
            testID={`filter-${f}`}
          />
        ))}
      </View>
      <AppText muted accessibilityLiveRegion="polite" testID="history-total">
        {t('history.total', { count: filtered.length })}
      </AppText>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']} testID="screen-history">
      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loading}
          accessibilityLabel={t('common.loading')}
        />
      ) : isError ? (
        <View style={styles.content}>
          <Banner tone="error" message={t('home.loadError')}>
            <Button title={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
          </Banner>
        </View>
      ) : (
        <FlatList
          data={page}
          keyExtractor={(item) => item.barcode}
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={HISTORY_PAGE_SIZE}
          renderItem={({ item }) => (
            <HistoryRow
              item={item}
              detailed
              onPress={() => navigation.navigate('ProductDetail', { barcode: item.barcode })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={items.length === 0 ? t('home.emptyTitle') : t('history.noResults')}
              testID="history-empty"
            />
          }
          ListFooterComponent={
            filtered.length > visible ? (
              <View style={styles.footer}>
                <AppText muted center testID="history-showing">
                  {t('history.showing', { shown: page.length, total: filtered.length })}
                </AppText>
                <Button
                  title={t('history.loadMore')}
                  variant="secondary"
                  onPress={() => setVisible((v) => v + HISTORY_PAGE_SIZE)}
                  testID="btn-load-more"
                />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.xs },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  loading: { marginTop: spacing.xl },
  footer: { gap: spacing.sm, marginTop: spacing.md },
});

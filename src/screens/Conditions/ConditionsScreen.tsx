import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { CheckboxRow } from '@/components/CheckboxRow';
import { Screen } from '@/components/Screen';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { updateConditions } from '@/data/firebase/usersRepo';
import { useCatalog, SEED_CATALOG } from '@/hooks/useCatalog';
import { t } from '@/i18n';
import { authErrorMessage } from '@/services/auth/authErrors';
import { spacing } from '@/theme';
import type { Condition } from '@/types';

export function selectableSections(conditions: Condition[]) {
  return {
    diseases: conditions.filter((c) => c.type === 'disease'),
    allergies: conditions.filter((c) => c.type === 'allergy' || c.type === 'intolerance'),
  };
}

/**
 * Patologías: the list comes from the `conditions` collection (not hard-coded)
 * with the bundled seed as fallback. Used in onboarding (route Conditions:
 * saving completes the profile) and from Profile (route EditConditions).
 */
export function ConditionsScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const isEdit = route.name === 'EditConditions';
  const user = useCurrentUser();
  const { profile } = useSession();
  const { data = SEED_CATALOG, isPlaceholderData } = useCatalog();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(profile?.conditionIds ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { diseases, allergies } = selectableSections(data.conditions);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateConditions(getFirebase().db, user.uid, [...selected], {
        completeOnboarding: !isEdit,
      });
      if (isEdit && navigation.canGoBack()) navigation.goBack();
      else setBusy(false);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  const renderList = (title: string, items: Condition[], testID: string) => (
    <View style={styles.section} testID={testID}>
      <AppText variant="subtitle" accessibilityRole="header">
        {title}
      </AppText>
      {items.map((c) => (
        <CheckboxRow
          key={c.id}
          label={c.name}
          description={c.description}
          checked={selected.has(c.id)}
          onToggle={() => toggle(c.id)}
          testID={`condition-${c.id}`}
        />
      ))}
    </View>
  );

  return (
    <Screen testID="screen-conditions">
      <AppText variant="title" center>
        {t('conditions.title')}
      </AppText>
      <AppText>{t('conditions.intro')}</AppText>
      {data.fromSeed && !isPlaceholderData ? (
        <Banner tone="info" message={t('conditions.offlineCatalog')} testID="banner-seed-catalog" />
      ) : null}
      {renderList(t('conditions.diseases'), diseases, 'section-diseases')}
      {renderList(t('conditions.allergies'), allergies, 'section-allergies')}
      <AppText muted accessibilityLiveRegion="polite">
        {t('conditions.count', { count: selected.size })}
      </AppText>
      {error ? <Banner tone="error" message={error} /> : null}
      <Button
        title={t('conditions.save')}
        onPress={() => void save()}
        loading={busy}
        testID="btn-save-conditions"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
});

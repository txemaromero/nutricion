import { render, screen } from '@testing-library/react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import { collectA11yIssues, countInteractive } from './a11yAudit';

describe('a11yAudit (the audit itself)', () => {
  it('reports controls without role, without name and unlabeled text fields', async () => {
    await render(
      <View>
        <Pressable onPress={() => undefined} testID="no-role">
          <Text>Guardar</Text>
        </Pressable>
        <Pressable onPress={() => undefined} accessibilityRole="button" testID="no-name" />
        <TextInput testID="no-label" />
      </View>,
    );
    const issues = collectA11yIssues(screen.root as never);
    expect(issues).toEqual([
      expect.stringContaining('missing role: <View testID=no-role'),
      expect.stringContaining('missing accessible name: <View testID=no-name'),
      expect.stringContaining('text field without label: <TextInput testID=no-label'),
    ]);
    expect(countInteractive(screen.root as never)).toBe(2);
  });

  it('accepts labelled controls and ignores hidden subtrees', async () => {
    await render(
      <View>
        <Pressable onPress={() => undefined} accessibilityRole="button">
          <Text>Guardar</Text>
        </Pressable>
        <TextInput accessibilityLabel="Email" />
        <View importantForAccessibility="no-hide-descendants">
          <Pressable onPress={() => undefined} />
        </View>
      </View>,
    );
    expect(collectA11yIssues(screen.root as never)).toEqual([]);
    expect(collectA11yIssues(null)).toEqual([]);
  });
});

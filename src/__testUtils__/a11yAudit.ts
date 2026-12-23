/**
 * Automated accessibility audit of a rendered tree (RNF accesibilidad):
 * every interactive host element must expose a role and an accessible name,
 * and every text field a label, so TalkBack can announce it.
 */
type Node = { type: string; props: Record<string, any>; children: (Node | string)[] } | string;

function textOf(node: Node): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

function describe(node: Exclude<Node, string>): string {
  return `<${node.type} testID=${node.props.testID ?? '?'} text="${textOf(node).slice(0, 40)}">`;
}

export function collectA11yIssues(root: Node | null): string[] {
  const issues: string[] = [];
  const visit = (node: Node) => {
    if (typeof node === 'string') return;
    const p = node.props;
    const hidden =
      p.accessibilityElementsHidden === true ||
      p.importantForAccessibility === 'no-hide-descendants';
    if (hidden) return;

    const interactive = typeof p.onClick === 'function' && p.accessible !== false;
    if (interactive) {
      const role = p.accessibilityRole ?? p.role;
      const name = p.accessibilityLabel ?? p['aria-label'] ?? textOf(node).trim();
      if (!role) issues.push(`missing role: ${describe(node)}`);
      if (!name) issues.push(`missing accessible name: ${describe(node)}`);
    }
    if (node.type === 'TextInput' && !p.accessibilityLabel && !p['aria-label']) {
      issues.push(`text field without label: ${describe(node)}`);
    }
    node.children.forEach(visit);
  };
  if (root) visit(root);
  return issues;
}

/** Number of interactive elements found (guards against auditing an empty tree). */
export function countInteractive(root: Node | null): number {
  let count = 0;
  const visit = (node: Node) => {
    if (typeof node === 'string') return;
    if (typeof node.props.onClick === 'function') count += 1;
    node.children.forEach(visit);
  };
  if (root) visit(root);
  return count;
}

import type { AxeResults, Result } from 'axe-core';

/** WCAG 2.2 levels A and AA: the accessibility level required of the app. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

type AxeWindow = Window & {
  axe?: { run: (context: Document, options: object) => Promise<AxeResults> };
  eval: (source: string) => unknown;
};

function describeViolation(violation: Result): string {
  const nodes = violation.nodes
    .slice(0, 3)
    .map((node) => `    ${node.target.join(' ')}\n      ${node.failureSummary ?? ''}`)
    .join('\n');
  return `- ${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}\n${nodes}`;
}

/**
 * Automatic accessibility audit of the page as it is now, with axe-core.
 * Screens left behind stay in the page but hidden, and axe skips hidden
 * content. Fails with every WCAG A/AA violation found.
 */
export function auditA11y(screen: string): void {
  cy.readFile('node_modules/axe-core/axe.min.js', { log: false }).then((source: string) => {
    cy.window({ log: false }).then((win: AxeWindow) => {
      if (!win.axe) win.eval(source);
      cy.wrap(win.axe!.run(win.document, { runOnly: { type: 'tag', values: WCAG_AA } }), {
        log: false,
        timeout: 30000,
      }).then((results) => {
        const { violations } = results as AxeResults;
        Cypress.log({
          name: 'a11y',
          message: `${screen}: ${violations.length === 0 ? 'sin incidencias' : `${violations.length} incidencias`}`,
        });
        if (violations.length > 0) {
          throw new Error(
            `Accessibility (${screen}): ${violations.length} WCAG A/AA violations\n` +
              violations.map(describeViolation).join('\n'),
          );
        }
      });
    });
  });
}

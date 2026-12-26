import type * as z from 'zod';
import type {Finding, LintRule} from '#core/model/types';
import {
  absoluteDimensionSchema,
  nonEmptyString,
  nonNegativeAbsoluteDimensionSchema,
  opacitySchema,
  patternSpecSchema,
  positiveAbsoluteDimensionSchema,
  typographySchema,
} from '#core/schema/cartography';
import {isCoreColor} from '#core/utils/color';
import {
  exactTokenReference,
  extractTokenReferences,
  isRecord,
  parseReferencePath,
  resolveReferencesDeep,
  resolveTokenValue,
  walkObject,
} from '#core/utils/object';
import {maskMarkdownReferenceLiterals} from '#core/parser/markdown';

const STYLE_GROUPS = ['colors', 'typography', 'widths', 'sizes', 'opacities', 'spacing', 'dashes'] as const;
const DIMENSION_GROUPS = ['widths', 'sizes', 'spacing'] as const;
const ELEMENT_COLOR_PROPERTIES = new Set(['color', 'fillColor', 'strokeColor', 'outlineColor', 'casingColor', 'haloColor']);
/** Resolved-type requirement per element style property (§9.6); colors and dash have dedicated rules. */
const ELEMENT_PROPERTY_TYPES: Record<string, {schema: z.ZodType; label: string}> = {
  strokeWidth: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  outlineWidth: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  casingWidth: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  haloWidth: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  size: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  spacing: {schema: nonNegativeAbsoluteDimensionSchema, label: 'a non-negative absolute dimension'},
  offset: {schema: absoluteDimensionSchema, label: 'an absolute dimension'},
  opacity: {schema: opacitySchema, label: 'an opacity between 0 and 1'},
  fillOpacity: {schema: opacitySchema, label: 'an opacity between 0 and 1'},
  strokeOpacity: {schema: opacitySchema, label: 'an opacity between 0 and 1'},
  typography: {schema: typographySchema, label: 'a valid Typography object'},
  symbol: {schema: nonEmptyString, label: 'a non-empty string'},
  pattern: {schema: patternSpecSchema, label: 'a non-empty pattern value'},
};

/** Resolve a value and, for composite results, every descendant reference; undefined when unresolvable. */
function resolveFinal(root: unknown, value: unknown): unknown {
  const result = resolveTokenValue(root, value);
  if (result.resolved) return resolveReferencesDeep(result.value, root);
}

export const colorTokenRule: LintRule = {
  id: 'color-token',
  severity: 'error',
  scope: 'document',
  description: 'Requires resolved color values to be self-contained CSS Color 4 colors.',
  run({cartography}) {
    const findings: Finding[] = [];
    const examine = (value: unknown, path: string): void => {
      const finalValue = resolveFinal(cartography, value);
      if (typeof finalValue !== 'undefined' && (typeof finalValue !== 'string' || !isCoreColor(finalValue))) {
        findings.push({
          ruleId: this.id,
          severity: this.severity,
          path,
          message: `The resolved color value at "${path}" is not a self-contained CSS Color 4 color.`,
        });
      }
    };
    for (const [key, value] of Object.entries(cartography.colors ?? {})) {
      examine(value, `colors.${key}`);
    }
    for (const [element, value] of Object.entries(cartography.elements ?? {})) {
      if (!isRecord(value)) continue;
      for (const [key, item] of Object.entries(value)) {
        if (ELEMENT_COLOR_PROPERTIES.has(key)) examine(item, `elements.${element}.${key}`);
      }
    }
    return findings;
  },
};

export const knownTokenTypeRule: LintRule = {
  id: 'known-token-type',
  severity: 'error',
  scope: 'document',
  description: 'Requires resolved token values to satisfy the type of the group or field that uses them.',
  run({cartography}) {
    const findings: Finding[] = [];
    const check = (path: string, value: unknown, schema: z.ZodType, label: string): void => {
      const finalValue = resolveFinal(cartography, value);
      if (typeof finalValue !== 'undefined' && !schema.safeParse(finalValue).success) {
        findings.push({
          ruleId: this.id,
          severity: this.severity,
          path,
          message: `The resolved value at "${path}" is not ${label}.`,
        });
      }
    };
    for (const group of DIMENSION_GROUPS) {
      for (const [key, value] of Object.entries(cartography[group] ?? {})) {
        check(`${group}.${key}`, value, nonNegativeAbsoluteDimensionSchema, 'a non-negative absolute dimension');
      }
    }
    for (const [key, value] of Object.entries(cartography.opacities ?? {})) {
      check(`opacities.${key}`, value, opacitySchema, 'an opacity between 0 and 1');
    }
    for (const [key, value] of Object.entries(cartography.typography ?? {})) {
      check(`typography.${key}`, value, typographySchema, 'a valid Typography object');
    }
    for (const [element, value] of Object.entries(cartography.elements ?? {})) {
      if (!isRecord(value)) continue;
      for (const [property, requirement] of Object.entries(ELEMENT_PROPERTY_TYPES)) {
        if (!Object.hasOwn(value, property)) continue;
        check(`elements.${element}.${property}`, value[property], requirement.schema, requirement.label);
      }
    }
    return findings;
  },
};

export const dashPatternRule: LintRule = {
  id: 'dash-pattern',
  severity: 'error',
  scope: 'document',
  description: 'Requires resolved dash patterns to have an even member count, positive absolute dimensions, and one common unit.',
  run({cartography}) {
    const findings: Finding[] = [];
    const check = (value: unknown, path: string): void => {
      const dash = resolveFinal(cartography, value);
      if (
        !Array.isArray(dash) ||
        dash.length < 2 ||
        dash.length % 2 !== 0 ||
        !dash.every((item) => positiveAbsoluteDimensionSchema.safeParse(resolveFinal(cartography, item)).success)
      ) {
        findings.push({
          ruleId: this.id,
          severity: this.severity,
          path,
          message: `The dash pattern at "${path}" must contain an even number of positive absolute dimensions.`,
        });
        return;
      }
      const units = dash.map((item) => {
        const match = /(?:px|pt|mm|cm|in)$/.exec(String(resolveFinal(cartography, item)));
        return match && match[0];
      });
      if (new Set(units).size > 1) {
        findings.push({
          ruleId: this.id,
          severity: this.severity,
          path,
          message: `The dash pattern at "${path}" must use one common unit.`,
        });
      }
    };
    for (const [key, value] of Object.entries(cartography.dashes ?? {})) {
      check(value, `dashes.${key}`);
    }
    for (const [key, element] of Object.entries(cartography.elements ?? {})) {
      if (isRecord(element) && Object.hasOwn(element, 'dash')) check(element.dash, `elements.${key}.dash`);
    }
    return findings;
  },
};

export const unusedTokenRule: LintRule = {
  id: 'unused-token',
  severity: 'info',
  scope: 'document',
  description: 'Notes standard-group tokens that neither prose nor other values reference.',
  run({cartography, parsed}) {
    const references = [
      ...walkObject(cartography).flatMap(({value}) => exactTokenReference(value) ?? []),
      ...extractTokenReferences(maskMarkdownReferenceLiterals(parsed.body)),
    ];
    const referenced = new Set<string>();
    for (const path of references) {
      const [group, token] = parseReferencePath(path) ?? [];
      if (group && group.kind === 'key' && token && token.kind === 'key') referenced.add(`${group.name}.${token.name}`);
    }
    return STYLE_GROUPS.flatMap((group) =>
      Object.keys(cartography[group] ?? {})
        .filter((key) => !referenced.has(`${group}.${key}`))
        .map((key) => ({
          ruleId: this.id,
          severity: this.severity,
          path: `${group}.${key}`,
          message: `The token "${group}.${key}" is not referenced.`,
        })),
    );
  },
};

export const emptyTokenGroupRule: LintRule = {
  id: 'empty-token-group',
  severity: 'info',
  scope: 'document',
  description: 'Notes standard token groups that are present but empty.',
  run({cartography}) {
    return STYLE_GROUPS.filter((group) => isRecord(cartography[group]) && Object.keys(cartography[group]).length === 0).map(
      (group) => ({
        ruleId: this.id,
        severity: this.severity,
        path: group,
        message: `The standard token group "${group}" is empty.`,
      }),
    );
  },
};

export const undocumentedElementRule: LintRule = {
  id: 'undocumented-element',
  severity: 'info',
  scope: 'document',
  description: 'Notes elements that the Map Elements section does not mention.',
  run({cartography, parsed}) {
    const section = parsed.sections.find((item) => item.canonicalHeading === 'Map Elements');
    const body = section ? section.body : '';
    return Object.keys(cartography.elements ?? {})
      .filter((key) => !body.includes(key))
      .map((key) => ({
        ruleId: this.id,
        severity: this.severity,
        path: `elements.${key}`,
        message: `The element "${key}" is not mentioned in the Map Elements section.`,
      }));
  },
};

export const contractSummaryRule: LintRule = {
  id: 'contract-summary',
  severity: 'info',
  scope: 'document',
  description: 'Summarizes loaded token leaves, token groups, and prose sections.',
  run({cartography, parsed}) {
    const active = [...STYLE_GROUPS, 'elements'].filter((group) => isRecord(cartography[group]));
    const leaves = active.reduce(
      (count, group) =>
        count + walkObject(cartography[group]).filter((entry) => !isRecord(entry.value) && !Array.isArray(entry.value)).length,
      0,
    );
    return [{
      ruleId: this.id,
      severity: this.severity,
      message: `Loaded ${leaves} token leaves across ${active.length} token groups and ${parsed.sections.length} prose sections.`,
    }];
  },
};

export const CARTOGRAPHY_RULES: LintRule[] = [
  colorTokenRule,
  knownTokenTypeRule,
  dashPatternRule,
  unusedTokenRule,
  emptyTokenGroupRule,
  undocumentedElementRule,
  contractSummaryRule,
];

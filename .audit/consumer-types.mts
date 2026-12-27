import {lint,diffCartography,type LintReport} from '@mapseekai/cartography.md';
import * as parser from '@mapseekai/cartography.md/parser';
import * as linter from '@mapseekai/cartography.md/linter';
import * as schema from '@mapseekai/cartography.md/schema';
import * as spec from '@mapseekai/cartography.md/spec';

declare const source: string;
const result: LintReport = lint(source);
const alias: LintReport = linter.lint(source);
const valid: boolean = result.valid && alias.valid;
const modified: string[] = diffCartography(source,source).sections.modified;
const parsed = parser.parseCartography(source);
const checked = schema.cartographySchema.safeParse(parsed.rawFrontmatter);
const specification: string = spec.getSpecification();


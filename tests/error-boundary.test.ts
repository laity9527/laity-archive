/**
 * 文件：tests/error-boundary.test.ts
 * 描述：BT-11 React 兜底页契约：锁定 global-error 文档壳、共享兜底、异常信息隔离与键盘可访问性
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 修复评审轮：补齐 error 别名、重试调用可达性、共享模块语义与渲染可达范围
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const ROOT = process.cwd();
const ENTRY_FILES = [
  "src/app/error.tsx",
  "src/app/not-found.tsx",
  "src/app/global-error.tsx",
] as const;
const FORBIDDEN_ERROR_FIELDS = new Set(["message", "stack", "digest"]);

type EntryFile = (typeof ENTRY_FILES)[number];
type JsxTag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function repositoryPath(file: string) {
  return path.resolve(ROOT, file).replaceAll("\\", "/");
}

function parse(file: string) {
  const absolute = repositoryPath(file);
  assert.ok(
    fs.existsSync(absolute),
    `缺少契约要求的文件 ${file}；请先实现该兜底入口，而不是用占位文件绕过测试`,
  );
  return ts.createSourceFile(
    absolute,
    fs.readFileSync(absolute, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function collect<T extends ts.Node>(node: ts.Node, predicate: (value: ts.Node) => value is T): T[] {
  const found: T[] = [];
  const visit = (current: ts.Node) => {
    if (predicate(current)) found.push(current);
    ts.forEachChild(current, visit);
  };
  visit(node);
  return found;
}

function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function tagName(tag: JsxTag) {
  return tag.tagName.getText();
}

function jsxTags(node: ts.Node, name: string): JsxTag[] {
  return collect(
    node,
    (current): current is JsxTag =>
      (ts.isJsxOpeningElement(current) || ts.isJsxSelfClosingElement(current)) &&
      tagName(current) === name,
  );
}

function jsxAttribute(tag: JsxTag, name: string) {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function staticString(expression: ts.Expression | undefined): string | undefined {
  if (!expression) return undefined;
  const value = unwrap(expression);
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) return value.text;
  return undefined;
}

function attributeString(tag: JsxTag, name: string) {
  const initializer = jsxAttribute(tag, name)?.initializer;
  if (!initializer) return undefined;
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression) {
    return staticString(initializer.expression);
  }
  return undefined;
}

function jsxText(node: ts.Node) {
  return collect(node, ts.isJsxText)
    .map((part) => part.text)
    .join("")
    .replace(/\s+/g, " ");
}

function firstDirective(source: ts.SourceFile) {
  const first = source.statements[0];
  return first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression)
    ? first.expression.text
    : undefined;
}

function defaultExport(source: ts.SourceFile) {
  for (const statement of source.statements) {
    const isDefault = ts
      .canHaveModifiers(statement)
      ? ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword)
      : false;
    if (!isDefault) continue;
    if (ts.isFunctionDeclaration(statement) && statement.body) {
      return { declaration: statement, body: statement.body, parameters: statement.parameters };
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const initializer = declaration.initializer && unwrap(declaration.initializer);
        if (
          initializer &&
          (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
        ) {
          return { declaration, body: initializer.body, parameters: initializer.parameters };
        }
      }
    }
  }
  assert.fail(`${source.fileName} 缺少默认导出的 React 兜底组件`);
}

function retryContract(component: ReturnType<typeof defaultExport>) {
  const source = component.declaration.getSourceFile();
  const parameter = component.parameters[0];
  assert.ok(parameter, "兜底组件必须接收属性对象");
  if (ts.isIdentifier(parameter.name)) {
    const type = propertyType(parameter.type, "retry", source);
    assert.ok(type, "兜底组件属性类型必须声明 retry");
    return { name: parameter.name, prop: "retry", type };
  }
  assert.ok(ts.isObjectBindingPattern(parameter.name), "兜底组件必须接收属性对象");
  const binding = parameter.name.elements.find(
    (element) =>
      !ts.isOmittedExpression(element) && propertyNameText(element.propertyName ?? element.name) === "retry",
  );
  assert.ok(binding, "兜底组件缺少 retry 属性");
  return {
    name: binding.name,
    prop: "retry",
    type: propertyType(parameter.type, "retry", source),
  };
}

function propertyType(type: ts.TypeNode | undefined, property: string, source: ts.SourceFile) {
  const resolved = resolveTypeAlias(type, source);
  if (resolved && ts.isTypeLiteralNode(resolved)) {
    return resolved.members.find(
      (candidate): candidate is ts.PropertySignature =>
        ts.isPropertySignature(candidate) && propertyNameText(candidate.name) === property,
    )?.type;
  }
  if (!resolved || !ts.isTypeReferenceNode(resolved)) return undefined;
  const declaration = source.statements.find(
    (statement): statement is ts.InterfaceDeclaration =>
      ts.isInterfaceDeclaration(statement) &&
      statement.name.text === resolved.typeName.getText(source),
  );
  return declaration?.members.find(
    (candidate): candidate is ts.PropertySignature =>
      ts.isPropertySignature(candidate) && propertyNameText(candidate.name) === property,
  )?.type;
}

function isObjectPropsType(type: ts.TypeNode | undefined, source: ts.SourceFile) {
  const resolved = resolveTypeAlias(type, source);
  if (resolved && ts.isTypeLiteralNode(resolved)) return true;
  if (!resolved || !ts.isTypeReferenceNode(resolved)) return false;
  const name = resolved.typeName.getText(source);
  return /(?:Props|Properties)$/.test(name) || source.statements.some(
    (statement) => ts.isInterfaceDeclaration(statement) && statement.name.text === name,
  );
}

function resolveTypeAlias(type: ts.TypeNode | undefined, source: ts.SourceFile): ts.TypeNode | undefined {
  const current = unwrapType(type);
  if (!current || !ts.isTypeReferenceNode(current)) return current;
  const alias = source.statements.find(
    (statement): statement is ts.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(statement) && statement.name.text === current.typeName.getText(source),
  );
  return alias ? resolveTypeAlias(alias.type, source) : current;
}

function unwrapType(type: ts.TypeNode | undefined): ts.TypeNode | undefined {
  let current = type;
  while (
    current &&
    (ts.isParenthesizedTypeNode(current) ||
      ts.isTypeOperatorNode(current) ||
      ts.isOptionalTypeNode(current) ||
      ts.isRestTypeNode(current))
  ) {
    current = current.type;
  }
  return current;
}

function isRetryType(type: ts.TypeNode | undefined, source: ts.SourceFile) {
  const resolved = resolveTypeAlias(type, source);
  if (!resolved || !ts.isFunctionTypeNode(resolved)) return false;
  return resolved.parameters.length === 0 && resolved.type.kind === ts.SyntaxKind.VoidKeyword;
}

function propertyNameText(name: ts.PropertyName | ts.BindingName) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  if (ts.isComputedPropertyName(name)) return staticString(name.expression);
  return undefined;
}

function isNegativeOne(expression: ts.Expression | undefined) {
  if (!expression) return false;
  const value = unwrap(expression);
  return (
    ts.isPrefixUnaryExpression(value) &&
    value.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(value.operand) &&
    value.operand.text === "1"
  );
}

function callName(call: ts.CallExpression) {
  return call.expression.getText().replace(/\s+/g, "");
}

function resolveImport(fromFile: string, specifier: string) {
  let base: string;
  if (specifier.startsWith("@/")) {
    base = repositoryPath(`src/${specifier.slice(2)}`);
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(repositoryPath(fromFile)), specifier).replaceAll("\\", "/");
  } else {
    return undefined;
  }
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

interface UsedImport {
  module: string;
  names: string[];
}

interface ImportBinding extends UsedImport {
  local: string;
  imported: string;
  namespace: boolean;
}

interface ComponentDefinition {
  name: string;
  declaration: ts.FunctionDeclaration | ts.VariableDeclaration;
  body: ts.ConciseBody;
  parameters: readonly ts.ParameterDeclaration[];
}

interface RenderScope {
  source: ts.SourceFile;
  component: ComponentDefinition;
}

function usedInternalImports(source: ts.SourceFile, scope: ts.Node): UsedImport[] {
  const identifiers = new Set(
    collect(scope, ts.isIdentifier).map((identifier) => identifier.text),
  );
  return importBindings(source)
    .filter((binding) => identifiers.has(binding.local))
    .map(({ module, names }) => ({ module, names }));
}

function importBindings(source: ts.SourceFile): ImportBinding[] {
  return source.statements.flatMap((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return [];
    const modulePath = resolveImport(source.fileName, statement.moduleSpecifier.text);
    if (!modulePath || !modulePath.includes("/src/") || modulePath.includes("/src/app/")) return [];
    const clause = statement.importClause;
    if (!clause) return [];
    const bindings: ImportBinding[] = [];
    if (clause.name) {
      bindings.push({
        module: modulePath,
        local: clause.name.text,
        imported: "default",
        namespace: false,
        names: [clause.name.text],
      });
    }
    const named = clause.namedBindings;
    if (named && ts.isNamespaceImport(named)) {
      bindings.push({
        module: modulePath,
        local: named.name.text,
        imported: "*",
        namespace: true,
        names: [named.name.text],
      });
    }
    if (named && ts.isNamedImports(named)) {
      bindings.push(
        ...named.elements.map((element) => ({
          module: modulePath,
          local: element.name.text,
          imported: (element.propertyName ?? element.name).text,
          namespace: false,
          names: [element.name.text],
        })),
      );
    }
    return bindings;
  });
}

function componentDefinitions(source: ts.SourceFile) {
  const definitions = new Map<string, ComponentDefinition>();
  for (const statement of source.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name &&
      /^[A-Z]/.test(statement.name.text) &&
      statement.body
    ) {
      definitions.set(statement.name.text, {
        name: statement.name.text,
        declaration: statement,
        body: statement.body,
        parameters: statement.parameters,
      });
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || !/^[A-Z]/.test(declaration.name.text)) continue;
        const initializer = declaration.initializer && unwrap(declaration.initializer);
        if (
          initializer &&
          (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
        ) {
          definitions.set(declaration.name.text, {
            name: declaration.name.text,
            declaration,
            body: initializer.body,
            parameters: initializer.parameters,
          });
        }
      }
    }
  }
  return definitions;
}

function resolveJsxComponent(source: ts.SourceFile, name: string): ComponentDefinition | undefined {
  if (name === "React.Fragment" || name === "Fragment") return undefined;
  const local = componentDefinitions(source).get(name);
  if (local) return local;
  const [head, ...property] = name.split(".");
  const binding = importBindings(source).find((candidate) => candidate.local === head);
  if (!binding || property.length > 1) return undefined;
  if (!binding.namespace && property.length > 0) return undefined;
  const imported = binding.namespace ? property[0] : binding.imported;
  if (!imported) return undefined;
  const importedSource = parse(binding.module);
  if (imported === "default") {
    const exported = defaultExport(importedSource);
    return {
      name,
      declaration: exported.declaration,
      body: exported.body,
      parameters: exported.parameters,
    };
  }
  return componentDefinitions(importedSource).get(imported);
}

function defaultComponent(source: ts.SourceFile): ComponentDefinition {
  const exported = defaultExport(source);
  const name = exported.declaration.name;
  return {
    ...exported,
    name: name && ts.isIdentifier(name) ? name.text : "default",
  };
}

function reachableRenderScopes(entry: EntryFile): RenderScope[] {
  const scopes: RenderScope[] = [];
  const seen = new Set<string>();
  const visit = (source: ts.SourceFile, component: ComponentDefinition) => {
    const key = `${source.fileName}:${component.name}`;
    if (seen.has(key)) return;
    seen.add(key);
    scopes.push({ source, component });
    for (const tag of allJsxTags(component.body)) {
      const name = tagName(tag);
      if (!/^[A-Z]/.test(name)) continue;
      const child = resolveJsxComponent(source, name);
      if (child) visit(child.declaration.getSourceFile(), child);
    }
  };
  const source = parse(entry);
  visit(source, defaultComponent(source));
  return scopes;
}

function isErrorExpression(expression: ts.Expression, aliases: Set<string>, owners: Set<string>) {
  const value = unwrap(expression);
  return (
    (ts.isIdentifier(value) && aliases.has(value.text)) ||
    (ts.isPropertyAccessExpression(value) &&
      value.name.text === "error" &&
      ts.isIdentifier(value.expression) &&
      owners.has(value.expression.text)) ||
    (ts.isElementAccessExpression(value) &&
      value.argumentExpression !== undefined &&
      staticString(value.argumentExpression) === "error" &&
      ts.isIdentifier(value.expression) &&
      owners.has(value.expression.text))
  );
}

function errorAliases(source: ts.SourceFile, scope: ts.Node) {
  const aliases = new Set(["error"]);
  const owners = new Set(["error"]);
  for (const fn of collect(
    scope,
    (node): node is ts.FunctionLikeDeclaration => ts.isFunctionLike(node),
  )) {
    for (const parameter of fn.parameters) {
      if (ts.isObjectBindingPattern(parameter.name)) {
        for (const element of parameter.name.elements) {
          if (
            !ts.isOmittedExpression(element) &&
            propertyNameText(element.propertyName ?? element.name) === "error" &&
            ts.isIdentifier(element.name)
          ) {
            aliases.add(element.name.text);
          }
        }
      } else if (ts.isIdentifier(parameter.name) && isObjectPropsType(parameter.type, source)) {
        owners.add(parameter.name.text);
      }
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const declaration of collect(scope, ts.isVariableDeclaration)) {
      if (!declaration.initializer) continue;
      if (
        ts.isIdentifier(declaration.name) &&
        isErrorExpression(declaration.initializer, aliases, owners) &&
        !aliases.has(declaration.name.text)
      ) {
        aliases.add(declaration.name.text);
        changed = true;
      }
      if (ts.isObjectBindingPattern(declaration.name)) {
        const initializer = unwrap(declaration.initializer);
        const fromProps =
          ts.isIdentifier(initializer) && owners.has(initializer.text);
        if (fromProps || isErrorExpression(declaration.initializer, aliases, owners)) {
          for (const element of declaration.name.elements) {
            if (
              !ts.isOmittedExpression(element) &&
              propertyNameText(element.propertyName ?? element.name) === "error" &&
              ts.isIdentifier(element.name) &&
              !aliases.has(element.name.text)
            ) {
              aliases.add(element.name.text);
              changed = true;
            }
          }
        }
      }
    }
  }
  return { aliases, owners };
}

function forbiddenBindingFields(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) {
    const field = name.text;
    return FORBIDDEN_ERROR_FIELDS.has(field) ? [field] : [];
  }
  return name.elements.flatMap((element) => {
    if (ts.isOmittedExpression(element)) return [];
    const field = propertyNameText(element.propertyName ?? element.name);
    const nested = ts.isObjectBindingPattern(element.name) || ts.isArrayBindingPattern(element.name)
      ? forbiddenBindingFields(element.name)
      : [];
    return [
      ...(field && FORBIDDEN_ERROR_FIELDS.has(field) ? [field] : []),
      ...nested,
    ];
  });
}

function forbiddenErrorReads(source: ts.SourceFile, scope: ts.Node) {
  const { aliases, owners } = errorAliases(source, scope);
  const violations: string[] = [];
  const location = (node: ts.Node) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    return `${path.relative(ROOT, source.fileName).replaceAll("\\", "/")}:${line + 1}`;
  };

  for (const access of collect(scope, ts.isPropertyAccessExpression)) {
    if (
      FORBIDDEN_ERROR_FIELDS.has(access.name.text) &&
      ((ts.isIdentifier(access.expression) && aliases.has(access.expression.text)) ||
        isErrorExpression(access.expression, aliases, owners))
    ) {
      violations.push(`${location(access)} 读取 ${access.getText(source)}`);
    }
  }
  for (const access of collect(scope, ts.isElementAccessExpression)) {
    const field = access.argumentExpression && staticString(access.argumentExpression);
    if (
      field &&
      FORBIDDEN_ERROR_FIELDS.has(field) &&
      ((ts.isIdentifier(access.expression) && aliases.has(access.expression.text)) ||
        isErrorExpression(access.expression, aliases, owners))
    ) {
      violations.push(`${location(access)} 读取 ${access.getText(source)}`);
    }
  }
  for (const pattern of collect(scope, ts.isObjectBindingPattern)) {
    const owner = pattern.parent;
    const fromErrorAlias =
      ts.isVariableDeclaration(owner) &&
      owner.initializer !== undefined &&
      isErrorExpression(owner.initializer, aliases, owners);
    const initializer = ts.isVariableDeclaration(owner) ? owner.initializer : undefined;
    const fromProps =
      ts.isVariableDeclaration(owner) &&
      initializer !== undefined &&
      ts.isIdentifier(unwrap(initializer)) &&
      owners.has((unwrap(initializer) as ts.Identifier).text);
    const fromNestedError =
      ts.isBindingElement(owner) &&
      owner.propertyName !== undefined &&
      propertyNameText(owner.propertyName) === "error" &&
      owner.name === pattern;
    if (!fromErrorAlias && !fromProps && !fromNestedError) continue;
    for (const element of pattern.elements) {
      if (ts.isOmittedExpression(element)) continue;
      const field = propertyNameText(element.propertyName ?? element.name);
      if (fromErrorAlias) {
        for (const forbidden of forbiddenBindingFields(element.name)) {
          violations.push(`${location(element)} 从 error 解构 ${forbidden}`);
        }
      } else if (field === "error") {
        for (const forbidden of forbiddenBindingFields(element.name)) {
          violations.push(`${location(element)} 从 error 解构 ${forbidden}`);
        }
      }
    }
  }
  for (const assignment of collect(scope, ts.isBinaryExpression)) {
    if (assignment.operatorToken.kind !== ts.SyntaxKind.EqualsToken) continue;
    const left = unwrap(assignment.left);
    const right = unwrap(assignment.right);
    if (!ts.isObjectLiteralExpression(left) || !ts.isIdentifier(right) || !aliases.has(right.text)) continue;
    for (const property of left.properties) {
      if (ts.isShorthandPropertyAssignment(property) && FORBIDDEN_ERROR_FIELDS.has(property.name.text)) {
        violations.push(`${location(property)} 从 error 赋值解构 ${property.name.text}`);
      }
      if (
        ts.isPropertyAssignment(property) &&
        FORBIDDEN_ERROR_FIELDS.has(propertyNameText(property.name) ?? "")
      ) {
        violations.push(`${location(property)} 从 error 赋值解构异常字段`);
      }
    }
  }
  return violations;
}

function isFallbackOrBrandImport(module: string, name: string) {
  return /(?:fallback|brand)/i.test(module) || /(?:fallback|brand)/i.test(name);
}

function mainTags(scopes: RenderScope[]) {
  return scopes.flatMap(({ component }) =>
    jsxTags(component.body, "main").filter((tag) => attributeString(tag, "id") === "main"),
  );
}

function roleAlertTags(scopes: RenderScope[]) {
  return scopes.flatMap(({ component }) =>
    collect(
      component.body,
      (node): node is JsxTag =>
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        attributeString(node, "role") === "alert",
    ),
  );
}

function hasMountFocus(scopes: RenderScope[]) {
  for (const { source, component } of scopes) {
    const mains = jsxTags(component.body, "main").filter((tag) => attributeString(tag, "id") === "main");
    const refs = new Set<string>();
    for (const declaration of collect(component.body, ts.isVariableDeclaration)) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      const initializer = unwrap(declaration.initializer);
      if (ts.isCallExpression(initializer) && /(?:^|\.)useRef$/.test(callName(initializer))) {
        refs.add(declaration.name.text);
      }
    }
    const mainRefs = mains.flatMap((main) => {
      const ref = jsxAttribute(main, "ref")?.initializer;
      return ref && ts.isJsxExpression(ref) && ref.expression && ts.isIdentifier(ref.expression)
        ? [ref.expression.text]
        : [];
    });
    if (mainRefs.length === 0) continue;

    for (const effect of collect(component.body, ts.isCallExpression).filter(
      (call) => /(?:^|\.)useEffect$/.test(callName(call)) && call.arguments[0],
    )) {
      const callback = unwrap(effect.arguments[0]);
      if (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback)) continue;
      const dependencies = effect.arguments[1] && unwrap(effect.arguments[1]);
      if (!dependencies || !ts.isArrayLiteralExpression(dependencies) || dependencies.elements.length !== 0) continue;
      const focuses = collect(callback.body, ts.isCallExpression).filter((call) => {
        if (!ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== "focus") return false;
        const receiver = call.expression.expression.getText(source);
        return mainRefs.some(
          (ref) => refs.has(ref) && (receiver === ref || receiver.startsWith(`${ref}.`)),
        );
      });
      if (focuses.length > 0) return true;
    }
  }
  return false;
}

function hasHomeLink(scopes: RenderScope[]) {
  return scopes.some(({ component }) =>
    collect(
      component.body,
      (node): node is JsxTag =>
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        ["a", "Link"].includes(tagName(node)) &&
        attributeString(node, "href") === "/",
    ).length > 0,
  );
}

function allJsxTags(node: ts.Node): JsxTag[] {
  return collect(
    node,
    (current): current is JsxTag =>
      ts.isJsxOpeningElement(current) || ts.isJsxSelfClosingElement(current),
  );
}

function callTarget(call: ts.CallExpression) {
  const target = unwrap(call.expression);
  if (ts.isIdentifier(target)) return target.text;
  if (ts.isPropertyAccessExpression(target)) return target.getText().replace(/\s+/g, "");
  return undefined;
}

function invokesKnownCallable(node: ts.Node, callableNames: Set<string>) {
  return collect(node, ts.isCallExpression).some((call) => {
    const target = callTarget(call);
    return target !== undefined && callableNames.has(target);
  });
}

function parameterCallablePaths(component: ComponentDefinition, fields: Set<string>) {
  const paths = new Set<string>();
  const parameter = component.parameters[0];
  if (!parameter) return paths;
  if (ts.isIdentifier(parameter.name)) {
    for (const field of fields) paths.add(`${parameter.name.text}.${field}`);
  } else if (ts.isObjectBindingPattern(parameter.name)) {
    for (const element of parameter.name.elements) {
      if (
        !ts.isOmittedExpression(element) &&
        ts.isIdentifier(element.name) &&
        fields.has(propertyNameText(element.propertyName ?? element.name) ?? "")
      ) {
        paths.add(element.name.text);
      }
    }
  }
  return paths;
}

function attributeValuePaths(
  expression: ts.Expression,
  callableNames: Set<string>,
): string[] {
  const value = unwrap(expression);
  if (ts.isIdentifier(value) && callableNames.has(value.text)) return [value.text];
  if (ts.isPropertyAccessExpression(value)) {
    const name = value.getText().replace(/\s+/g, "");
    if (callableNames.has(name)) return [name];
  }
  if (
    (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) &&
    invokesKnownCallable(value.body, callableNames)
  ) {
    return ["callback"];
  }
  return [];
}

function hasWiredRetryButton(entry: EntryFile, retryName: string) {
  const entrySource = parse(entry);
  const entryComponent = defaultComponent(entrySource);
  const states = new Map<string, Set<string>>();
  const queue: RenderScope[] = [];
  const enqueue = (scope: RenderScope, callableNames: Set<string>) => {
    const key = `${scope.source.fileName}:${scope.component.name}`;
    const state = states.get(key) ?? new Set<string>();
    let changed = false;
    for (const name of callableNames) {
      if (!state.has(name)) {
        state.add(name);
        changed = true;
      }
    }
    if (changed || !states.has(key)) {
      states.set(key, state);
      queue.push(scope);
    }
  };
  enqueue({ source: entrySource, component: entryComponent }, new Set([retryName]));

  for (let index = 0; index < queue.length; index += 1) {
    const { source, component } = queue[index];
    const callableNames = states.get(`${source.fileName}:${component.name}`)!;
    let changed = true;
    while (changed) {
      changed = false;
      for (const declaration of collect(component.body, ts.isVariableDeclaration)) {
        if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
        const initializer = unwrap(declaration.initializer);
        const isCallableReference =
          ts.isIdentifier(initializer) && callableNames.has(initializer.text);
        const isCallableDefinition =
          (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) &&
          invokesKnownCallable(initializer.body, callableNames);
        if ((isCallableReference || isCallableDefinition) && !callableNames.has(declaration.name.text)) {
          callableNames.add(declaration.name.text);
          changed = true;
        }
      }
      for (const declaration of collect(component.body, ts.isFunctionDeclaration)) {
        if (
          declaration.name &&
          declaration.body &&
          invokesKnownCallable(declaration.body, callableNames) &&
          !callableNames.has(declaration.name.text)
        ) {
          callableNames.add(declaration.name.text);
          changed = true;
        }
      }
    }

    for (const jsxTag of allJsxTags(component.body)) {
      const name = tagName(jsxTag);
      if (name === "button") {
        const buttonName = jsxText(jsxTag.parent);
        const ariaLabel = attributeString(jsxTag, "aria-label") ?? "";
        const click = jsxAttribute(jsxTag, "onClick")?.initializer;
        if (
          attributeString(jsxTag, "type") === "button" &&
          `${buttonName} ${ariaLabel}`.includes("重试") &&
          click &&
          ts.isJsxExpression(click) &&
          click.expression &&
          (attributeValuePaths(click.expression, callableNames).length > 0 ||
            invokesKnownCallable(click.expression, callableNames))
        ) {
          return true;
        }
        continue;
      }
      if (!/^[A-Z]/.test(name)) continue;
      const child = resolveJsxComponent(source, name);
      if (!child) continue;
      const fields = new Set<string>();
      for (const attribute of jsxTag.attributes.properties) {
        if (!ts.isJsxAttribute(attribute) || !attribute.initializer) continue;
        if (!ts.isJsxExpression(attribute.initializer) || !attribute.initializer.expression) continue;
        if (attributeValuePaths(attribute.initializer.expression, callableNames).length > 0) {
          fields.add(attribute.name.getText());
        }
      }
      if (fields.size > 0) {
        enqueue(
          { source: child.declaration.getSourceFile(), component: child },
          parameterCallablePaths(child, fields),
        );
      }
    }
  }
  return false;
}

test("global-error 存在、首条指令为 use client，并默认导出 GlobalError", () => {
  const source = parse("src/app/global-error.tsx");
  assert.equal(firstDirective(source), "use client", "global-error 的首条指令必须是 \"use client\"");
  const component = defaultExport(source);
  assert.ok(
    ts.isFunctionDeclaration(component.declaration) && component.declaration.name?.text === "GlobalError",
    "默认导出函数必须命名为 GlobalError",
  );
});

test("GlobalError 接收 retry: () => void", () => {
  const component = defaultExport(parse("src/app/global-error.tsx"));
  const retry = retryContract(component);
  assert.ok(isRetryType(retry.type, component.declaration.getSourceFile()), "retry 类型必须是 () -> void（可直接声明或使用函数类型别名）");
});

test("GlobalError 自己输出 html/body/React title，重试按钮调用 retry", () => {
  const component = defaultExport(parse("src/app/global-error.tsx"));
  const body = component.body;
  for (const tag of ["html", "body", "title"]) {
    assert.equal(jsxTags(body, tag).length, 1, `GlobalError 必须自己输出唯一 <${tag}>`);
  }
  const title = jsxTags(body, "title")[0].parent;
  assert.ok(
    title &&
      ts.isJsxElement(title) &&
      title.children.some(
        (child) =>
          (ts.isJsxText(child) && child.text.trim()) ||
          (ts.isJsxExpression(child) && child.expression !== undefined),
      ),
    "React <title> 必须有标题内容",
  );
  const retry = retryContract(component);
  const retryName = ts.isIdentifier(retry.name) ? retry.name.text : `${retry.name.getText()}.${retry.prop}`;
  assert.ok(
    hasWiredRetryButton("src/app/global-error.tsx", retryName),
    "GlobalError 的重试按钮必须通过 props 或事件处理器调用 retry",
  );
});

test("error/not-found/global-error 都引用同一共享 Fallback UI 或品牌常量", () => {
  const sharedByEntry = ENTRY_FILES.map((file) => {
    const source = parse(file);
    const { body } = defaultExport(source);
    return usedInternalImports(source, body).filter((item) =>
      item.names.some((name) => isFallbackOrBrandImport(item.module, name)),
    );
  });
  for (let index = 0; index < ENTRY_FILES.length; index += 1) {
    assert.ok(
      sharedByEntry[index].length > 0,
      `${ENTRY_FILES[index]} 必须在渲染中使用共享 Fallback UI 或共享品牌常量`,
    );
  }
  const sharedModules = sharedByEntry.map((imports) => new Set(imports.map((item) => item.module)));
  const common = [...sharedModules[0]].filter(
    (module) => sharedModules.slice(1).every((modules) => modules.has(module)),
  );
  assert.ok(common.length > 0, "三个兜底入口必须复用至少同一个共享模块，不能各自复制一套品牌/UI");
});

test("兜底入口及可达共享组件不读取或解构 error.message/stack/digest", () => {
  const violations = ENTRY_FILES.flatMap((entry) =>
    reachableRenderScopes(entry).flatMap(({ source, component }) =>
      forbiddenErrorReads(source, component.body),
    ),
  );
  assert.deepEqual(violations, [], `异常细节不得进入兜底 UI：\n${violations.join("\n")}`);
});

test("每个兜底入口只渲染一个 h1；error/global 提供首页，not-found 保持两个内容出口", () => {
  for (const entry of ENTRY_FILES) {
    const scopes = reachableRenderScopes(entry);
    const headings = scopes.reduce(
      (total, { component }) => total + jsxTags(component.body, "h1").length,
      0,
    );
    assert.equal(headings, 1, `${entry} 的完整兜底渲染树必须只有一个 h1，当前为 ${headings}`);
    if (entry === "src/app/not-found.tsx") {
      const fallback = jsxTags(defaultExport(parse(entry)).body, "FallbackPage")[0];
      const showHome = jsxAttribute(fallback, "showHome")?.initializer;
      assert.ok(
        showHome &&
          ts.isJsxExpression(showHome) &&
          showHome.expression?.kind === ts.SyntaxKind.FalseKeyword,
        "not-found 必须关闭首页出口，保持日志/作品两个内容入口与原文案一致",
      );
      continue;
    }
    assert.ok(hasHomeLink(scopes), `${entry} 必须提供 href="/" 的首页出口`);
  }
});

test("每个兜底入口的 main#main 都具有 tabIndex={-1}", () => {
  for (const entry of ENTRY_FILES) {
    const mains = mainTags(reachableRenderScopes(entry));
    assert.equal(mains.length, 1, `${entry} 必须只有一个 main#main`);
    const initializer = jsxAttribute(mains[0], "tabIndex")?.initializer;
    assert.ok(
      initializer &&
        ts.isJsxExpression(initializer) &&
        initializer.expression &&
        isNegativeOne(initializer.expression),
      `${entry} 的 main#main 必须显式设置 tabIndex={-1}`,
    );
  }
});

test("error/global-error 的挂载聚焦与 role=alert 可由自身或共享兜底完成", () => {
  for (const entry of ["src/app/error.tsx", "src/app/global-error.tsx"] as const) {
    const scopes = reachableRenderScopes(entry);
    assert.ok(hasMountFocus(scopes), `${entry} 必须在空依赖 useEffect 中聚焦 main#main`);
    assert.ok(roleAlertTags(scopes).length > 0, `${entry} 的兜底渲染树必须提供 role="alert"`);
  }
});

test("error 使用 retry 并提供可调用的重试按钮", () => {
  const component = defaultExport(parse("src/app/error.tsx"));
  const retry = retryContract(component);
  const retryName = ts.isIdentifier(retry.name) ? retry.name.text : `${retry.name.getText()}.${retry.prop}`;
  assert.ok(
    hasWiredRetryButton("src/app/error.tsx", retryName),
    "error 重试按钮必须通过 props 或事件处理器调用 retry，不得继续使用旧 reset 契约",
  );
});

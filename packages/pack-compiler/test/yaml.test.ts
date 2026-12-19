// Pruebas del parser YAML propio del subconjunto v0.1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseYaml, YamlError } from "../src/index.ts";

test("parsea mapas, secuencias, escalares, flujo y comentarios", () => {
  const src = [
    "# comentario de cabecera",
    "name: ejemplo",
    "count: 3",
    "ratio: 0.5",
    "enabled: true",
    "nothing: null",
    "tilde: ~",
    "quoted: \"hola: mundo # no comentario\"",
    "single: 'es ''cita'''",
    "flow_list: [a, b, 3, true]",
    "flow_map: {x: 1, y: \"dos\"}",
    "folded: >-",
    "  primera linea",
    "  segunda linea",
    "literal: |-",
    "  linea 1",
    "  linea 2",
    "literal_clip: |",
    "  linea 1",
    "  linea 2",
    "items:",
    "  - id: uno",
    "    valor: 1",
    "  - id: dos",
    "    valor: 2",
    "  - [a, b]",
    "empty_list: []",
    "empty_map: {}",
    "comment: valor # comentario en linea",
    "con_escape: \"linea\\ncon tab\\t\"",
  ].join("\n");
  const doc = parseYaml(src, "prueba.yaml");
  const v = doc.value as Record<string, unknown>;
  assert.equal(v["name"], "ejemplo");
  assert.equal(v["count"], 3);
  assert.equal(v["ratio"], 0.5);
  assert.equal(v["enabled"], true);
  assert.equal(v["nothing"], null);
  assert.equal(v["tilde"], null);
  assert.equal(v["quoted"], "hola: mundo # no comentario");
  assert.equal(v["single"], "es 'cita'");
  assert.deepEqual(v["flow_list"], ["a", "b", 3, true]);
  assert.deepEqual(v["flow_map"], { x: 1, y: "dos" });
  assert.equal(v["folded"], "primera linea segunda linea");
  assert.equal(v["literal"], "linea 1\nlinea 2");
  assert.equal(v["literal_clip"], "linea 1\nlinea 2\n");
  assert.deepEqual(v["items"], [{ id: "uno", valor: 1 }, { id: "dos", valor: 2 }, ["a", "b"]]);
  assert.deepEqual(v["empty_list"], []);
  assert.deepEqual(v["empty_map"], {});
  assert.equal(v["comment"], "valor");
  assert.equal(v["con_escape"], "linea\ncon tab\t");
});

test("parsea secuencia en la raíz, documento con marcadores, BOM y CRLF", () => {
  const seq = parseYaml("- uno\n- dos\n");
  assert.deepEqual(seq.value, ["uno", "dos"]);
  const markers = parseYaml("---\na: 1\n...\n");
  assert.deepEqual(markers.value, { a: 1 });
  const bom = parseYaml("\uFEFFa: 1\r\nb: 2\r\n");
  assert.deepEqual(bom.value, { a: 1, b: 2 });
  assert.equal(parseYaml("").value, null);
  assert.equal(parseYaml("# solo comentario\n").value, null);
});

test("lineOf devuelve la línea inicial de cada nodo", () => {
  const src = [
    "# comentario",
    "name: ejemplo",
    "items:",
    "  - id: uno",
    "    valor: 1",
    "  - id: dos",
    "    valor: 2",
  ].join("\n");
  const doc = parseYaml(src, "lineas.yaml");
  assert.equal(doc.lineOf(["name"]), 2);
  assert.equal(doc.lineOf(["items"]), 3);
  assert.equal(doc.lineOf(["items", 1, "id"]), 6);
  assert.equal(doc.lineOf(["items", 1, "valor"]), 7);
  assert.equal(doc.lineOf(["no", "existe"]), undefined);
});

test("clave duplicada en mapa en bloque es error con línea y archivo", () => {
  assert.throws(
    () => parseYaml("a: 1\nb: 2\na: 3\n", "dup.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err instanceof Error);
      assert.equal(err.line, 3);
      assert.equal(err.file, "dup.yaml");
      assert.ok(err.message.includes("dup.yaml:3"));
      assert.ok(err.message.includes("clave duplicada 'a'"));
      assert.ok(err.message.includes("línea 1"));
      return true;
    },
  );
});

test("clave duplicada en mapa en flujo es error", () => {
  assert.throws(
    () => parseYaml("a: {x: 1, x: 2}\n", "flow.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("clave duplicada 'x' en mapa en flujo"));
      assert.equal(err.line, 1);
      assert.equal(err.file, "flow.yaml");
      return true;
    },
  );
});

test("tabulador en la indentación es error accionable", () => {
  assert.throws(
    () => parseYaml("a:\n\tb: 1\n", "tab.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.equal(err.line, 2);
      assert.ok(err.message.includes("tabulador no permitido"));
      assert.ok(err.message.includes("espacios"));
      return true;
    },
  );
  // El tabulador en una línea en blanco sí se admite.
  const ok = parseYaml("a: 1\n\t\nb: 2\n");
  assert.deepEqual(ok.value, { a: 1, b: 2 });
});

test("anclas, alias y etiquetas no están soportadas", () => {
  for (const src of ["a: &x 1\n", "a: *x\n", "a: !!str 1\n"]) {
    assert.throws(
      () => parseYaml(src, "anchor.yaml"),
      (err: unknown) => {
        assert.ok(err instanceof YamlError);
        assert.ok(err.message.includes("anclas, alias y etiquetas no están soportadas"));
        assert.equal(err.line, 1);
        return true;
      },
    );
  }
});

test("errores de estructura: raíz indentada, cabecera de bloque, flujo sin cerrar y continuación inválida", () => {
  assert.throws(
    () => parseYaml("  a: 1\n", "raiz.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("la raíz del documento debe empezar en la columna 0"));
      assert.equal(err.line, 1);
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a: >x\n", "bloque.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("cabecera de escalar en bloque no válida"));
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a: [1, 2\n", "flujo.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("se esperaba ',' o ']' en lista en flujo"));
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a: [\n", "flujo2.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("lista en flujo sin cerrar (falta ']')"));
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a: 1\nb: 2\n  c: 3\n", "indent.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("indentación inesperada"));
      assert.equal(err.line, 3);
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a:\n  - uno\n    dos\n", "escalar.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("elemento de lista escalar no puede continuar en otra línea"));
      return true;
    },
  );
  assert.throws(
    () => parseYaml("a: \"sin cerrar\n", "comillas.yaml"),
    (err: unknown) => {
      assert.ok(err instanceof YamlError);
      assert.ok(err.message.includes("cadena entre comillas sin cerrar"));
      return true;
    },
  );
});

test("plegado YAML 1.2: líneas en blanco y transiciones a bloque más indentado", () => {
  // Patrón real de las notas de fuente (bloque >- con continuación más indentada,
  // línea en blanco y vuelta a la indentación normal): YAML estándar conserva
  // DOS saltos antes de "Barrido"; antes se perdía uno.
  const realPattern = [
    "notes: >-",
    "  - pp. 1178–1180, lo que NO consta en el texto:",
    "    continuación más indentada;",
    "    describe solo el texto extraíble.",
    "",
    "  Barrido de texto completo: 0 apariciones.",
    "  Segunda línea normal.",
    "",
    "",
    "  Párrafo tras dos líneas en blanco.",
  ].join("\n");
  const v = parseYaml(realPattern, "plegado.yaml").value as Record<string, unknown>;
  assert.equal(
    v["notes"],
    [
      "- pp. 1178–1180, lo que NO consta en el texto:",
      "  continuación más indentada;",
      "  describe solo el texto extraíble.",
      "",
      "Barrido de texto completo: 0 apariciones. Segunda línea normal.",
      "",
      "Párrafo tras dos líneas en blanco.",
    ].join("\n"),
  );

  // Ejemplo "Folded Scalar" de la especificación YAML 1.2 (bloque >).
  const specExample = [
    "text: >",
    "  folded",
    "  text",
    "",
    "  next",
    "  line",
    "    * bullet",
    "",
    "    * list",
    "    * lines",
    "",
    "  last",
    "  line",
  ].join("\n");
  const s = parseYaml(specExample).value as Record<string, unknown>;
  assert.equal(
    s["text"],
    [
      "folded text",
      "next line",
      "  * bullet",
      "",
      "  * list",
      "  * lines",
      "",
      "last line",
      "",
    ].join("\n"),
  );

  // Línea en blanco seguida de texto más indentado (> / >- / >+): k+1 saltos.
  const blankThenMore = [
    "clip: >",
    "  normal",
    "",
    "    más indentado",
    "  normal dos",
    "strip: >-",
    "  normal",
    "",
    "    más indentado",
    "  normal dos",
    "keep: >+",
    "  normal",
    "",
    "    más indentado",
    "  normal dos",
  ].join("\n");
  const b = parseYaml(blankThenMore).value as Record<string, unknown>;
  const expectedFolded = ["normal", "", "  más indentado", "normal dos"].join("\n");
  assert.equal(b["clip"], expectedFolded + "\n");
  assert.equal(b["strip"], expectedFolded);
  assert.equal(b["keep"], expectedFolded + "\n");

  // Sin cambio en los casos previos: párrafos normales con 1 y 2 líneas en blanco.
  const paragraphs = parseYaml(["p: >-", "  uno", "  dos", "", "  tres", "", "", "  cuatro"].join("\n")).value as Record<string, unknown>;
  assert.equal(paragraphs["p"], "uno dos\ntres\n\ncuatro");
});

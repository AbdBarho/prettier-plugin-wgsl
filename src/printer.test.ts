// Unit tests for individual formatting rules: directives, declarations, expressions,
// statements, wrapping, blank lines, comments, and idempotency.
// Uses printWidth=80. For full-shader integration tests, see format.test.ts.
import { describe, it, expect } from "vitest";
import { canAttachComment } from "./printer.ts";
import { fmt as fmtBase, assertIdempotentAtAllWidths } from "./test-helpers.ts";

async function fmt(input: string, printWidth: number = 80): Promise<string> {
  return fmtBase(input, printWidth);
}

describe("printer", () => {
  describe("empty file", () => {
    it("formats empty input to empty string", async () => {
      const result = await fmt("");
      expect(result).toBe("");
    });

    it("formats whitespace-only to empty", async () => {
      const result = await fmt("   \n\n  ");
      expect(result).toBe("");
    });
  });

  describe("directives", () => {
    it("formats enable directive", async () => {
      const result = await fmt("enable  f16 ;");
      expect(result).toBe("enable f16;\n");
    });

    it("formats enable with multiple extensions", async () => {
      const result = await fmt("enable f16,dual_source_blending;");
      expect(result).toBe("enable f16, dual_source_blending;\n");
    });

    it("formats diagnostic directive", async () => {
      const result = await fmt("diagnostic( off , derivative_uniformity ) ;");
      expect(result).toBe("diagnostic(off, derivative_uniformity);\n");
    });

    it("formats requires directive", async () => {
      const result = await fmt("requires readonly_and_readwrite_storage_textures;");
      expect(result).toBe("requires readonly_and_readwrite_storage_textures;\n");
    });
  });

  describe("const/var/override/alias declarations", () => {
    it("formats const declaration", async () => {
      const result = await fmt("const PI:f32=3.14;");
      expect(result).toBe("const PI: f32 = 3.14;\n");
    });

    it("formats const without type", async () => {
      const result = await fmt("const  x  =  42 ;");
      expect(result).toBe("const x = 42;\n");
    });

    it("formats var with qualifier", async () => {
      const result = await fmt("var<uniform> model:mat4x4<f32>;");
      expect(result).toBe("var<uniform> model: mat4x4<f32>;\n");
    });

    it("formats var with initializer", async () => {
      const result = await fmt("var<private> x:f32=0.0;");
      expect(result).toBe("var<private> x: f32 = 0.0;\n");
    });

    it("formats override declaration", async () => {
      const result = await fmt("override blockSize:u32=64;");
      expect(result).toBe("override blockSize: u32 = 64;\n");
    });

    it("formats alias declaration", async () => {
      const result = await fmt("alias float4=vec4f;");
      expect(result).toBe("alias float4 = vec4f;\n");
    });

    it("formats var with binding attributes", async () => {
      const result = await fmt("@group(0)@binding(1)var<uniform> u:f32;");
      expect(result).toBe("@group(0) @binding(1) var<uniform> u: f32;\n");
    });

    it("formats let with explicit type", async () => {
      const result = await fmt("fn f(){let x:f32=42;}");
      expect(result).toBe("fn f() {\n  let x: f32 = 42;\n}\n");
    });

    it("formats override without initializer", async () => {
      const result = await fmt("override x:u32;");
      expect(result).toBe("override x: u32;\n");
    });

    it("formats override with attribute", async () => {
      const result = await fmt("@id(0) override x:u32=1;");
      expect(result).toBe("@id(0) override x: u32 = 1;\n");
    });

    it("formats var without qualifier", async () => {
      const result = await fmt("fn f(){var x:f32;}");
      expect(result).toBe("fn f() {\n  var x: f32;\n}\n");
    });

    it("formats var without type", async () => {
      const result = await fmt("fn f(){var x=1;}");
      expect(result).toBe("fn f() {\n  var x = 1;\n}\n");
    });

    it("formats var<storage, read_write> with atomic type", async () => {
      const result = await fmt("@group(0) @binding(4) var<storage,read_write> globalMaxHits:atomic<u32>;");
      expect(result).toBe("@group(0) @binding(4) var<storage, read_write> globalMaxHits: atomic<u32>;\n");
    });

    it("formats const with float suffix", async () => {
      const result = await fmt("const pi=radians(180f);");
      expect(result).toBe("const pi = radians(180f);\n");
    });
  });

  describe("struct declarations", () => {
    it("formats empty struct", async () => {
      const result = await fmt("struct Empty{}");
      expect(result).toBe("struct Empty {}\n");
    });

    it("formats struct with members without attributes", async () => {
      const result = await fmt("struct S{x:f32,y:u32}");
      expect(result).toBe("struct S {\n  x: f32,\n  y: u32,\n}\n");
    });

    it("formats struct with members and trailing commas", async () => {
      const result = await fmt("struct Vertex{@location(0) position:vec3f,@location(1) color:vec4f}");
      expect(result).toBe("struct Vertex {\n  @location(0) position: vec3f,\n  @location(1) color: vec4f,\n}\n");
    });

    it("formats atomic struct members", async () => {
      const result = await fmt("struct Pixel{r:atomic<u32>,g:atomic<u32>,b:atomic<u32>,hits:atomic<u32>,}");
      expect(result).toBe("struct Pixel {\n  r: atomic<u32>,\n  g: atomic<u32>,\n  b: atomic<u32>,\n  hits: atomic<u32>,\n}\n");
    });

    it("formats fixed-size array struct members", async () => {
      const result = await fmt("struct S{indices:array<u32,20>,weights:array<f32,20>,}");
      expect(result).toBe("struct S {\n  indices: array<u32, 20>,\n  weights: array<f32, 20>,\n}\n");
    });
  });

  describe("function declarations", () => {
    it("formats simple function", async () => {
      const result = await fmt("fn main(){}");
      expect(result).toBe("fn main() {}\n");
    });

    it("formats function with params and return type", async () => {
      const result = await fmt("fn add(a:f32,b:f32)->f32{return a+b;}");
      expect(result).toBe("fn add(a: f32, b: f32) -> f32 {\n  return a + b;\n}\n");
    });

    it("formats vertex function with attributes on separate line", async () => {
      const result = await fmt("@vertex fn main()->@builtin(position) vec4f{return vec4f(0.0);}");
      expect(result).toBe("@vertex\nfn main() -> @builtin(position) vec4f {\n  return vec4f(0.0);\n}\n");
    });

    it("formats compute function", async () => {
      const result = await fmt("@compute @workgroup_size(8,8,1) fn main(){}");
      expect(result).toBe("@compute @workgroup_size(8, 8, 1)\nfn main() {}\n");
    });
  });

  describe("expressions", () => {
    it("formats binary expression with spacing", async () => {
      const result = await fmt("const x=a+b*c;");
      expect(result).toBe("const x = a + b * c;\n");
    });

    it("formats unary expression", async () => {
      const result = await fmt("const x=-y;");
      expect(result).toBe("const x = -y;\n");
    });

    it("keeps nested negations apart so they do not lex as decrement", async () => {
      expect(await fmt("const x = - -y;")).toBe("const x = - -y;\n");
      expect(await fmt("const x = - - -y;")).toBe("const x = - - -y;\n");
    });

    it("keeps nested address-of apart so it does not lex as logical and", async () => {
      expect(await fmt("fn f() { let p = & &x; }")).toBe("fn f() {\n  let p = & &x;\n}\n");
    });

    it("does not separate nested unary operators that cannot merge", async () => {
      expect(await fmt("fn f() { let a = !!b; let c = ~~d; let e = **p; let g = -!h; }")).toBe(
        "fn f() {\n  let a = !!b;\n  let c = ~~d;\n  let e = **p;\n  let g = -!h;\n}\n",
      );
    });

    it("is idempotent for nested unary operators", async () => {
      await assertIdempotentAtAllWidths("const x = - - -y;");
      await assertIdempotentAtAllWidths("fn f() { let p = & &x; }");
    });

    it("formats function call", async () => {
      const result = await fmt("const x=min(a,b);");
      expect(result).toBe("const x = min(a, b);\n");
    });

    it("formats member access", async () => {
      const result = await fmt("const x=v.x;");
      expect(result).toBe("const x = v.x;\n");
    });

    it("formats index access", async () => {
      const result = await fmt("const x=arr[0];");
      expect(result).toBe("const x = arr[0];\n");
    });

    it("formats type constructor", async () => {
      const result = await fmt("const v=vec3f(1.0,2.0,3.0);");
      expect(result).toBe("const v = vec3f(1.0, 2.0, 3.0);\n");
    });

    it("formats parenthesized expression", async () => {
      const result = await fmt("const x=(a+b)*c;");
      expect(result).toBe("const x = (a + b) * c;\n");
    });

    it("formats call with template args", async () => {
      const result = await fmt("const x=array<f32,4>(1.0,2.0,3.0,4.0);");
      expect(result).toBe("const x = array<f32, 4>(1.0, 2.0, 3.0, 4.0);\n");
    });

    it("formats bitcast builtin", async () => {
      const result = await fmt("fn f(){var seed:u32=bitcast<u32>(expr);}");
      expect(result).toBe("fn f() {\n  var seed: u32 = bitcast<u32>(expr);\n}\n");
    });

    it("formats select with three args", async () => {
      const result = await fmt("fn f(){let x=select(a,b,cond);}");
      expect(result).toBe("fn f() {\n  let x = select(a, b, cond);\n}\n");
    });

    it("formats arrayLength with address-of arg", async () => {
      const result = await fmt("fn f(){let n=arrayLength(&buf);}");
      expect(result).toBe("fn f() {\n  let n = arrayLength(&buf);\n}\n");
    });

    it("formats hex literal in function call", async () => {
      const result = await fmt("fn f(){let x=f32(0xFFFFFFFF);}");
      expect(result).toBe("fn f() {\n  let x = f32(0xFFFFFFFF);\n}\n");
    });

    it("formats integer scalar in typed vec constructor", async () => {
      const result = await fmt("fn f(){let v=vec2<f32>(0);}");
      expect(result).toBe("fn f() {\n  let v = vec2<f32>(0);\n}\n");
    });

    it("formats chained pure index access", async () => {
      const result = await fmt("fn f(){let x=m[1][0];}");
      expect(result).toBe("fn f() {\n  let x = m[1][0];\n}\n");
    });
  });

  describe("statements", () => {
    it("formats if/else", async () => {
      const result = await fmt("fn f(){if x{return;}else{discard;}}");
      expect(result).toBe("fn f() {\n  if x {\n    return;\n  } else {\n    discard;\n  }\n}\n");
    });

    it("formats for loop", async () => {
      const result = await fmt("fn f(){for(var i:i32=0;i<10;i++){}}");
      expect(result).toBe("fn f() {\n  for (var i: i32 = 0; i < 10; i++) {}\n}\n");
    });

    it("formats while loop", async () => {
      const result = await fmt("fn f(){while x>0{x--;}}");
      expect(result).toBe("fn f() {\n  while x > 0 {\n    x--;\n  }\n}\n");
    });

    it("formats assignment", async () => {
      const result = await fmt("fn f(){x=1;}");
      expect(result).toBe("fn f() {\n  x = 1;\n}\n");
    });

    it("formats compound assignment", async () => {
      const result = await fmt("fn f(){x+=1;}");
      expect(result).toBe("fn f() {\n  x += 1;\n}\n");
    });

    it("formats increment/decrement", async () => {
      const result = await fmt("fn f(){i++;j--;}");
      expect(result).toBe("fn f() {\n  i++;\n  j--;\n}\n");
    });

    it("formats switch statement", async () => {
      const result = await fmt("fn f(){switch x{case 1:{break;}default:{break;}}}");
      expect(result).toBe("fn f() {\n  switch x {\n    case 1: {\n      break;\n    }\n    default: {\n      break;\n    }\n  }\n}\n");
    });

    it("formats loop with continuing", async () => {
      const result = await fmt("fn f(){loop{x++;continuing{break if x>10;}}}");
      expect(result).toBe("fn f() {\n  loop {\n    x++;\n    continuing {\n      break if x > 10;\n    }\n  }\n}\n");
    });

    it("formats phony assignment", async () => {
      const result = await fmt("fn f(){_=compute();}");
      expect(result).toBe("fn f() {\n  _ = compute();\n}\n");
    });

    it("formats let declaration", async () => {
      const result = await fmt("fn f(){let x=42;}");
      expect(result).toBe("fn f() {\n  let x = 42;\n}\n");
    });

    it("formats if/else if/else chain", async () => {
      const result = await fmt("fn f(){if a{x=1;}else if b{x=2;}else{x=3;}}");
      expect(result).toBe("fn f() {\n  if a {\n    x = 1;\n  } else if b {\n    x = 2;\n  } else {\n    x = 3;\n  }\n}\n");
    });

    it("formats for loop with let init and assignment update", async () => {
      const result = await fmt("fn f(){for(let i=0;i<10;i+=1){}}");
      expect(result).toBe("fn f() {\n  for (let i = 0; i < 10; i += 1) {}\n}\n");
    });

    it("formats for loop with const init", async () => {
      const result = await fmt("fn f(){for(const n=10;;){break;}}");
      expect(result).toBe("fn f() {\n  for (const n = 10; ; ) {\n    break;\n  }\n}\n");
    });

    it("formats for loop with expression update", async () => {
      const result = await fmt("fn f(){for(var i=0;i<10;foo(i)){}}");
      expect(result).toBe("fn f() {\n  for (var i = 0; i < 10; foo(i)) {}\n}\n");
    });

    it("formats for loop with all empty parts", async () => {
      const result = await fmt("fn f(){for(;;){break;}}");
      expect(result).toBe("fn f() {\n  for (; ; ) {\n    break;\n  }\n}\n");
    });

    it("formats loop without continuing", async () => {
      const result = await fmt("fn f(){loop{x++;if x>10{break;}}}");
      expect(result).toBe("fn f() {\n  loop {\n    x++;\n    if x > 10 {\n      break;\n    }\n  }\n}\n");
    });

    it("formats continuing without break if", async () => {
      const result = await fmt("fn f(){loop{x++;continuing{y++;}}}");
      expect(result).toBe("fn f() {\n  loop {\n    x++;\n    continuing {\n      y++;\n    }\n  }\n}\n");
    });

    it("formats empty continuing block", async () => {
      const result = await fmt("fn f(){loop{x++;continuing{}}}");
      expect(result).toBe("fn f() {\n  loop {\n    x++;\n    continuing {}\n  }\n}\n");
    });

    it("formats switch with multiple case selectors", async () => {
      const result = await fmt("fn f(){switch x{case 1,2,3:{break;}default:{break;}}}");
      expect(result).toBe(
        "fn f() {\n  switch x {\n    case 1, 2, 3: {\n      break;\n    }\n    default: {\n      break;\n    }\n  }\n}\n",
      );
    });

    it("formats expression statement", async () => {
      const result = await fmt("fn f(){doSomething();}");
      expect(result).toBe("fn f() {\n  doSomething();\n}\n");
    });

    it("formats ptr parameter type with deref read", async () => {
      const result = await fmt("fn f(state:ptr<function,u32>){let x=*state;}");
      expect(result).toBe("fn f(state: ptr<function, u32>) {\n  let x = *state;\n}\n");
    });

    it("formats assignment to dereferenced pointer", async () => {
      const result = await fmt("fn f(p:ptr<function,u32>){*p=42u;}");
      expect(result).toBe("fn f(p: ptr<function, u32>) {\n  *p = 42u;\n}\n");
    });

    it("formats atomicAdd with address-of chained index+member", async () => {
      const result = await fmt("fn f(){atomicAdd(&data[idx].r,1u);}");
      expect(result).toBe("fn f() {\n  atomicAdd(&data[idx].r, 1u);\n}\n");
    });

    it("formats compound xor-assign with shift RHS", async () => {
      const result = await fmt("fn f(){x^=x<<13u;}");
      expect(result).toBe("fn f() {\n  x ^= x << 13u;\n}\n");
    });

    it("formats modulo operator", async () => {
      const result = await fmt("fn f(){let x=(thet+f)%t;}");
      expect(result).toBe("fn f() {\n  let x = (thet + f) % t;\n}\n");
    });

    it("formats bare block as standalone scope", async () => {
      const result = await fmt("fn f(){let a=1;{let b=2;}let c=3;}");
      expect(result).toBe("fn f() {\n  let a = 1;\n  {\n    let b = 2;\n  }\n  let c = 3;\n}\n");
    });

    it("formats continue inside if inside for loop", async () => {
      const result = await fmt("fn f(){for(var i=0u;i<10u;i++){if i<5u{continue;}}}");
      expect(result).toBe("fn f() {\n  for (var i = 0u; i < 10u; i++) {\n    if i < 5u {\n      continue;\n    }\n  }\n}\n");
    });
  });

  describe("blank lines between declarations", () => {
    it("groups same-kind simple declarations without blank line", async () => {
      const result = await fmt("const A=1;const B=2;");
      expect(result).toBe("const A = 1;\nconst B = 2;\n");
    });

    it("adds blank line between different-kind declarations", async () => {
      const result = await fmt("const A=1;var<private> B:f32;");
      expect(result).toBe("const A = 1;\n\nvar<private> B: f32;\n");
    });

    it("preserves intentional blank line between same-kind declarations", async () => {
      const input = `const A = 1;

const B = 2;
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("does not add blank line between same-kind declarations", async () => {
      const result = await fmt("const A = 1;\nconst B = 2;\n");
      expect(result).toBe("const A = 1;\nconst B = 2;\n");
    });

    it("collapses multiple blank lines between same-kind declarations to one", async () => {
      const input = `const A = 1;



const B = 2;
`;
      const result = await fmt(input);
      expect(result).toBe(`const A = 1;

const B = 2;
`);
    });

    it("is idempotent for blank line between same-kind declarations", async () => {
      await assertIdempotentAtAllWidths(`const A = 1;

const B = 2;
`);
    });

    it("adds blank line between struct and function", async () => {
      const result = await fmt("struct S{x:f32,}fn f(){}");
      expect(result).toBe("struct S {\n  x: f32,\n}\n\nfn f() {}\n");
    });
  });

  describe("binary expression wrapping", () => {
    it("keeps short binary expression flat", async () => {
      const result = await fmt("const x = a + b + c;");
      expect(result).toBe("const x = a + b + c;\n");
    });

    it("wraps long chain of same-precedence binary ops", async () => {
      // The const declaration wraps at `=`, then the binary chain fits on one line
      const result = await fmt("const x = alpha + bravo + charlie + delta + echo + foxtrot + golf + hotel + india;", 80);
      expect(result).toBe("const x =\n  alpha + bravo + charlie + delta + echo + foxtrot + golf + hotel + india;\n");
    });

    it("does not flatten across different precedence levels", async () => {
      // a + b * c should not flatten the * into the + chain
      const result = await fmt("const x = a + b * c;");
      expect(result).toBe("const x = a + b * c;\n");
    });

    it("wraps long multiplicative chain", async () => {
      const result = await fmt("const x = alpha * bravo * charlie * delta * echo * foxtrot * golf * hotel * india;", 80);
      expect(result).toBe("const x =\n  alpha * bravo * charlie * delta * echo * foxtrot * golf * hotel * india;\n");
    });

    it("wraps very long binary chain at operators", async () => {
      // This chain is long enough that even after declaration wrapping, the binary chain wraps too
      const result = await fmt(
        "fn f() { let x = alpha_long + bravo_long + charlie_long + delta_long + echo_long + foxtrot_long + golf_long; }",
        80,
      );
      expect(result).toContain("+ bravo_long\n");
    });

    it("is idempotent for wrapped binary expressions", async () => {
      await assertIdempotentAtAllWidths("const x = alpha + bravo + charlie + delta + echo + foxtrot + golf + hotel + india;");
    });

    it("wraps long logical chain", async () => {
      const result = await fmt("fn f() { if alpha_condition && bravo_condition && charlie_condition && delta_condition { return; } }", 80);
      expect(result).toBe(`fn f() {
  if
    alpha_condition && bravo_condition && charlie_condition && delta_condition
  {
    return;
  }
}
`);
      await assertIdempotentAtAllWidths(
        "fn f() { if alpha_condition && bravo_condition && charlie_condition && delta_condition { return; } }",
      );
    });
  });

  describe("blank line preservation in blocks", () => {
    it("preserves single blank line between statements", async () => {
      const input = `fn f() {
  let x = 1;

  let y = 2;
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("collapses multiple blank lines to one", async () => {
      const input = `fn f() {
  let x = 1;



  let y = 2;
}
`;
      const result = await fmt(input);
      expect(result).toBe(`fn f() {
  let x = 1;

  let y = 2;
}
`);
    });

    it("does not add blank lines where none existed", async () => {
      const input = `fn f() {
  let x = 1;
  let y = 2;
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("does not move a blank line from after a comment to before it", async () => {
      const input = `fn f() {
  a = 1;
  // c

  b = 2;
}
`;
      expect(await fmt(input)).toBe(input);
    });

    it("preserves a blank line after a trailing comment", async () => {
      const input = `fn f() {
  a = 1; // c

  b = 2;
}
`;
      expect(await fmt(input)).toBe(input);
    });

    it("is idempotent for blank line preservation", async () => {
      await assertIdempotentAtAllWidths(`fn f() {
  let x = 1;

  let y = 2;
  let z = 3;
}
`);
    });
  });

  describe("assignment and declaration RHS wrapping", () => {
    it("keeps short assignment flat", async () => {
      const result = await fmt("fn f() { x = 1; }");
      expect(result).toBe("fn f() {\n  x = 1;\n}\n");
    });

    it("wraps long assignment RHS", async () => {
      const result = await fmt("fn f() { some_variable = very_long_function_call(argument_one, argument_two, argument_three); }", 80);
      expect(result).toBe(`fn f() {
  some_variable =
    very_long_function_call(argument_one, argument_two, argument_three);
}
`);
      await assertIdempotentAtAllWidths("fn f() { some_variable = very_long_function_call(argument_one, argument_two, argument_three); }");
    });

    it("keeps short const declaration flat", async () => {
      const result = await fmt("const x = 42;");
      expect(result).toBe("const x = 42;\n");
    });

    it("wraps long const declaration RHS", async () => {
      const result = await fmt("const some_long_constant_name: f32 = very_long_function_call(argument_one, argument_two);", 80);
      expect(result).toBe(`const some_long_constant_name: f32 =
  very_long_function_call(argument_one, argument_two);
`);
      await assertIdempotentAtAllWidths("const some_long_constant_name: f32 = very_long_function_call(argument_one, argument_two);");
    });

    it("wraps long let declaration RHS", async () => {
      const result = await fmt("fn f() { let some_long_variable_name: f32 = very_long_function_call(argument_one, argument_two); }", 80);
      expect(result).toBe(`fn f() {
  let some_long_variable_name: f32 =
    very_long_function_call(argument_one, argument_two);
}
`);
      await assertIdempotentAtAllWidths(
        "fn f() { let some_long_variable_name: f32 = very_long_function_call(argument_one, argument_two); }",
      );
    });

    it("wraps long return value", async () => {
      const result = await fmt(
        "fn f() -> f32 { return very_long_function_name_here(argument_one_long, argument_two_long, argument_three_long); }",
        80,
      );
      expect(result).toBe(`fn f() -> f32 {
  return
    very_long_function_name_here(
      argument_one_long,
      argument_two_long,
      argument_three_long,
    );
}
`);
      await assertIdempotentAtAllWidths(
        "fn f() -> f32 { return very_long_function_name_here(argument_one_long, argument_two_long, argument_three_long); }",
      );
    });

    it("keeps short return flat", async () => {
      const result = await fmt("fn f() -> f32 { return 42; }");
      expect(result).toBe("fn f() -> f32 {\n  return 42;\n}\n");
    });

    it("wraps long phony assignment", async () => {
      const result = await fmt(
        "fn f() { _ = very_long_function_name_here(argument_one_long, argument_two_long, argument_three_long); }",
        80,
      );
      expect(result).toBe(`fn f() {
  _ =
    very_long_function_name_here(
      argument_one_long,
      argument_two_long,
      argument_three_long,
    );
}
`);
      await assertIdempotentAtAllWidths(
        "fn f() { _ = very_long_function_name_here(argument_one_long, argument_two_long, argument_three_long); }",
      );
    });
  });

  describe("control flow condition wrapping", () => {
    it("keeps short if condition inline", async () => {
      const result = await fmt("fn f() { if x > 0 { return; } }");
      expect(result).toBe("fn f() {\n  if x > 0 {\n    return;\n  }\n}\n");
    });

    it("wraps long if condition", async () => {
      const input = "fn f() { if some_very_long_condition_variable && another_very_long_condition_variable { return; } }";
      const result = await fmt(input, 80);
      expect(result).toBe(`fn f() {
  if some_very_long_condition_variable && another_very_long_condition_variable {
    return;
  }
}
`);
      await assertIdempotentAtAllWidths(input);
    });

    it("keeps short while condition inline", async () => {
      const result = await fmt("fn f() { while x > 0 { x--; } }");
      expect(result).toBe("fn f() {\n  while x > 0 {\n    x--;\n  }\n}\n");
    });

    it("wraps long for header", async () => {
      const input = "fn f() { for (var some_index: i32 = 0; some_index < some_very_long_limit; some_index++) {} }";
      const result = await fmt(input, 80);
      expect(result).toBe(`fn f() {
  for (
    var some_index: i32 = 0;
    some_index < some_very_long_limit;
    some_index++
  ) {}
}
`);
      await assertIdempotentAtAllWidths(input);
    });
  });

  describe("comments inside function bodies", () => {
    it("preserves line comment before statement in function", async () => {
      const input = `fn f() {
  // do something
  let x = 1;
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves line comment after statement in function", async () => {
      const input = `fn f() {
  let x = 1;
  // done
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves comment between statements in function", async () => {
      const input = `fn f() {
  let x = 1;
  // compute y
  let y = 2;
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("is idempotent for comments in function bodies", async () => {
      await assertIdempotentAtAllWidths(`fn f() {
  // first
  let x = 1;
  // second
  let y = 2;
}
`);
    });
  });

  describe("large switch", () => {
    it("formats 30-case switch with u-suffixed selectors", async () => {
      const cases = Array.from({ length: 30 }, (_, i) => `case ${i}u:{return fn_${i}(v,m,r);}`).join("");
      const input = `fn f(v:vec2<f32>,idx:u32,m:mat3x3<f32>,r:ptr<function,u32>)->vec2<f32>{switch idx{${cases}default:{return vec2<f32>(0);}}}`;
      const result = await fmt(input);
      expect(result).toMatchSnapshot();
      await assertIdempotentAtAllWidths(input);
    });
  });

  describe("template argument wrapping", () => {
    it("keeps short template args inline", async () => {
      const result = await fmt("var x: vec4<f32>;");
      expect(result).toBe("var x: vec4<f32>;\n");
    });

    it("keeps short call template args inline", async () => {
      const result = await fmt("const x = array<f32, 4>(1.0, 2.0, 3.0, 4.0);");
      expect(result).toBe("const x = array<f32, 4>(1.0, 2.0, 3.0, 4.0);\n");
    });

    it("wraps long type template args", async () => {
      const result = await fmt("var x: some_very_long_type_name<very_long_arg_one, very_long_arg_two, very_long_arg_three>;", 80);
      expect(result).toBe(
        `var x: some_very_long_type_name<
  very_long_arg_one,
  very_long_arg_two,
  very_long_arg_three,
>;
`,
      );
    });

    it("wraps long call template args", async () => {
      const result = await fmt("const x = some_very_long_func_name<very_long_arg_one, very_long_arg_two, very_long_arg_three>(a);", 80);
      expect(result).toBe(
        `const x =
  some_very_long_func_name<
    very_long_arg_one,
    very_long_arg_two,
    very_long_arg_three,
  >(a);
`,
      );
    });

    it("is idempotent for wrapped type templates", async () => {
      await assertIdempotentAtAllWidths("var x: some_very_long_type_name<very_long_arg_one, very_long_arg_two, very_long_arg_three>;");
    });

    it("is idempotent for wrapped call templates", async () => {
      await assertIdempotentAtAllWidths(
        "const x = some_very_long_func_name<very_long_arg_one, very_long_arg_two, very_long_arg_three>(a);",
      );
    });
  });

  describe("member access chain breaking", () => {
    it("keeps short chain flat", async () => {
      const result = await fmt("fn f() { let x = a.b.c; }");
      expect(result).toBe("fn f() {\n  let x = a.b.c;\n}\n");
    });

    it("keeps short mixed chain flat", async () => {
      const result = await fmt("fn f() { let x = a.b[0].c; }");
      expect(result).toBe("fn f() {\n  let x = a.b[0].c;\n}\n");
    });

    it("wraps long member chain at dot boundaries", async () => {
      const result = await fmt(
        "fn f() { let x = some_object.first_field_name.second_field_name.third_field_name.fourth_field_name.fifth_field_name; }",
        80,
      );
      expect(result).toBe(
        `fn f() {
  let x =
    some_object
      .first_field_name
      .second_field_name
      .third_field_name
      .fourth_field_name
      .fifth_field_name;
}
`,
      );
    });

    it("wraps long mixed member/index chain", async () => {
      const result = await fmt(
        "fn f() { let x = some_object.first_field_name[some_long_index].second_field_name.third_field_name.fourth_field_name; }",
        80,
      );
      expect(result).toBe(
        `fn f() {
  let x =
    some_object
      .first_field_name[some_long_index]
      .second_field_name
      .third_field_name
      .fourth_field_name;
}
`,
      );
    });

    it("is idempotent for wrapped member chains", async () => {
      await assertIdempotentAtAllWidths(
        "fn f() { let x = some_object.first_field_name.second_field_name.third_field_name.fourth_field_name.fifth_field_name; }",
      );
    });
  });

  describe("comment placement edge cases", () => {
    it("preserves comment before function with attributes", async () => {
      const input = `// this is the main function
@vertex
fn main() -> @builtin(position) vec4f {
  return vec4f(0.0);
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves trailing comment on struct member", async () => {
      const input = `struct S {
  x: f32, // x coordinate
  y: f32, // y coordinate
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves comment between function parameters", async () => {
      const input = `fn f(
  // first param
  a: f32,
  // second param
  b: f32,
) {}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves comment before else clause", async () => {
      const input = `fn f() {
  if x {
    return;
  }
  // handle the other case
  else {
    discard;
  }
}
`;
      const result = await fmt(input);
      // Prettier moves the comment to trailing on else keyword
      expect(result).toBe(`fn f() {
  if x {
    return;
  } else // handle the other case
  {
    discard;
  }
}
`);
    });

    it("preserves multi-line block comment", async () => {
      const input = `/*
 * This is a block comment
 * that spans multiple lines
 */
fn main() {}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves inline trailing comment on statement", async () => {
      const input = `fn f() {
  let x = 1; // initialize x
  let y = 2; // initialize y
}
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("preserves comment between top-level declarations", async () => {
      const input = `const A = 1;

// B is the second constant
const B = 2;
`;
      const result = await fmt(input);
      expect(result).toBe(input);
    });

    it("is idempotent for comments in various positions", async () => {
      await assertIdempotentAtAllWidths(`// this is the main function
@vertex
fn main() -> @builtin(position) vec4f {
  return vec4f(0.0);
}
`);
      await assertIdempotentAtAllWidths(`struct S {
  x: f32, // x coord
  y: f32, // y coord
}
`);
    });
  });

  describe("comment edge cases", () => {
    it("moves comment after opening brace to its own line", async () => {
      const input = `fn f() {// comment\n  return;\n}`;
      const result = await fmt(input);
      expect(result).toBe("fn f() {\n  // comment\n  return;\n}\n");
    });

    it("formats empty block comment", async () => {
      const result = await fmt("/**/ const x = 1;");
      expect(result).toBe("/**/\nconst x = 1;\n");
    });

    it("preserves consecutive line comments", async () => {
      const input = `// first\n// second\nconst x = 1;\n`;
      const result = await fmt(input);
      expect(result).toBe("// first\n// second\nconst x = 1;\n");
    });

    it("preserves trailing comment at end of file", async () => {
      const input = `const x = 1;\n// end`;
      const result = await fmt(input);
      expect(result).toBe("const x = 1;\n// end\n");
    });

    it("is idempotent for comment edge cases", async () => {
      await assertIdempotentAtAllWidths("fn f() {// comment\n  return;\n}");
      await assertIdempotentAtAllWidths("/**/ const x = 1;");
      await assertIdempotentAtAllWidths("// first\n// second\nconst x = 1;");
      await assertIdempotentAtAllWidths("const x = 1;\n// end");
    });
  });

  describe("comments in empty containers", () => {
    it("preserves a comment in an empty if block", async () => {
      const input = "fn f(x: u32) {\n  if (x != 0u) {\n    // nothing yet\n  }\n}\n";
      expect(await fmt(input)).toBe(input);
    });

    it("preserves a comment in an empty function body", async () => {
      expect(await fmt("fn f() { // todo\n}")).toBe("fn f() {\n  // todo\n}\n");
    });

    it("preserves a block comment in an empty function body", async () => {
      expect(await fmt("fn f() { /* a */ }")).toBe("fn f() {\n  /* a */\n}\n");
    });

    it("preserves several comments in an empty block on separate lines", async () => {
      expect(await fmt("fn f() { // a\n // b\n}")).toBe("fn f() {\n  // a\n  // b\n}\n");
    });

    it("preserves a comment in an empty continuing block", async () => {
      expect(await fmt("fn f() { loop { continuing { // todo\n } } }")).toBe(
        "fn f() {\n  loop {\n    continuing {\n      // todo\n    }\n  }\n}\n",
      );
    });

    it("preserves a comment in an empty loop body that has a continuing block", async () => {
      expect(await fmt("fn f() { loop { // c\n continuing { break if true; } } }")).toBe(
        "fn f() {\n  loop {\n    // c\n    continuing {\n      break if true;\n    }\n  }\n}\n",
      );
    });

    it("keeps comments on their side of continuing and break if", async () => {
      const expected = "fn f() {\n  loop {\n    // a\n    continuing {\n      // b\n      break if true;\n      // c\n    }\n    // d\n  }\n}\n";
      expect(await fmt("fn f() { loop {\n// a\n continuing {\n// b\n break if true;\n// c\n }\n// d\n } }")).toBe(expected);
    });

    it("keeps same-line comments after break if and continuing on that line", async () => {
      expect(await fmt("fn f() { loop { continuing { break if true; // c\n } // d\n } }")).toBe(
        "fn f() {\n  loop {\n    continuing {\n      break if true; // c\n    } // d\n  }\n}\n",
      );
    });

    it("preserves a blank line before continuing and break if", async () => {
      const input = "fn f() {\n  loop {\n    x++;\n\n    continuing {\n      x--;\n\n      break if true;\n    }\n  }\n}\n";
      expect(await fmt(input)).toBe(input);
    });

    it("preserves a comment in an empty case body", async () => {
      expect(await fmt("fn f(x: u32) { switch x { default: { // c\n } } }")).toBe(
        "fn f(x: u32) {\n  switch x {\n    default: {\n      // c\n    }\n  }\n}\n",
      );
    });

    it("preserves a comment-only file", async () => {
      expect(await fmt("// hello")).toBe("// hello\n");
      expect(await fmt("// a\n/* b */\n")).toBe("// a\n/* b */\n");
    });

    it("is idempotent for comments in empty containers", async () => {
      await assertIdempotentAtAllWidths("fn f() { // todo\n}");
      await assertIdempotentAtAllWidths("fn f() { loop { // c\n continuing { // d\n } } }");
      await assertIdempotentAtAllWidths("// hello");
    });
  });

  describe("idempotency", () => {
    it("is idempotent for simple function", async () => {
      await assertIdempotentAtAllWidths("@vertex fn main() -> @builtin(position) vec4f { return vec4f(0.0); }");
    });

    it("is idempotent for struct", async () => {
      await assertIdempotentAtAllWidths("struct V { @location(0) pos: vec3f, @location(1) col: vec4f, }");
    });

    it("is idempotent for directives", async () => {
      await assertIdempotentAtAllWidths("enable f16;");
    });

    it("is idempotent for complex function", async () => {
      await assertIdempotentAtAllWidths(`
        fn compute(x: f32, y: f32) -> f32 {
          var result: f32 = 0.0;
          for (var i: i32 = 0; i < 10; i++) {
            result += x * y;
          }
          return result;
        }
      `);
    });
  });

  describe("comments inside expressions (path-based dispatch)", () => {
    it("preserves a comment between the LHS and operator of a binary expression", async () => {
      const input = `fn f() -> i32 { return a /* C */ + b; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between callee and arglist of a call expression", async () => {
      const input = `fn f() -> i32 { return foo /* C */ (1, 2); }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between object and . in a member expression", async () => {
      const input = `fn f() -> i32 { return obj /* C */ .field; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between object and [ in an index expression", async () => {
      const input = `fn f() -> i32 { return arr /* C */ [0]; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a unary expression", async () => {
      const input = `fn f() -> i32 { return - /* C */ x; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a parenthesized expression", async () => {
      const input = `fn f() -> i32 { return ( /* C */ x); }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });
  });

  describe("comments inside statements (path-based dispatch)", () => {
    it("preserves a comment between `return` and its value", async () => {
      const input = `fn f() -> i32 { return /* C */ 42; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between LHS and `=` in assignment", async () => {
      const input = `fn f() { var x = 0; x /* C */ = 1; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between `=` and RHS in let", async () => {
      const input = `fn f() { let x = /* C */ 1; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside an expression statement", async () => {
      const input = `fn f() { foo /* C */ (); }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a phony assign", async () => {
      const input = `fn f() { _ = /* C */ foo(); }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a const_assert", async () => {
      const input = `const_assert /* C */ true;`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });
  });

  describe("dispatch unification", () => {
    it("renders every AST kind through a single entry point (smoke)", async () => {
      const input = `
enable f16;
struct S { x: f32, }
const C: f32 = 1.0;
@vertex fn main(@location(0) p: vec3f) -> @builtin(position) vec4f {
  var v: i32 = 0;
  let l = 1;
  if (v > 0) { v++; } else { v--; }
  for (var i = 0; i < 4; i++) { v += i; }
  while (v < 10) { v *= 2; }
  loop { continuing { break if v > 100; } }
  switch v { case 0: { discard; } default: { return vec4f(0); } }
  _ = v;
  return vec4f(f32(v));
}
`;
      const result = await fmt(input);
      expect(result).toMatchSnapshot();
    });
  });

  describe("comments inside containers (path-based)", () => {
    it("preserves a comment between if condition and body", async () => {
      const input = `fn f() { if x /* C */ { } }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a switch expression", async () => {
      const input = `fn f() { switch /* C */ x { default: { } } }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between for-loop sections", async () => {
      const input = `fn f() { for (var i = 0; /* C */ i < 4; i++) { } }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between fn return type and body", async () => {
      const input = `fn f() -> i32 /* C */ { return 0; }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between return attribute and return type", async () => {
      const input = `fn f() -> @location(0) /* C */ vec4f { return vec4f(0); }`;
      const result = await fmt(input, 80);
      expect(result).toMatch(/@location\(0\)\s+\/\* C \*\/\s+vec4f/);
    });

    it("preserves a comment between struct members", async () => {
      const input = `struct S { a: i32, /* C */ b: i32, }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });
  });

  describe("comments inside attributes and types (path-based)", () => {
    it("preserves a comment inside attribute args", async () => {
      const input = `@align(/* C */ 16) var<storage> x: i32;`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between template args", async () => {
      const input = `var x: array<i32, /* C */ 4>;`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment inside a struct member's type-expr template args", async () => {
      const input = `struct S { x: array<f32, /* C */ 4>, }`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });

    it("preserves a comment between a parameter attribute and the parameter", async () => {
      const input = `fn f(@location(0) /* C */ p: vec3f) {}`;
      const result = await fmt(input, 80);
      expect(result).toContain("/* C */");
    });
  });

  describe("canAttachComment whitelist", () => {
    it("rejects expression container kinds that don't anchor printed output", () => {
      const ident = { kind: "IdentExpr" as const, name: "x", start: 0, end: 1 };
      expect(canAttachComment({ kind: "BinaryExpr", op: "+", left: ident, right: ident, start: 0, end: 5 })).toBe(false);
      expect(canAttachComment({ kind: "UnaryExpr", op: "-", operand: ident, start: 0, end: 2 })).toBe(false);
      expect(canAttachComment({ kind: "MemberExpr", object: ident, member: "f", start: 0, end: 3 })).toBe(false);
      expect(canAttachComment({ kind: "IndexExpr", object: ident, index: ident, start: 0, end: 4 })).toBe(false);
      expect(canAttachComment({ kind: "ParenExpr", expr: ident, start: 0, end: 3 })).toBe(false);
      expect(canAttachComment({ kind: "DefaultSelector", start: 0, end: 7 })).toBe(false);
    });

    it("accepts statement, declaration, and Prettier-auto-anchored expression kinds", () => {
      const lit = { kind: "LiteralExpr" as const, value: "1", literalType: "int" as const, start: 0, end: 1 };
      expect(canAttachComment({ kind: "ReturnStmt", value: null, start: 0, end: 7 })).toBe(true);
      expect(canAttachComment({ kind: "ConstDeclaration", name: "X", type: null, initializer: lit, start: 0, end: 10 })).toBe(true);
      expect(canAttachComment({ kind: "IdentExpr", name: "x", start: 0, end: 1 })).toBe(true);
      expect(canAttachComment(lit)).toBe(true);
      expect(canAttachComment({ kind: "CallExpr", callee: "f", args: [], templateArgs: [], start: 0, end: 3 })).toBe(true);
      expect(canAttachComment({ kind: "Attribute", name: "vertex", args: [], start: 0, end: 7 })).toBe(true);
      expect(canAttachComment({ kind: "TypeExpr", name: "i32", templateArgs: [], start: 0, end: 3 })).toBe(true);
    });
  });

  describe("canAttachComment baseline", () => {
    it("matches snapshot for varied comment placements", async () => {
      const input = `
// File header
enable f16;

// Struct comment
struct S {
  // Member comment
  x: f32,
  y: f32, // trailing
}

// Const comment
const PI = 3.14;

// Function comment
fn main() {
  // Var comment
  var a = 1;
  // Return comment
  return;
}
`;
      const result = await fmt(input);
      expect(result).toMatchSnapshot();
    });
  });

  describe("comments rely on ast.comments only", () => {
    it("renders all comment kinds without leadingComments on root", async () => {
      const input = `
// leading line
/* leading block */
enable f16;
const X = 1; // trailing
/* between */
fn f() {
  // body comment
  return;
}
`;
      const result = await fmt(input);
      expect(result).toContain("// leading line");
      expect(result).toContain("/* leading block */");
      expect(result).toContain("// trailing");
      expect(result).toContain("/* between */");
      expect(result).toContain("// body comment");
      expect(result).toMatchSnapshot();
    });
  });

  describe("printer state isolation", () => {
    it("formats two different sources concurrently without cross-contamination", async () => {
      const inputA = `fn a() {\n  // comment A\n  return;\n}\n`;
      const inputB = `fn b() {\n  // comment B\n  return;\n}\n`;
      const [a, b] = await Promise.all([fmt(inputA), fmt(inputB)]);
      expect(a).toContain("// comment A");
      expect(a).not.toContain("// comment B");
      expect(b).toContain("// comment B");
      expect(b).not.toContain("// comment A");
    });

    it("preserves blank lines correctly when two distinct sources are formatted back-to-back", async () => {
      const inputWithBlank = `const A = 1;\n\nconst B = 2;\n`;
      const inputWithoutBlank = `const X = 1;\nconst Y = 2;\n`;
      const a = await fmt(inputWithBlank);
      const b = await fmt(inputWithoutBlank);
      expect(a).toContain("const A = 1;\n\nconst B = 2;");
      expect(b).toContain("const X = 1;\nconst Y = 2;");
      expect(b).not.toContain("const X = 1;\n\nconst Y = 2;");
    });
  });
});

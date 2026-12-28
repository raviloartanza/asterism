/** Compiles the sky's programs, waited for where the browser can compile beside the page. */

export type Program = { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };
export type Source = { vertex: string; fragment: string };

/** A pause, so that what is built does not hold up the page. */
export const pause = (ms = 0) => new Promise((done) => setTimeout(done, ms));

/** Null where one of them will not link. */
export async function programs<Name extends string>(gl: WebGL2RenderingContext, sources: Record<Name, Source>) {
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  const made = Object.entries<Source>(sources).map(([name, source]) => {
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, source.vertex],
      [gl.FRAGMENT_SHADER, source.fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return [name, program] as const;
  });
  if (beside)
    while (!gl.isContextLost() && !made.every(([, p]) => gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR)))
      await pause(8);
  const all = {} as Record<Name, Program>;
  for (const [name, program] of made) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(`sky: the ${name} program will not link. ${gl.getProgramInfoLog(program)}`);
      return null;
    }
    const at: Program["at"] = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const uniform = gl.getActiveUniform(program, i)!.name;
      at[uniform.replace("[0]", "")] = gl.getUniformLocation(program, uniform);
    }
    all[name as Name] = { program, at };
  }
  return all;
}

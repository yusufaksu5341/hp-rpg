import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Compiler, CompilerOptions } from 'inkjs/full';
import type { Plugin } from 'vite';

/**
 * Compiles `.ink` imports to Ink runtime JSON at build time, so the game ships
 * only the small Ink runtime. `import storyJson from './main.ink'` gives a string.
 */
export function ink(): Plugin {
  return {
    name: 'hp-rpg:ink',
    transform(source, id) {
      if (!id.endsWith('.ink')) return null;
      const errors: string[] = [];
      const options = new CompilerOptions(
        id,
        [],
        false,
        (message: string) => errors.push(message),
        // Resolves INCLUDE paths relative to the including file.
        {
          ResolveInkFilename: (name: string) => resolve(dirname(id), name),
          LoadInkFileContents: (path: string) => {
            this.addWatchFile(path);
            return readFileSync(path, 'utf8');
          },
        },
      );
      let story: ReturnType<Compiler['Compile']> | null = null;
      try {
        story = new Compiler(source, options).Compile();
      } catch (e) {
        if (errors.length === 0) errors.push(String(e));
      }
      if (errors.length > 0 || !story) {
        this.error(`Ink compile failed for ${id}:\n${errors.join('\n')}`);
      }
      return { code: `export default ${JSON.stringify(story.ToJson())};`, map: null };
    },
  };
}
